import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {REPROJECT_ORDER,phaseShift,shiftProjection} from '../src3d/cloud-reprojection.js';

test('four frames march every pixel of each 2x2 block exactly once',()=>{
 assert.deepEqual(REPROJECT_ORDER.map(([x,y])=>y*2+x).sort(),[0,1,2,3]);
});

test('each quarter pixel sees exactly the ray of the half-size pixel its phase stands for',()=>{
 const camera=new T.PerspectiveCamera(60,1.6,1,60000);camera.position.set(120,1800,-40);camera.lookAt(3000,2600,-2500);camera.updateMatrixWorld();
 const w=360,h=225,full=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).invert();
 for(const phase of REPROJECT_ORDER){
  const [dx,dy]=phaseShift(phase,w,h),shifted=shiftProjection(camera.projectionMatrix,new T.Matrix4(),dx,dy);
  const view=new T.Matrix4().multiplyMatrices(shifted,camera.matrixWorldInverse);
  for(const [i,j] of [[0,0],[17,203],[359,224],[180,112]]){
   // The world point behind the centre of half-size pixel (2i+ox, 2j+oy), 2.4 km out, through the unshifted camera...
   const ndc=new T.Vector4(((2*i+phase[0]+.5)/(2*w))*2-1,((2*j+phase[1]+.5)/(2*h))*2-1,1,1).applyMatrix4(full);
   const point=camera.position.clone().add(new T.Vector3(ndc.x/ndc.w,ndc.y/ndc.w,ndc.z/ndc.w).sub(camera.position).normalize().multiplyScalar(2400));
   // ...lands on the centre of quarter pixel (i, j) through the shifted one.
   const s=new T.Vector4(point.x,point.y,point.z,1).applyMatrix4(view);
   assert.ok(Math.abs((s.x/s.w*.5+.5)*w-(i+.5))<1e-3&&Math.abs((s.y/s.w*.5+.5)*h-(j+.5))<1e-3,`phase ${phase} pixel ${i},${j}`);
  }
 }
});

test('the march keeps the original path when the stride is 1 and nothing is shifted',async()=>{
 const {readFileSync}=await import('node:fs');
 const view=readFileSync(new URL('../src3d/clouds.js',import.meta.url),'utf8');
 // The full march's pixel, depth lookup and jitter are the screen's own: fc is gl_FragCoord exactly at stride 1.
 assert.match(view,/vec2 fc=\(gl_FragCoord\.xy-\.5\)\*uStride\+uJitter\+\.5;/);
 assert.match(view,/texture\(uDepth,fc\/uResolution\)/);
 assert.match(view,/fract\(sin\(dot\(fc,vec2\(12\.9898,78\.233\)\)\)\*43758\.5453\)/);
 assert.doesNotMatch(view,/gl_FragCoord\.xy\/uResolution/,'no lookup may bypass the stride');
});
