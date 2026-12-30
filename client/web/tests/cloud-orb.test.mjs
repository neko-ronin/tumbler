import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {ORB,orbShowing,orbPlaces,orbDepth,createCloudOrb} from '../src3d/cloud-orb.js';
import * as T from '../vendor/three.module.min.js';
const {atmosphere}=JSON.parse(readFileSync(new URL('../../../shared/world/worldmap.json',import.meta.url)));

test('the orb is rarely out, never pops, and is hidden at the ends of a slot',()=>{
  let seed=7;const random=()=>(seed=seed*16807%2147483647)/2147483647,rolls=[];const roll=s=>rolls[s]??=[random(),random()];
  let out=0,last=0,n=0;const hours=60;
  for(let t=0;t<hours*3600;t+=.5){const k=orbShowing(t,roll);assert.ok(k>=0&&k<=1&&Math.abs(k-last)<.05,`jumped at ${t}`);if(k>0)out++;last=k;n++;}
  assert.ok(out/n>.02&&out/n<.12,`out ${(100*out/n).toFixed(1)}% of the time`);
});
const style=()=>({sun:{value:new T.Vector3(0,1,0)},cloudTint:{value:new T.Vector3(1,1,1)},cloudWind:{value:new T.Vector2(3,1.5)},time:{value:100}});
test('every sky has clouds thick enough to all but cover it',()=>{
  for(const sky of [atmosphere,...Object.values(atmosphere.times)]){
    const deep=orbPlaces(sky).map(p=>orbDepth(p,[3,1.5],100)).filter(d=>d!==null);assert.ok(deep.length>5,`${deep.length} clouds`);
  }
});
test('it is out in one cloud, clear of the ground, moves only a little there, and costs nothing while it is not out',()=>{
  const s=style(),orb=createCloudOrb({atmosphere,style:s,floor:()=>40,random:()=>.05}),camera=new T.PerspectiveCamera();
  orb.update(1,camera,'day');assert.equal(orb.mesh.visible,false);
  orb.update(60,camera,'day');assert.equal(orb.mesh.visible,true);const at=orb.mesh.position.clone();assert.ok(at.y>200);
  for(let i=0;i<100;i++){s.time.value+=.1;orb.update(.1,camera,'day');}
  assert.ok(orb.mesh.position.distanceTo(at)<60,`${orb.mesh.position.distanceTo(at).toFixed(0)} m in ten seconds`);
});
test('under a mountain it does not come out at all',()=>{
  const orb=createCloudOrb({atmosphere,style:style(),floor:()=>5000,random:()=>.05});orb.update(61,new T.PerspectiveCamera(),'day');assert.equal(orb.mesh.visible,false);
});
