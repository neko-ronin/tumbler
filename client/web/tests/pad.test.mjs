// One reader for the controller. Run: node --test client/web/tests/pad.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

test('play reads the first connected pad, nothing while paused, and nothing after until every button is up',async t=>{
  const listeners={};globalThis.addEventListener=(type,fn)=>{listeners[type]=fn;};
  const button=pressed=>({pressed}),pad=(connected,...down)=>({connected,buttons:Array.from({length:16},(_,i)=>button(down.includes(i)))});
  let pads=[];const saved=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{getGamepads:()=>pads}});
  t.after(()=>{delete globalThis.addEventListener;if(saved)Object.defineProperty(globalThis,'navigator',saved);});
  const {gamePad,menuPad,pausePad}=await import('../src3d/pad.js');
  assert.equal(gamePad(),null);
  const live=pad(true,1);pads=[null,pad(false),live];
  assert.equal(gamePad(),live,'skips an empty slot and a pad that has gone');
  pausePad(true);assert.equal(gamePad(),null);assert.equal(menuPad(),live,'the menu still reads it');
  pausePad(false);assert.equal(gamePad(),null,'B closed the menu and is still down');
  pads=[pad(true)];assert.ok(gamePad());
  pads=[pad(true,1)];assert.ok(gamePad(),'a fresh press counts');
  pausePad(false);assert.ok(gamePad(),'nothing was paused, so nothing waits');
  pads=[];assert.equal(gamePad(),null);
  listeners.gamepadconnected();pads=[pad(true,0)];assert.equal(gamePad(),null,'a button held as it is plugged in');
  pads=[pad(true)];assert.ok(gamePad());
});

test('nothing else reads the controller',()=>{
  const dir=new URL('../src3d/',import.meta.url);
  assert.deepEqual(readdirSync(dir).filter(f=>f.endsWith('.js')&&readFileSync(new URL(f,dir),'utf8').includes('getGamepads')),['pad.js']);
});
