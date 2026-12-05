// The tree village's cameras and the tag two-shot (navigation.js, follow-camera.js): on a helix the
// camera orbits outside the handrail and never swings through the bole, a held stick keeps climbing
// while it orbits, a step back does not swing the view, and in a game of tag the other player stays in shot.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.min.js';
import {parseGLB} from '../src3d/glb.js';
import {instanceMatrix} from '../src3d/world.js';
import {buildWorldCollision} from '../src3d/collision.js';
import {createNavigation} from '../src3d/navigation.js';
import {createCharacter} from '../src3d/character.js';
import {createStairOrbit,createSolidBoom} from '../src3d/follow-camera.js';
import {createCollisionIndex} from '../../../shared/activities/collision.js';
import {stairPoint} from '../../../shared/activities/stairs.js';

const json=p=>JSON.parse(readFileSync(new URL('../../../'+p,import.meta.url)));
const glb=p=>{const b=readFileSync(new URL('../../../shared/geometry/'+p,import.meta.url));return parseGLB(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
const playerConfig=json('shared/characters/player.json');

test('the stair orbit stays outside the flight through a turn about, and a short step back keeps its side',()=>{
  const orbit=createStairOrbit(),rho=5;let him={psi:0,rho,z:10,dir:1},eye=orbit.place(him,1/60);
  // Climbing a quarter turn, then going back down for a long while.
  for(let i=0;i<60;i++){him={...him,psi:him.psi+.02,z:him.z+.01};eye=orbit.place(him,1/60);assert.ok(eye.rho>rho+3,`eye ${eye.rho.toFixed(2)} m from the axis`);}
  assert.equal(orbit.side,1);
  for(let i=0;i<20;i++)eye=orbit.place({...him,dir:-1},1/60);
  assert.equal(orbit.side,1,'a third of a second back does not swing it');
  for(let i=0;i<120;i++){him={...him,psi:him.psi-.02,dir:-1};eye=orbit.place(him,1/60);assert.ok(eye.rho>rho+3,'round the outside, not through the bole');}
  assert.equal(orbit.side,-1,'going down for good, it comes round behind him');
  const behind=Math.atan2(Math.sin(eye.psi-him.psi),Math.cos(eye.psi-him.psi));
  assert.ok(behind>.3,`on the up side of him now (${behind.toFixed(2)} rad)`);
});

test('the solid boom pulls in at once when a wall crosses the sight, and lets out slowly after',()=>{
  const wall=createCollisionIndex([{id:'w',min:[-5,2,0],max:[5,2.4,5]}]),open=createCollisionIndex([]);
  const boom=createSolidBoom(1.5),target=new T.Vector3(0,1,0),far=()=>new T.Vector3(0,1,-6);  // three z = -north: the eye 6 m north
  const eye=far();boom.place(eye,target,wall,1/60);
  assert.ok(eye.distanceTo(target)<2,`pulled in to ${eye.distanceTo(target).toFixed(2)} m, short of the wall`);
  const next=far();boom.place(next,target,open,.1);
  assert.ok(next.distanceTo(target)<eye.distanceTo(target)+1.1,'and out again gradually');
});

// ── In the game: the real village, the real navigation.
const placement=json('shared/world/out/placement.json'),stairData=json('shared/geometry/arboreal/village_stairs.json');
const village=placement.instances.filter(i=>i.asset.startsWith('arboreal/'));
let villageHit=null;
const villageCollision=()=>villageHit??=buildWorldCollision({instances:village},Object.fromEntries([...new Set(village.map(i=>i.asset))].map(a=>[a,glb(a)])),null,null,stairData);
const trees=village.filter(i=>i.kind==='arboreal_tree');
const height=(x,y)=>trees.reduce((a,t)=>Math.hypot(x-t.position_m[0],y-t.position_m[1])<Math.hypot(x-a.position_m[0],y-a.position_m[1])?t:a).position_m[2]-.15;
function gameFixture(t,{hitTest,height:h=height,options={}}){
  const saved=new Map(['window','document','navigator'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const win=new EventTarget(),doc=new EventTarget();
  for(const [k,v]of Object.entries({window:win,document:doc,navigator:{getGamepads:()=>[]}}))Object.defineProperty(globalThis,k,{value:v,configurable:true});
  const canvas=new EventTarget();canvas.tagName='CANVAS';canvas.focus=()=>{};canvas.setPointerCapture=()=>{};
  const camera=new T.PerspectiveCamera(62,16/10,.15,4000);
  const cat=createCharacter(glb(playerConfig.asset),playerConfig);
  const flight=json('shared/activities/flight.json'),ride=json('shared/activities/ride.json'),worldmap=json('shared/world/worldmap.json');
  const nav=createNavigation(camera,canvas,{target:new T.Vector3(),setTarget(){},update(){}},{height:h},flight,worldmap,new T.Group(),hitTest,
    {config:ride,rig:new T.Group(),meshes:{ski:new T.Group(),bike:new T.Group()},height:h,snowAt:()=>1,surfaceAt:()=>'snow'},cat,playerConfig,
    {cameraPolicy:json('shared/activities/camera.json'),floorHeight:h,...options});
  const key=(type,code)=>{const e=new Event(type);Object.defineProperties(e,{code:{value:code},target:{value:canvas}});win.dispatchEvent(e);};
  t.after(()=>{nav.dispose();cat.dispose();for(const [k,v]of saved)v?Object.defineProperty(globalThis,k,v):delete globalThis[k];});
  return {nav,key,camera};
}

test('in the game W climbs a helix all the way round, the camera orbiting outside the handrail',t=>{
  const hitTest=villageCollision(),tree=trees.find(i=>i.asset.endsWith('/village_tree.glb')),rec=hitTest.stairs.find(r=>Math.hypot(r.matrix[12]-tree.position_m[0],r.matrix[13]-tree.position_m[1])<.01);
  const {nav,key,camera}=gameFixture(t,{hitTest});
  nav.select('walk');
  const foot=new T.Vector3(0,0,rec.landing.rho_m+1).applyMatrix4(new T.Matrix4().set(1,0,0,0, 0,0,-1,0, 0,1,0,0, 0,0,0,1).multiply(instanceMatrix(tree.position_m,tree.yaw_deg,tree.scale)));
  const start=stairPoint(rec,0);
  nav.placeOnFoot(foot.x,foot.y,Math.atan2(start[1]-foot.y,start[0]-foot.x));
  for(let i=0;i<10;i++)nav.update(1/60);
  key('keydown','KeyW');
  let on=false,last=-1,turned=0,prevPsi=null,closest=Infinity,at=null;
  const ax=rec.matrix[12],ay=rec.matrix[13];
  for(let i=0;i<60*40&&last<rec.exits[3].tread-3;i++){
    nav.update(1/60);const s=nav.state;
    if(s.mode!=='stair'){assert.ok(!on,`left the flight at tread ${last.toFixed(1)} (${s.mode})`);continue;}
    on=true;assert.ok(s.u>=last-.05,`kept climbing (tread ${s.u.toFixed(2)} after ${last.toFixed(2)})`);last=s.u;
    const psi=Math.atan2(s.y-ay,s.x-ax);if(prevPsi!==null)turned+=Math.abs(Math.atan2(Math.sin(psi-prevPsi),Math.cos(psi-prevPsi)));prevPsi=psi;
    // The treads' inner edge is the bark: the eye may pull in past a gallery toward him, never into the bole or a wall.
    const r=Math.hypot(camera.position.x-ax,-camera.position.z-ay),margin=r-rec.treads[Math.round(s.u)][2];
    if(margin<closest){closest=margin;at=s.u;}
    assert.equal(hitTest.contact([camera.position.x,-camera.position.z,camera.position.y],camera.near),null,`the eye is inside a solid at tread ${s.u.toFixed(1)}`);
  }
  key('keyup','KeyW');
  assert.ok(on&&turned>2*Math.PI,`climbed ${(turned/Math.PI/2).toFixed(2)} turns to tread ${last.toFixed(1)}`);
  assert.ok(closest>0,`the eye came ${closest.toFixed(2)} m inside the treads' inner edge at tread ${at?.toFixed(1)}`);
});

test('coming down a helix from its top, the eye keeps back from him and out of the galleries overhead',t=>{
  const hitTest=villageCollision(),tree=trees.find(i=>i.asset.endsWith('/village_tree.glb')),rec=hitTest.stairs.find(r=>Math.hypot(r.matrix[12]-tree.position_m[0],r.matrix[13]-tree.position_m[1])<.01);
  const {nav,camera}=gameFixture(t,{hitTest});
  nav.select('walk');
  const top=rec.exits.at(-1).tread-1,p=stairPoint(rec,top);
  nav.placeOnFoot(p[0],p[1],0);nav.state.z=p[2];
  nav.puppet=s=>{const g=stairPoint(rec,Math.max(0,(s.mode==='stair'?s.u:top)-3)),d=Math.hypot(g[0]-s.x,g[1]-s.y)||1;return {x:(g[0]-s.x)/d,y:(g[1]-s.y)/d};};
  let frames=0,close=0,inside=0;
  for(let i=0;i<60*10;i++){
    nav.update(1/60);const s=nav.state;if(s.mode!=='stair')continue;frames++;
    if(camera.position.distanceTo(new T.Vector3(s.x,s.z+.9,-s.y))<1.3)close++;
    if(hitTest.contact([camera.position.x,-camera.position.z,camera.position.y],camera.near))inside++;
  }
  assert.ok(frames>300,`on the flight for ${frames} frames`);
  assert.ok(close<frames*.05,`the eye within 1.3 m of him for ${close} of ${frames} frames`);
  assert.equal(inside,0,`the eye inside a solid for ${inside} frames`);
});

test('in a game of tag the other player stays in shot, ahead or behind',t=>{
  const hitTest=createCollisionIndex([]),flat=()=>0;let partner=null;
  const {nav,key,camera}=gameFixture(t,{hitTest,height:flat,options:{tagPartner:()=>partner}});
  nav.select('walk');nav.placeOnFoot(0,0,0);for(let i=0;i<30;i++)nav.update(1/60);
  const inShot=()=>{camera.updateMatrixWorld();const v=new T.Vector3(partner.x,partner.z+.8,-partner.y).project(camera);return v.z<1&&Math.abs(v.x)<.9&&Math.abs(v.y)<.9;};
  // The cat comes up behind him while he runs east.
  partner={x:-9,y:2,z:0,catIt:true};
  assert.equal(inShot(),false,'behind the chase camera at first');
  key('keydown','KeyW');
  for(let i=0;i<120;i++){partner={...partner,x:nav.state.x-9};nav.update(1/60);}
  assert.ok(inShot(),'in shot after two seconds, while he runs away from it');
  key('keyup','KeyW');
  partner=null;for(let i=0;i<120;i++)nav.update(1/60);
  assert.equal(nav.cameraProfile().pitch,json('shared/activities/camera.json').profiles.walk.pitch,'the game over, the ordinary follow is back');
});
