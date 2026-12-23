import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.min.js';import {parseGLB} from '../src3d/glb.js';import {createCharacter} from '../src3d/character.js';import {pathPitch,diverTurns} from '../src3d/diver.js';
import {fishGeometry,createFish,LOOKS} from '../src3d/fish.js';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url))),config=read('../../../shared/characters/player.json');
const cat=()=>{const c=createCharacter(parseGLB(readFileSync(new URL('../../../shared/geometry/'+config.asset,import.meta.url))),config);c.object.position.set(0,50,0);return c;};
const bone=(c,n)=>{let b=null;c.model.traverse(x=>{if(!b&&x.isBone&&x.name===n)b=x;});return b.getWorldPosition(new T.Vector3());};
/** From his hips to his forepaws, and to his tail's end, unit vectors in the scene (he faces +z). */
const line=c=>{c.object.updateMatrixWorld(true);const h=bone(c,'hips');return {arm:bone(c,'forearm.L').add(bone(c,'forearm.R')).multiplyScalar(.5).sub(h).normalize(),tail:bone(c,'tail.7').sub(h).normalize()};};
const run=(c,s,pose,ctx)=>{for(let k=0;k<s*60;k++)c.update(1/60,pose,0,ctx);};
test('the way he points covers the whole turn, and stillness points nowhere',()=>{
  assert.ok(Math.abs(pathPitch({vz:-30})-Math.PI/2)<1e-9);assert.ok(Math.abs(pathPitch({vx:3,vz:0}))<1e-9);assert.ok(pathPitch({vz:4})<-1.5);assert.equal(pathPitch({}),0);
});
for(const [name,v] of [['straight down',{vx:0,vy:0,vz:-30}],['at a slant',{vx:0,vy:-12,vz:-20}],['level',{vx:0,vy:-6,vz:0}]])test(`he dives ${name}: paws first along his velocity, tail behind`,()=>{
  const c=cat(),want=new T.Vector3(0,v.vz,-v.vy).normalize(),speed=Math.hypot(v.vx,v.vy,v.vz);
  run(c,.3,'jump',{jump:{jumpPhase:'airborne',jumpProgress:.5,jumpStyle:'hop',jumpCount:1,vz:2,jumpVz:9}});
  run(c,1.2,'jump',{dive:{phase:'air',...v,speed,height_m:20},jump:{jumpPhase:'airborne',jumpProgress:.8,jumpStyle:'hop',jumpCount:1,vz:v.vz,jumpVz:9}});
  let l=line(c);assert.ok(l.arm.dot(want)>.93,`air ${l.arm.dot(want)}`);assert.ok(l.tail.dot(want)<-.5,`tail ${l.tail.dot(want)}`);
  const swim={swimPhase:'dive',plunge:speed,...v,speed:Math.hypot(v.vx,v.vy)};c.update(1/60,'swim',speed,{swim});l=line(c);
  assert.equal(c.clip,config.swim_clips.dive,'no wading in');assert.ok(l.arm.dot(want)>.9,`entry ${l.arm.dot(want)}`);
  c.dispose();
});
test('after the plunge he levels out and swims, and on land none of it is left',()=>{
  const c=cat();run(c,1,'jump',{dive:{phase:'air',vx:0,vy:0,vz:-30,speed:30,height_m:9}});
  run(c,1.5,'swim',{swim:{swimPhase:'dive',vx:0,vy:-4,vz:0,speed:4}});assert.ok(line(c).arm.z>.75);
  run(c,3,'idle',{});c.object.updateMatrixWorld(true);const d=cat();run(d,3,'idle',{});d.object.updateMatrixWorld(true);
  assert.ok(bone(c,'head').distanceTo(bone(d,'head'))<.03);c.dispose();d.dispose();
});
test('every turn is finite in every phase; a thing in his mouth is by his mouth',()=>{
  for(const phase of ['air','plunge','swim','hover'])for(const speed of [0,3,9,40])for(const v of Object.values(diverTurns({phase,speed,t:3,turn:2,struggle:1})))assert.ok((v.aim??v).every(Number.isFinite));
  const c=cat();c.carry({struggle:1});run(c,.5,'swim',{swim:{swimPhase:'dive',vx:0,vy:-4,vz:0,speed:4}});c.object.updateMatrixWorld(true);const at=c.mouth(new T.Vector3(),new T.Quaternion());
  const lips=new T.Box3(),p=new T.Vector3();c.model.traverse(m=>{if(!m.isMesh||!/^mouth\.[LR]/.test(m.parent?.name??''))return;for(let i=0;i<m.geometry.attributes.position.count;i++)lips.expandByPoint(m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld));});
  assert.ok(lips.distanceToPoint(at)<.02,`held ${lips.distanceToPoint(at)} m from his lips`);c.dispose();
});
test('a fish is light, whole, and its nose leads',()=>{
  const g=fishGeometry(),p=g.attributes.position;assert.ok(g.index.count/3<600);assert.ok([...p.array].every(Number.isFinite));g.computeBoundingBox();
  assert.ok(g.boundingBox.max.z>.49&&g.boundingBox.min.z<-.55);const i=[...Array(p.count).keys()].sort((a,b)=>p.getZ(b)-p.getZ(a))[0];assert.ok(g.attributes.aAt.getX(i)<.01);
  const f=createFish(2);f.begin();for(let k=0;k<3;k++)f.add(0,0,0,{look:LOOKS.trout});f.end();assert.equal(f.mesh.count,2,'never more than it has room for');
  f.end(true);assert.deepEqual([f.mesh.count,f.over.count],[0,2],'drawn once, whichever side of the surface the eye is on');
});
