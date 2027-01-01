// The frame rate's windsock: what it counts, how it hangs, and the setting that shows it. Run: node --test client/web/tests/frame-counter.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';
import {createFrameCounter,droop} from '../src3d/frame-counter.js';
import {createSettings,SETTINGS} from '../src3d/settings.js';

const page=()=>{const number={textContent:''},set=[];return {number,set,hidden:true,innerHTML:'',querySelector:()=>number,style:{setProperty:(k,v)=>set.push([k,v])}};};
const run=(counter,fps,from=0,seconds=2)=>{let frame=Math.round(from/1000*fps);for(let t=from;t<=from+seconds*1000+1;t+=1000/fps)counter.tick(t,frame++);};

test('the sock streams at the full rate, hangs as it falls, and is limp at the worst',()=>{
  assert.equal(droop(60),0);assert.equal(droop(58),0,'a frame or two short is still full');assert.equal(droop(120),0);
  const falls=[55,45,30,20].map(droop);assert.deepEqual(falls,[...falls].sort((a,b)=>a-b));assert.ok(falls[0]>0);assert.equal(droop(10),droop(0));assert.ok(droop(0)<90);
});

test('it says the frames drawn in a second, twice a second, and touches the page only when that changes',()=>{
  const e=page(),c=createFrameCounter(e);c.show(true);run(c,60);assert.equal(e.number.textContent,'60');assert.equal(e.set.length,1);
  run(c,30,2100);assert.equal(e.number.textContent,'30');assert.deepEqual(e.set.at(-1),['--droop',`${droop(30)}deg`]);
});

test('hidden, it does nothing; a pause is not counted as a slow frame',()=>{
  const e=page(),c=createFrameCounter(e);run(c,60);assert.equal(e.set.length,0);
  c.show(true);run(c,60);c.clear();run(c,60,60000);assert.equal(e.number.textContent,'60');
  c.show(false);assert.ok(e.hidden);c.show(true);assert.equal(e.number.textContent,'–','no old figure when it comes back');
});

test('it is off until asked for, kept for the next visit, and the reset puts it away',()=>{
  const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)},e=page(),c=createFrameCounter(e),s=createSettings({storage});
  assert.ok(SETTINGS.has('frameRate'));s.drive({frameRate:on=>c.show(on)});assert.ok(e.hidden);
  s.set('frameRate',true);assert.ok(!e.hidden);assert.equal(createSettings({storage}).get('frameRate'),true);s.reset();assert.ok(e.hidden);
});
