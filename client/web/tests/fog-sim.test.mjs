import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import { createFogSim, createFogState, sampleField, stepField } from '../src3d/fog-sim.js';

function makePlayer(overrides = {}) {
  return {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    radius: 0.6,
    heightAboveGround: 0,
    ...overrides,
  };
}

test('1. Undisturbed field stays ~1 everywhere after 10 s with wind', () => {
  const sim = createFogSim();
  assert.equal(sim.grid.w, 0);
  assert.equal(sim.texture.minFilter, T.LinearFilter);
  assert.equal(sim.texture.magFilter, T.LinearFilter);
  assert.equal(sim.texture.wrapS, T.ClampToEdgeWrapping);
  assert.equal(sim.texture.wrapT, T.ClampToEdgeWrapping);

  const player = makePlayer({ x: 10, z: -5, vx: 0, vz: 0, heightAboveGround: 60 });
  const wind = { x: 2.2, z: -1.4 };
  const dt = 1 / 30;
  for (let i = 0; i < 300; i++) {
    sim.step(dt, player, wind);
  }
  assert.equal(sim.grid.w, 1);

  for (let oz = -70; oz <= 70; oz += 10) {
    for (let ox = -70; ox <= 70; ox += 10) {
      const d = sim.sample(player.x + ox, player.z + oz);
      assert.ok(Math.abs(d - 1) < 1e-4, `expected ~1 at (${ox},${oz}), got ${d}`);
    }
  }
  sim.dispose();
  assert.equal(sim.grid.w, 0);
});

test('2. Player walking 1.4 m/s for 5 s along +x clears path (<0.75) and trail displaces downwind', () => {
  const sim = createFogSim();
  const wind = { x: 0, z: 2.0 };
  const dt = 1 / 60;
  const steps = 300; // 5 s
  const player = makePlayer({ x: 0, z: 0, vx: 1.4, vz: 0 });

  for (let i = 0; i < steps; i++) {
    sim.step(dt, player, wind);
    player.x += player.vx * dt;
  }

  // Recent path near the player should be well cleared (< 0.75), displaced downwind (+z).
  let minTrail = Infinity;
  for (let x = 3.5; x <= 6.5; x += 0.5) {
    for (let z = 0; z <= 4; z += 0.5) {
      minTrail = Math.min(minTrail, sim.sample(x, z));
    }
  }
  assert.ok(minTrail < 0.75, `expected cleared trail < 0.75, got ${minTrail}`);

  // Older segment around x = 2.5 m should be displaced downwind (+z) vs upwind (-z).
  let minZ = 0;
  let minD = Infinity;
  for (let z = -4; z <= 8; z += 0.25) {
    const d = sim.sample(2.5, z);
    if (d < minD) {
      minD = d;
      minZ = z;
    }
  }
  assert.ok(minZ > 0.5, `expected trail minimum displaced downwind (+z > 0.5), got z=${minZ} (d=${minD})`);
  assert.ok(minD < 0.75, `expected older trail segment < 0.75, got ${minD}`);
  assert.ok(sim.sample(2.5, minZ) < sim.sample(2.5, -minZ), 'downwind side should be clearer than mirror upwind side');

  sim.dispose();
});

test('3. After player stops/leaves, density at the trail recovers above 0.9 within ~40 s', () => {
  const sim = createFogSim();
  const wind = { x: 0.8, z: 0.4 };
  const dt = 1 / 30;
  const player = makePlayer({ x: 0, z: 0, vx: 1.4, vz: 0 });

  // Walk 5 s along +x.
  for (let i = 0; i < 150; i++) {
    sim.step(dt, player, wind);
    player.x += player.vx * dt;
  }
  const clearedSample = sim.sample(5.5, 0.5);
  assert.ok(clearedSample < 0.75, `expected trail cleared before recovery, got ${clearedSample}`);

  // Player leaves (rises out of the fog layer).
  player.vx = 0;
  player.heightAboveGround = 60;
  for (let i = 0; i < 40 * 30; i++) {
    sim.step(dt, player, wind);
  }

  for (let x = 0; x <= 8; x += 1) {
    for (let z = -3; z <= 5; z += 1) {
      const d = sim.sample(x, z);
      assert.ok(d > 0.9, `expected recovered density > 0.9 at (${x},${z}), got ${d}`);
    }
  }
  sim.dispose();
});

test('4. Teleport of 2 km resets cleanly without NaN and with ambient ~1 around new position', () => {
  const state = createFogState();
  const wind = { x: 1.2, z: -0.6 };
  const dt = 1 / 30;
  const player = makePlayer({ x: 10, z: 10, vx: 3.0, vz: 0 });

  for (let i = 0; i < 90; i++) {
    stepField(state, dt, player, wind);
    player.x += player.vx * dt;
  }
  assert.ok(sampleField(state, player.x - 1, player.z) < 0.75, 'trail cleared before teleport');

  // Jump 2 km and also test a dt spike.
  player.x += 2000;
  player.z -= 1500;
  stepField(state, 5.0, player, wind);

  for (let i = 0; i < state.d.length; i++) {
    assert.ok(Number.isFinite(state.d[i]), `NaN/Inf in d at ${i}`);
    assert.ok(Number.isFinite(state.vx[i]), `NaN/Inf in vx at ${i}`);
    assert.ok(Number.isFinite(state.vz[i]), `NaN/Inf in vz at ${i}`);
    assert.ok(Number.isFinite(state.curl[i]), `NaN/Inf in curl at ${i}`);
    assert.ok(state.d[i] >= 0 && state.d[i] <= 1.8, `d out of bounds: ${state.d[i]}`);
  }
  assert.ok(Math.abs(sampleField(state, player.x, player.z) - 1) < 1e-4, 'density ~1 after teleport');
});

test('5. Player at heightAboveGround 60 m disturbs nothing', () => {
  const state = createFogState();
  const wind = { x: 1.5, z: 1.0 };
  const player = makePlayer({ x: 0, z: 0, vx: 8.0, vz: 2.0, heightAboveGround: 60 });
  const dt = 1 / 30;

  for (let i = 0; i < 120; i++) {
    stepField(state, dt, player, wind);
    player.x += player.vx * dt;
    player.z += player.vz * dt;
  }

  for (let i = 0; i < state.d.length; i++) {
    assert.ok(Math.abs(state.d[i] - 1) < 1e-5, `expected undisturbed d=1 at ${i}, got ${state.d[i]}`);
    assert.equal(state.curl[i], 0, `expected zero curl at ${i}`);
  }
});

test('6. One step at resolution 96 costs < 1 ms in node (200 steps average)', () => {
  const sim = createFogSim({ resolution: 96, sizeM: 160 });
  const player = makePlayer({ x: 0, z: 0, vx: 2.5, vz: 0.5 });
  const wind = { x: 1.5, z: 0.5 };
  const dt = 1 / 60;

  // Warm up JIT.
  for (let i = 0; i < 20; i++) {
    sim.step(dt, player, wind);
    player.x += player.vx * dt;
  }

  const t0 = performance.now();
  for (let i = 0; i < 200; i++) {
    sim.step(dt, player, wind);
    player.x += player.vx * dt;
    player.z += player.vz * dt;
  }
  const avgMs = (performance.now() - t0) / 200;
  assert.ok(avgMs < 1.0, `expected avg step < 1 ms, got ${avgMs.toFixed(3)} ms`);
  sim.dispose();
});

test('7. Low flight clears weakly with height, wake piles up at edges, and texture carries HalfFloat RGBA', () => {
  const measureMinMax = (heightAboveGround) => {
    const sim = createFogSim();
    const player = makePlayer({ x: 0, z: 0, vx: 6.0, vz: 0, heightAboveGround });
    const wind = { x: 0.5, z: 1.0 };
    for (let i = 0; i < 120; i++) {
      sim.step(1 / 60, player, wind);
      player.x += player.vx * (1 / 60);
    }
    const data = sim.texture.image.data;
    let minR = Infinity;
    let maxR = -Infinity;
    let maxCurl = 0;
    for (let k = 0; k < data.length; k += 4) {
      const r = T.DataUtils.fromHalfFloat(data[k]);
      const a = T.DataUtils.fromHalfFloat(data[k + 3]);
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
      if (a > maxCurl) maxCurl = a;
    }
    sim.dispose();
    return { minR, maxR, maxCurl };
  };

  const ground = measureMinMax(0);
  const low = measureMinMax(10);
  const high = measureMinMax(25);

  assert.ok(ground.minR < 0.3 && ground.maxR > 1.1 && ground.maxR <= 1.8, `unexpected ground wake ${JSON.stringify(ground)}`);
  assert.ok(ground.maxCurl > 0.05 && ground.maxCurl <= 1.0, `unexpected curl ${ground.maxCurl}`);
  assert.ok(low.minR > ground.minR && low.minR < 0.9, `expected weaker clearing at 10 m, got ${low.minR} vs ${ground.minR}`);
  assert.ok(Math.abs(high.minR - 1) < 1e-3 && Math.abs(high.maxR - 1) < 1e-3, 'expected no effect at 25 m');
});

