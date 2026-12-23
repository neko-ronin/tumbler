import test from 'node:test';
import assert from 'node:assert/strict';
import { boxBlur, fogSource } from '../src3d/fog-flow.js';

test('fog is made in hollows, by water and under trees, and not on the snow heights', () => {
  assert.ok(fogSource(40, 30, 1e4) > fogSource(40, 0, 1e4), 'a hollow gathers more cold air than a rise');
  assert.ok(fogSource(40, 0, 5) > fogSource(40, 0, 400), 'the lake feeds it');
  assert.ok(fogSource(40, 0, 1e4, 1) > fogSource(40, 0, 1e4, 0), 'so does the forest');
  assert.ok(fogSource(300, 0, 1e4) > 3 * fogSource(40, 0, 1e4), 'the benches under the great walls fill first');
  assert.equal(fogSource(1200, 80, 0, 1), 0);
});

test('the blur keeps a flat ground flat, its total level, and never runs off the grid', () => {
  const n = 32, flat = new Float32Array(n * n).fill(7);
  assert.ok(boxBlur(flat, n, 5).every(v => Math.abs(v - 7) < 1e-4));
  const spike = new Float32Array(n * n); spike[16 * n + 16] = 121;
  const out = boxBlur(spike, n, 5);
  assert.ok(Math.abs(out[16 * n + 16] - 1) < 1e-4 && Math.abs(out.reduce((a, b) => a + b) - 121) < 1e-2);
});
