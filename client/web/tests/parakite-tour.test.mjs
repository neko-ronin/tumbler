// Juno's closing words after the lesson (S2 A11). Run: node --test client/web/tests/parakite-tour.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';
import {closingLines} from '../src3d/parakite-tour.js';

const REQUEST='Since you’re down here: Hollis has had a parcel of mine for a year. Fetch it for me? I’ll be at the blimps.';

test('juno asks for her parcel last, only while the player has not met hollis',()=>{
  for(const rough of [false,true]){
    const asked=closingLines({rough,ask:true}),plain=closingLines({rough,ask:false});
    assert.equal(asked.at(-1),REQUEST);assert.deepEqual(asked.slice(0,-1),plain);
    assert.equal(plain.length,2);assert.ok(!plain.includes(REQUEST));
  }
  assert.ok(closingLines({rough:true,ask:false})[0].startsWith('Bit of a bump'));
});
