import test from 'node:test';import assert from 'node:assert/strict';
import {VISION,visionAmount,traceWind} from '../src3d/wind-vision.js';
test('it comes and goes softly and always ends',()=>{
  assert.equal(visionAmount(0),0);assert.equal(visionAmount(VISION.seconds),0);assert.equal(visionAmount(VISION.seconds/2),1);
  for(let t=0;t<VISION.seconds;t+=1/60)assert.ok(Math.abs(visionAmount(t+1/60)-visionAmount(t))<.06);
});
test('a line of air runs with the wind, rises where the air rises, and never enters the ground',()=>{
  const east=traceWind([0,0,50],()=>({wx:6,wy:0,lift:2}),()=>0);
  assert.equal(east.length,VISION.points);
  for(let i=1;i<east.length;i++){assert.ok(east[i][0]>east[i-1][0]);assert.ok(east[i][2]>=east[i-1][2]);}
  assert.ok(east.every(p=>p[3]===2));
  const sink=traceWind([0,0,10],()=>({wx:4,wy:0,lift:-4}),()=>0);assert.ok(sink.every(p=>p[2]>=3));
  assert.equal(traceWind([0,0,10],()=>({wx:0,wy:0,lift:0}),()=>0).length,1,'still air has no line');
});
