import test from 'node:test';import assert from 'node:assert/strict';
import {spreadLabels} from '../src3d/label-spread.js';
const at=(x,y,rank,o={})=>({x,y,w:200,h:40,rank,...o});
const clear=(ls,up)=>{const b=ls.flatMap((l,i)=>up[i]===null?[]:[{...l,y:l.y-up[i]}]);
  b.forEach((p,i)=>b.slice(i+1).forEach(q=>assert.ok(Math.abs(p.x-q.x)>=(p.w+q.w)/2||p.y<=q.y-q.h||q.y<=p.y-p.h,JSON.stringify([p,q]))));};

test('labels with room stay where they are',()=>assert.deepEqual(spreadLabels([at(100,300,1),at(400,300,2)]),[0,0]));

test('round a fire everything said can be read, and bare names give way',()=>{
  const ls=[at(640,340,2),at(650,330,1),at(700,335,1),at(720,350,1),at(730,360,0)],up=spreadLabels(ls);
  assert.equal(up[4],0,'the talk with him never moves');assert.equal(up[0],null);assert.ok(up.slice(1,4).every(u=>u>0));clear(ls,up);
});

test('any crowd is clear of itself',()=>{
  let s=7;const r=()=>(s=s*16807%2147483647)/2147483647;
  for(let n=0;n<200;n++){const ls=Array.from({length:12},()=>at(r()*500,200+r()*300,1+Math.floor(r()*2),{w:80+r()*200,h:20+r()*50}));clear(ls,spreadLabels(ls));}
});

test('a name that gave way needs more room to come back than to stay',()=>{
  const near=o=>[at(100,300,1),at(310,300,2,o)];
  assert.deepEqual(spreadLabels(near({})),[0,0]);assert.deepEqual(spreadLabels(near({away:true})),[0,null]);
});

test('nothing said is pushed off the top of the screen',()=>assert.deepEqual(spreadLabels([at(100,45,1),at(100,44,1)]),[0,null]));

test("Kuri's words, given last, stay put: what the cats say moves up clear of them and a bare name waits",()=>
  assert.deepEqual(spreadLabels([at(100,300,1),at(100,300,2),at(100,300,0)]).map(v=>v===null?null:Math.sign(v)),[1,null,0]));
