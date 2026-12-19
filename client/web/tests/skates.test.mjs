// What B does at the frozen lake: short skis on the snow, skates on the ice, and one becomes the other at the shore.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.min.js';
import {parseGLB} from '../src3d/glb.js';import {createCharacter} from '../src3d/character.js';import {createNavigation} from '../src3d/navigation.js';
import {createSkates} from '../src3d/skates.js';import {createRideHeight} from '../../../shared/activities/ride.js';
const read=p=>JSON.parse(readFileSync(new URL(`../../../shared/${p}`,import.meta.url)));
const config=read('characters/player.json'),ride=read('activities/ride.json'),balance=read('activities/balance.json'),skate=read('activities/skate.json').skate;

test('B on the snow, over the shore: he is on skates, on the ice, with the blades on it',()=>{
  const previous=new Map(['window','document','navigator'].map(n=>[n,Object.getOwnPropertyDescriptor(globalThis,n)]));
  const window=new EventTarget(),document=new EventTarget();
  for(const [n,value] of Object.entries({window,document,navigator:{getGamepads:()=>[]}}))Object.defineProperty(globalThis,n,{value,configurable:true});
  const canvas=new EventTarget();Object.assign(canvas,{tagName:'CANVAS',focus(){},setPointerCapture(){}});
  // Snow at 0 to north 4 m, then ice at 0 over a lake bed 9 m down.
  const bed=(x,y)=>y>4?-9:0,iceAt=(x,y)=>y>4?0:null,floor=(x,y)=>iceAt(x,y)??bed(x,y),walkHeight=Object.assign((x,y)=>floor(x,y),{floorHeight:floor,iceAt,waterAt:()=>null,trailAt:()=>null});
  const cat=createCharacter(parseGLB(readFileSync(new URL('../../../shared/geometry/'+config.asset,import.meta.url))),config),skates=createSkates(cat),rideRig=new T.Group();
  const camera=new T.PerspectiveCamera(),freeRig={body:new T.Group(),wing:new T.Group(),update(){return null;}};
  const nav=createNavigation(camera,canvas,{target:new T.Vector3(),setTarget(){},update(){}},{height:bed},read('activities/flight.json'),read('world/worldmap.json'),new T.Group(),()=>null,
    {config:ride,snowAt:()=>1,height:createRideHeight(bed,()=>null,iceAt),surfaceAt:()=>'snow',rig:rideRig,meshes:{skiblades:new T.Mesh()}},cat,config,
    {walkHeight,floorHeight:floor,balance:{config:balance,surfaceAt:()=>'snow'},skate,skateRig:skates,freeride:{config:read('activities/freeride.json'),rig:freeRig,world:{height:floor}}});
  const key=(type,code)=>{const e=new Event(type);Object.defineProperties(e,{code:{value:code},target:{value:canvas}});window.dispatchEvent(e);};
  const worn=()=>skates.meshes.every(m=>m.visible),lowest=m=>{m.updateWorldMatrix(true,false);const p=m.geometry.attributes.position,v=new T.Vector3();let y=9;for(let i=0;i<p.count;i++)y=Math.min(y,v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).y);return y;};
  try{
    camera.position.set(0,2,0);camera.lookAt(0,2,-5);nav.select('walk','0',{x:0,y:0,heading:Math.PI/2,yaw:0,pitch:-.24});nav.update(1/60);
    key('keydown','KeyB');key('keyup','KeyB');nav.update(1/60);assert.equal(nav.mode,'skiblades');assert.equal(worn(),false);
    key('keydown','KeyW');let strides=0;const high=[0,0];
    for(let i=0;i<900;i++){
      nav.update(1/60);assert.ok(nav.state.z>-1e-6,`under the ice: ${nav.state.z}`);
      if(nav.state.y<=4.2)continue;
      assert.equal(nav.mode,'walk');assert.equal(nav.state.skates,true);assert.equal(worn(),true);assert.equal(rideRig.visible,false);
      if(i%4||nav.state.speed<3)continue;
      cat.object.updateMatrixWorld(true);const y=skates.meshes.map(lowest);strides++;
      assert.ok(Math.min(...y)>-.04&&Math.min(...y)<.04,`a blade on the ice: ${y.map(v=>v.toFixed(3))}`);y.forEach((v,k)=>high[k]=Math.max(high[k],v));
    }
    assert.ok(strides>50,'he skated');assert.ok(high.every(v=>v>.03),`each foot is lifted in turn: ${high}`);
    key('keyup','KeyW');key('keydown','KeyB');key('keyup','KeyB');nav.update(1/60);nav.update(1/60);assert.equal(nav.state.skates,false);assert.equal(worn(),false,'B takes them off');
  }finally{nav.dispose();cat.dispose();for(const [n,d] of previous)d?Object.defineProperty(globalThis,n,d):delete globalThis[n];}
});
