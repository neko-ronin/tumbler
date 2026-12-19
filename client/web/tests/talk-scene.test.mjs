// How a neighbour's scene is filmed. Run: node --test client/web/tests/talk-scene.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';
import {block,creep,frame,pickShot,SHOTS} from '../src3d/scene-shots.js';

const player={x:0,y:0,z:10,h:1.25},cat={x:1.75,y:0,z:10,h:1.4},open={stand:()=>10,floor:()=>10};
/** Where a point lands on screen for a shot: [-1..1 across, -1..1 up], 16:9, or null behind the camera. */
function seen({from,aim,fov},[x,y,z]){
  const f=aim.map((v,i)=>v-from[i]),l=Math.hypot(...f),F=f.map(v=>v/l),R=[F[1],-F[0],0].map(v=>v/Math.hypot(F[0],F[1])),U=[R[1]*F[2],-R[0]*F[2],R[0]*F[1]-R[1]*F[0]];
  const d=[x-from[0],y-from[1],z-from[2]],dot=v=>v[0]*d[0]+v[1]*d[1]+v[2]*d[2],depth=dot(F),k=Math.tan(fov*Math.PI/360);
  return depth>0?[dot(R)/depth/k/(16/9),dot(U)/depth/k]:null;
}
const head=o=>[o.x,o.y,o.z+o.h*.82],inside=p=>p&&Math.abs(p[0])<.95&&Math.abs(p[1])<.95;

test('each shot frames whom it is of: both, the speaker past his shoulder, him past theirs, the face',()=>{
  for(const side of [1,-1]){
    for(const k of ['two','wide'])for(const o of [player,cat]){assert.ok(inside(seen(frame(k,player,cat,side),head(o))),`${k} ${side}`);assert.ok(inside(seen(frame(k,player,cat,side),[o.x,o.y,o.z+.5])),`${k}: down to the knees`);}
    for(const [k,os] of [['two',[player,cat]],['close',[cat]],['over',[cat]],['reverse',[player]],['wide',[player,cat]]])for(const o of os){const top=seen(frame(k,player,cat,side),[o.x,o.y,o.z+o.h+.1]);assert.ok(top[1]<.83,`${k}: ears and hat under the bar, ${top[1].toFixed(2)}`);}
    for(const [k,o] of [['over',cat],['reverse',player],['close',cat]]){const p=seen(frame(k,player,cat,side),head(o));assert.ok(Math.abs(p[0])<.45&&p[1]>0&&p[1]<.75,`${k} ${side}: ${p}`);}
  }
});

test('nobody ever changes sides on screen: the camera keeps to one side of the line between them',()=>{
  for(const side of [1,-1])for(const k of Object.keys(SHOTS)){
    const f=frame(k,player,cat,side),p=seen(f,head(player)),c=seen(f,head(cat));
    assert.equal(Math.sign(f.from[1]),side,k);if(p&&c)assert.equal(Math.sign(c[0]-p[0]),side>0?-1:1,k);
  }
});

test('lines cut from both, to the speaker, to him; the one that matters is close, and the last pulls back',()=>{
  const kinds=[];let last=null;
  for(const [n,l] of [{},{},{},{beat:'opening_parcel',peak:true},{},{beat:'scene_closing',peak:true}].entries()){last=pickShot({n,...l},last);kinds.push(last);}
  assert.deepEqual(kinds,['two','over','reverse','close','over','wide']);
  const f=frame('two',player,cat,1),near=o=>Math.hypot(...o.map((v,i)=>v-f.aim[i]));assert.ok(near(creep(f,5))<near(creep(f,0)));assert.deepEqual(creep(f,0),f.from);
});

test('blocking: they face each other a step and a half apart, the cat where it was, when the ground is open',()=>{
  const b=block({...player,x:-.9},cat,open),d=Math.hypot(b.cat.x-b.player.x,b.cat.y-b.player.y);
  assert.deepEqual([b.cat.x,b.cat.y],[cat.x,cat.y]);assert.ok(Math.abs(d-1.75)<1e-9);assert.equal(b.clear,5);
  assert.ok(Math.abs(Math.cos(b.player.heading)-(b.cat.x-b.player.x)/d)<1e-9);
});

test('blocking: a wall on one side sends the camera to the other, walls all round move them, and the light is on their faces',()=>{
  const wall=side=>(from)=>Math.sign(from[1])===side;
  assert.ok(block(player,cat,{...open,hitTest:wall(1)}).clear===5);
  const room=block(player,cat,{...open,hitTest:from=>Math.hypot(from[0]-cat.x,from[1]-cat.y)<4.5&&from[0]<cat.x+1.2});assert.ok(room.clear>=4);
  for(const sun of [[0,1],[0,-1]])assert.equal(block(player,cat,{...open,sun}).side,sun[1]);
  const ferns=block(player,cat,{...open,cover:x=>x<6?1:0});assert.ok(ferns.cat.x>6&&ferns.player.x>6&&ferns.clear===5,'out of the ferns, into the open');
  const pit=block(player,cat,{...open,stand:()=>null});assert.equal(pit.clear,0);assert.equal(pit.player,player);
});
