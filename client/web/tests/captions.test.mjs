// Captions for sounds. Run: node --test client/web/tests/captions.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';
import {PerspectiveCamera} from '../vendor/three.module.min.js';
import {page} from './helpers/menu.mjs';
import {createCaptions,sideOf} from '../src3d/captions.js';

test('a sound is on the side it is on, whichever way he looks',()=>{
  // World frame: x east, y north.
  assert.deepEqual([[0,9],[-9,0],[9,0],[0,-9]].map(([x,y])=>sideOf([0,1],x,y)),['ahead','to the left','to the right','behind you']);
  assert.deepEqual([[0,9],[-9,0],[9,0],[0,-9]].map(([x,y])=>sideOf([1,0],x,y)),['to the left','behind you','ahead','to the right']);
});

test('they are written only when asked for, and go again',t=>{
  page(t);t.mock.timers.enable({apis:['setTimeout']});
  let on=false;const camera=new PerspectiveCamera();camera.position.set(100,2,-50);camera.lookAt(100,2,-60);  // at (100, 50), looking north
  const caption=createCaptions({camera,on:()=>on}),line=document.body.querySelector('.sound-caption');assert.equal(line.getAttribute('role'),'status');
  caption('Juno calls',{x:90,y:50});assert.equal(line.textContent,'');
  on=true;caption('Juno calls',{x:90,y:50});assert.equal(line.textContent,'Juno calls, to the left');
  camera.lookAt(100,-60,-50.1);caption('Juno calls',{x:90,y:50});assert.equal(line.textContent,'Juno calls','from overhead there is no left');
  t.mock.timers.tick(2000);caption('Boltzman calls');assert.equal(line.textContent,'Boltzman calls');
  t.mock.timers.tick(2000);assert.equal(line.textContent,'Boltzman calls','each has its full time');t.mock.timers.tick(2000);assert.equal(line.textContent,'');
});
