import test from 'node:test';
import assert from 'node:assert/strict';
import {ringPoints} from '../src3d/course-points.js';

test('rings in a row are worth more, up to five times',()=>{
  assert.deepEqual([1,2,3,4,5,6,9].map(ringPoints),[100,200,300,400,500,500,500]);
});
