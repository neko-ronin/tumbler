import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startFreeride, stepFreeride } from '../../../shared/activities/freeride.js';
import { rotateFlightVector } from '../../../shared/activities/rotational-flight.js';

const read = p => JSON.parse(readFileSync(new URL(`../../../${p}`, import.meta.url)));
const config = read('shared/activities/freeride.json'), balance = read('shared/activities/balance.json');
const flight = read('shared/activities/flight.json');
const dt = 1 / 120, g = config.gravity_mps2;
const plain = name => () => ({ terrain: 'x', name, label: name, ...config.surfaces[name], pocket: 0, balance: 'grass' });
const w = (o = {}) => ({ height: () => 0, traction: plain('trail'), balance, grind: null, flight, ...o });
const run = (s, input, seconds, world = w(), visit) => {
  for (let i = 0; i < Math.round(seconds * 120); i++) { s = stepFreeride(s, typeof input === 'function' ? input(s, i) : input, dt, config, world); visit?.(s); }
  return s;
};
const finite = s => [s.x, s.y, s.z, s.vx, s.vy, s.vz, s.bank,
  ...(s.wingRotation ? [...s.wingRotation.pilot.position, ...s.wingRotation.wing.position, ...s.wingRotation.pressure] : [])].every(Number.isFinite);

test('the speed wing flies on the rotational solver when the flight rules are given', () => {
  assert.equal(config.wing.solver, 'rotational');
  const s = run({ ...startFreeride(config, { x: 0, y: 0, z: 0, wing: true }), vx: 20 }, {}, .1);
  assert.ok(s.wingRotation, 'rotational wing state');
  assert.equal(run({ ...startFreeride(config, { x: 0, y: 0, z: 0, wing: true }), vx: 20 }, {}, .1, w({ flight: undefined })).wingRotation, undefined, 'no flight rules: the simple wing');
});

test('deployed at trim, the rotational speed wing lifts the rider off; at 8 m/s it cannot', () => {
  // The wing first swings over him and loads its lines: within a second at trim, at once faster.
  const fast = run({ ...startFreeride(config, { x: 0, y: 0, z: 0, wing: true }), vx: config.wing.trim_mps }, {}, 1);
  assert.equal(fast.grounded, false, 'flies');
  assert.equal(run({ ...startFreeride(config, { x: 0, y: 0, z: 0, wing: true }), vx: 1.15 * config.wing.trim_mps }, {}, .1).grounded, false, 'flies at once above trim');
  const slow = run({ ...startFreeride(config, { x: 0, y: 0, z: 0, wing: true }), vx: 8 }, {}, 1);
  assert.equal(slow.grounded, true, 'too slow to fly');
  assert.ok(finite(fast) && finite(slow));
});

test('the wing keeps its state through a hop and landing instead of re-deploying', () => {
  let s = run({ ...startFreeride(config, { x: 0, y: 0, z: 0, wing: true }), vx: 14 }, {}, 1);
  const first = s.wingRotation;
  let last = first.timeS, recreated = false, wasAir = false, landed = false;
  s = run(s, (st, i) => ({ jump: i === 0 }), 3, w(), st => {
    if (!st.wingRotation || st.wingRotation.timeS <= last) recreated = true;
    last = st.wingRotation?.timeS ?? last;
    wasAir ||= !st.grounded; landed ||= wasAir && st.grounded;
    assert.ok(finite(st));
  });
  assert.ok(wasAir, 'hopped'); assert.ok(!recreated, 'never re-created');
});

test('deploying at a standstill or rolling backwards sags without lift or NaN', () => {
  for (const vx of [0, -3]) {
    let peak = 0;
    const s = run({ ...startFreeride(config, { x: 0, y: 0, z: 0, wing: true }), vx }, {}, 2, w(), st => {
      assert.ok(finite(st), `finite at vx ${vx}`);
      peak = Math.max(peak, st.wingLift ?? 0);
    });
    assert.ok(s.wingRotation.pressure.every(p => p < .3), `sags at vx ${vx}: ${s.wingRotation.pressure}`);
    assert.ok(s.grounded && peak < .2 * g, `no lift at vx ${vx}: ${peak}`);
    const forward = rotateFlightVector(s.wingRotation.wing.orientation, [1, 0, 0]);
    assert.ok(forward[0] > .5, `wing faces where he faces at vx ${vx}: ${forward}`);
  }
});

test('the speed-wing model follows the flight rules it is given', async () => {
  const { speedWingModel } = await import('../../../shared/activities/freeride.js');
  const heavier = { ...flight, coupled: { ...flight.coupled, wing_mass_kg: 2 * flight.coupled.wing_mass_kg } };
  assert.notEqual(speedWingModel(config, heavier), speedWingModel(config, flight));
  assert.equal(speedWingModel(config, flight), speedWingModel(config, flight), 'cached per rules');
});

test('stowing mid-air keeps velocity and a redeploy starts fresh at full pressure', () => {
  let s = { ...startFreeride(config, { x: 0, y: 0, z: 200, mount: 'foot', wing: true, grounded: false }), vx: 25 };
  s = run(s, {}, 1);
  const v = [s.vx, s.vy, s.vz];
  s = stepFreeride({ ...s, wing: false }, {}, dt, config, w());
  assert.equal(s.wingRotation, undefined);
  assert.ok(Math.hypot(s.vx - v[0], s.vy - v[1]) < .5 && Math.abs(s.vz - v[2]) < .5, 'velocity kept on stow');
  const v2 = [s.vx, s.vy, s.vz];
  s = stepFreeride({ ...s, wing: true }, {}, dt, config, w());
  assert.ok(s.wingRotation && s.wingRotation.timeS < .02, 'fresh wing');
  assert.ok(s.wingRotation.pressure.every(p => p > .99), 'full pressure');
  assert.ok(Math.hypot(s.vx - v2[0], s.vy - v2[1]) < .5, 'velocity kept on redeploy');
});

test('A/D steer through weight shift and S flares: a held right turn banks right and turns', () => {
  const start = { ...startFreeride(config, { x: 0, y: 0, z: 300, mount: 'foot', wing: true, grounded: false }), vx: config.wing.trim_mps };
  // Like the parakite, a held full turn rolls in fast and winds into a spiral dive; judge the
  // roll-in, before the steep dive makes bank and track ambiguous.
  let peak = 0;
  const s = run(start, { steer: 1 }, 1.5, w(), st => { peak = Math.max(peak, st.bank); });
  assert.ok(peak > .3, `bank ${peak}`);
  assert.ok(Math.atan2(s.vy, s.vx) < -.2, `turns right: ${Math.atan2(s.vy, s.vx)}`);
  assert.ok(rotateFlightVector(s.wingRotation.wing.orientation, [0, 0, 1])[2] > 0, 'wing stays above');
  const level = run(start, {}, 1), flared = run(level, { brake: 1 }, 1);
  assert.ok(flared.vz > level.vz, 'flare pitches the rider up');
});

test('the freeride rig draws the speed wing at its solver pose, and over his hips without one', async () => {
  const T = await import('../vendor/three.module.min.js');
  const { parseGLB } = await import('../src3d/glb.js');
  const { createFreerideRig } = await import('../src3d/freeride-rig.js');
  const glb = p => parseGLB(readFileSync(new URL(`../../../shared/geometry/${p}`, import.meta.url)));
  const attach = [0, .65, 0], rig = createFreerideRig(glb(config.unicycle.asset), glb(config.wing.asset), config, attach);
  const flying = run({ ...startFreeride(config, { x: 0, y: 0, z: 300, mount: 'foot', wing: true, grounded: false }), vx: 27 }, { steer: .5 }, 1);
  rig.update(1 / 60, { ...flying, wing: true, unicycle: false, airborne: true, hips: new T.Vector3(flying.x, flying.z + .65, -flying.y) });
  rig.group.updateMatrixWorld(true);
  const { wing } = flying.wingRotation, up = rotateFlightVector(wing.orientation, [0, 0, 1]);
  const origin = wing.position.map((v, i) => v - up[i] * (config.wing.canopy_height_m - attach[1]));
  const shown = rig.wing.getWorldPosition(new T.Vector3());
  assert.ok(shown.distanceTo(new T.Vector3(origin[0], origin[2], -origin[1])) < .01, 'wing at its solver pose');
  const shownUp = new T.Vector3(0, 1, 0).applyQuaternion(rig.wing.getWorldQuaternion(new T.Quaternion()));
  assert.ok(shownUp.dot(new T.Vector3(up[0], up[2], -up[1])) > .99, 'wing up follows the solver');
  const forward = rotateFlightVector(wing.orientation, [1, 0, 0]);
  const shownForward = new T.Vector3(0, 0, 1).applyQuaternion(rig.wing.getWorldQuaternion(new T.Quaternion()));
  assert.ok(shownForward.dot(new T.Vector3(forward[0], forward[2], -forward[1])) > .99, 'wing forward follows the solver');
  const hips = new T.Vector3(1, 2, 3);
  rig.update(1 / 60, { x: 0, y: 0, z: 0, heading: 0, wing: true, unicycle: false, hips });
  assert.ok(rig.wing.position.distanceTo(hips) < 1e-9, 'no solver pose: over his hips as before');
});

test('the speed wing agrees at 120 and 240 Hz and creates no energy', () => {
  const HARD = t => t < 4 ? { push: 1 } : t < 8 ? { steer: .6 } : t < 12 ? { steer: -.6, brake: .4 } : t < 15 ? { brake: 1 } : {};
  const fly = hz => {
    let s = { ...startFreeride(config, { x: 0, y: 0, z: 2000, mount: 'foot', wing: true, grounded: false }), vx: config.wing.trim_mps };
    for (let i = 0; i < 20 * hz; i++) { s = stepFreeride(s, HARD(i / hz), 1 / hz, config, w()); assert.ok(finite(s), `finite at ${hz} Hz`); }
    return s;
  };
  const a = fly(120), b = fly(240);
  const gap = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  assert.ok(gap < 2, `120/240 Hz gap ${gap}`);
  for (const s of [a, b]) {
    assert.equal(s.wingRotation.ledger.controlWorkJ, 0);
    assert.ok(Math.abs(s.wingRotation.ledger.numericalJ) < .01 * Math.abs(s.wingRotation.ledger.airWorkJ), `residual ${s.wingRotation.ledger.numericalJ}`);
  }
});
