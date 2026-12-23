import test from 'node:test';
import assert from 'node:assert/strict';
import {waveSet,WAVE_TILE_M} from '../src3d/water-waves.js';

test('every wave fits the tile, so it repeats without a seam, and together they have the slope asked for', () => {
  const waves=waveSet(40,.075);
  assert.ok(waves.every(w=>Number.isInteger(w.x)&&Number.isInteger(w.y)&&(w.x||w.y)));
  assert.ok(Math.abs(Math.sqrt(waves.reduce((s,w)=>s+w.slope**2/2,0))-.075)<1e-9);
});
test('long waves outrun short ones, as they do on deep water', () => {
  const speed=w=>w.omega/w.k,waves=waveSet().sort((a,b)=>a.k-b.k);
  assert.ok(speed(waves[0])>2*speed(waves.at(-1)));
  assert.ok(Math.abs(speed(waves[0])-Math.sqrt(9.81/waves[0].k))<.01&&2*Math.PI/waves[0].k<=WAVE_TILE_M);
});
