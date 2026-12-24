import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.min.js';
import {createNavigation} from '../src3d/navigation.js';
import {createBranchIndex,mountNearbyBranch,stepBranch} from '../../../shared/activities/branches.js';
import {launchFlight,stepFlight,canopySegment} from '../../../shared/activities/flight.js';

const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)));
const flight=read('../../../shared/activities/flight.json');
// The original reduced model's perfectly steady glide remains a compatibility
// regression. Coupled anchor/camera behavior is exercised in its own tests.
const rules={...flight,coupled:undefined,thermals:[],wind:{speed_mps:0,gust_mps:0},weather:{soaring:{wind_scale:0,gust_scale:0,thermal_scale:0,turbulence_mps:0}}};
const world=read('../../../shared/world/worldmap.json'),ride=read('../../../shared/activities/ride.json'),characterConfig=read('../../../shared/characters/player.json');
const flat=()=>0;

function fixture(t,config=rules,cameraPolicy){
 const previous=new Map(['window','document','navigator'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 const win=new EventTarget(),doc=new EventTarget();
 const pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))};
 for(const [key,value] of Object.entries({window:win,document:doc,navigator:{getGamepads:()=>[pad]}}))Object.defineProperty(globalThis,key,{value,configurable:true});
 const canvas=new EventTarget();canvas.focus=()=>{};canvas.setPointerCapture=()=>{};
 const camera=new T.PerspectiveCamera(62,16/9),rig=new T.Group(),character={object:new T.Group(),update(){}};
 const nav=createNavigation(camera,canvas,{target:new T.Vector3(),update(){},setTarget(){}},{height:flat},config,world,rig,()=>null,{config:ride,rig:new T.Group(),meshes:{}},character,characterConfig,{cameraPolicy});
 t.after(()=>{nav.dispose();for(const [key,value]of previous)value?Object.defineProperty(globalThis,key,value):delete globalThis[key];});
 return {nav,camera,rig,pad,win,character};
}

test('rendered rigid canopy frame agrees with collision across heading, bank and pitch',t=>{
 const {nav,rig}=fixture(t);
 for(const mode of Object.keys(rules.modes)){
  nav.select(mode,0);
  const m=rules.modes[mode];
  for(const heading of [0,.7,Math.PI,-2])for(const bank of [-1.1,0,1.1])for(const pitch of [-.65,0,.65]){
   Object.assign(nav.state,{heading,bank,pitch});nav.update(0);rig.updateMatrixWorld(true);
   const capsule=canopySegment(nav.state,rules);
   for(const [x,expected] of [[m.span_m/2,capsule.a],[-m.span_m/2,capsule.b]]){
    const actual=rig.localToWorld(new T.Vector3(x,m.canopy_height_m,0));
    assert.ok(actual.distanceTo(new T.Vector3(expected[0],expected[2],-expected[1]))<1e-9,`${mode}: tip at heading ${heading}, bank ${bank}, pitch ${pitch}`);
   }
  }
 }
});

test('steady flight keeps the chase aim still between physics ticks at different refresh rates',t=>{
 const {nav,camera,rig}=fixture(t);
 for(const hz of [60,90,120,144]){
  nav.select('paraglider',0);
  for(let i=0;i<hz*5;i++)nav.update(1/hz);
  let lastPose=rig.position.clone(),lastView=camera.quaternion.clone();
  const speeds=[],angles=[];
  for(let i=0;i<hz*2;i++){
   nav.update(1/hz);
   speeds.push(rig.position.distanceTo(lastPose)*hz);
   angles.push(camera.quaternion.angleTo(lastView)*180/Math.PI);
   lastPose.copy(rig.position);lastView.copy(camera.quaternion);
  }
  assert.ok(Math.max(...speeds)-Math.min(...speeds)<.001,`${hz} Hz: the rendered glider must move every frame at a steady speed`);
  assert.ok(Math.max(...angles)<.001,`${hz} Hz: a steady glide must not shake the chase camera`);
 }
});

test('render interpolation leaves the authoritative fixed-step flight state intact',t=>{
 const {nav}=fixture(t);nav.select('paraglider',0);
 let expected=launchFlight(rules,'paraglider',rules.launches[0],flat),accumulator=0,time=0;
 for(let frame=0;frame<200;frame++){
  const dt=frame%2?1/144:1/90;accumulator+=dt;
  while(accumulator>=1/120){expected=stepFlight(expected,{},1/120,time,rules,world.wind.direction_deg,flat,()=>null);accumulator-=1/120;time+=1/120;}
  nav.update(dt);
  assert.deepEqual(nav.state,expected,'presentation must not feed interpolated values into simulation or instruments');
 }
});

test('retry, site changes and focus reset discard old flight poses',t=>{
 const {nav,rig,win}=fixture(t);
 const assertAtState=()=>assert.ok(rig.position.distanceTo(new T.Vector3(nav.state.x,nav.state.z-rules.landing_clearance_m,-nav.state.y))<1e-9);
 nav.select('paraglider',0);for(let i=0;i<150;i++)nav.update(1/90);
 nav.select('paraglider',0);assertAtState(); // one launch now: a relaunch from it is the site change
 nav.update(1/144);win.dispatchEvent(new Event('blur'));nav.update(0);assertAtState();
 nav.select('paraglider',0);assertAtState();
});

test('landing displays the settled pose immediately',t=>{
 const low={...rules,launches:[{...rules.launches[0],clearance_m:2}]};
 const landing=fixture(t,low);landing.nav.select('paraglider',0);
 for(let i=0;i<1000&&!landing.nav.state.grounded;i++)landing.nav.update(1/144);
 assert.equal(landing.nav.state.grounded,true);
 assert.equal(landing.rig.position.y,landing.nav.state.z-low.landing_clearance_m,'ground contact must display the settled pose immediately');
});

test('first-person camera and glider use the same continuous flight position',t=>{
 const {nav,camera,rig,pad}=fixture(t);nav.select('paraglider',0);
 pad.buttons[3].pressed=true;nav.update(1/90);pad.buttons[3].pressed=false;
 assert.equal(nav.view,'first');
 for(let i=0;i<144;i++){
  nav.update(1/144);
  assert.ok(Math.abs(camera.position.x-rig.position.x)<1e-9);
  assert.ok(Math.abs(camera.position.z-rig.position.z)<1e-9);
  assert.ok(Math.abs(camera.position.y-rig.position.y-rules.landing_clearance_m-.15)<1e-9);
 }
});


for(const [label,cameraPolicy] of [['fallback',undefined],['authored',read('../../../shared/activities/camera.json')]])test(`branch touchdown preserves camera direction and eases through contact (${label})`,t=>{
 const {nav,camera,character}=fixture(t,rules,cameraPolicy);
 const tree=(id,x,direction)=>({id,matrix:[1,0,0,0,0,0,1,0,0,-1,0,0,x,0,0,1],min:[x-8,-8,0],max:[x+8,8,20],trunkBox:{trunk:{x,y:0,base_z:0,top_z:4,profile:[[0,.5],[15,.5]]}},graph:[{id:0,stiffness:1,path:[[0,10,0,.4],[direction*3,10,0,.3],[direction*6,10,0,.1]]}]});
 const trees=[tree('a',0,1),tree('b',10,-1)],hitTest=()=>null;hitTest.branchesNear=createBranchIndex(trees);
 const world={hitTest};
 let s=mountNearbyBranch({mode:'climb',trunkBox:trees[0].trunkBox,x:.72,y:0,z:10,heading:0},characterConfig.walk,world);
 // Install the real shared directed arc without changing the navigation camera.
 nav.select('walk');Object.assign(nav.state,s);for(let i=0;i<240;i++)nav.update(1/60);
 s=stepBranch(s,{x:1,jump:true},1/60,characterConfig.walk,world);
 // Navigation's fixture hit test is empty; the authoritative target still comes
 // from the core branch graph above, with an inward-facing destination tangent.
 Object.assign(nav.state,s);let last=camera.position.clone(),q=camera.quaternion.clone(),largest=0,angle=0;
 while(nav.state.mode==='tree-jump'){
  nav.update(1/60);largest=Math.max(largest,camera.position.distanceTo(last));angle=Math.max(angle,camera.quaternion.angleTo(q));last.copy(camera.position);q.copy(camera.quaternion);
 }
 assert.equal(nav.state.branch.treeId,'b');assert.equal(nav.state.jumpPhase,'landing');
 assert.ok(largest<.6,`camera step ${largest} m`);assert.ok(angle<.12,`camera step ${angle} rad`);
 assert.ok(Math.abs(camera.position.z-character.object.position.z)>3,'camera keeps its side rather than adopting the inward branch tangent');
});

test('set down on foot in mid-flight, he walks',t=>{
 // select('walk') in the air only unhooks a landed pilot; without a way out first, the next frame threw and froze the game.
 const {nav}=fixture(t);nav.select('paraglider',0);nav.update(1/60);assert.equal(nav.mode,'paraglider');
 nav.placeOnFoot(12,-7,0);nav.update(1/60);
 assert.equal(nav.mode,'walk');assert.ok(Math.hypot(nav.state.x-12,nav.state.y+7)<.5);
});
