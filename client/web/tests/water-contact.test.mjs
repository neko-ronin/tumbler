import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import { createWaterContacts, meshSource } from '../src3d/water-contact.js';

// A pond whose surface stands at z = 10 everywhere west of x = 50.
const waterAt = (x, y) => x < 50 ? { surface_z: 10, depth: 2, flow: [0, 0] } : null;

test('a point breaks the surface, moves through it and leaves it: entry, trace, exit', () => {
  const contacts = createWaterContacts(waterAt), phases = [];
  const path = [[0, 0, 11], [0, 0, 10.02], [1, 0, 10.02], [2, 0, 10.02], [3, 0, 11]];
  for (const [x, y, z] of path) {
    contacts.begin(.1); contacts.point('paw', x, y, z, { radius: .05, reach: .6 });
    phases.push(contacts.end().map(c => c.phase).join(','));
  }
  assert.deepEqual(phases, ['', 'entry', 'trace', 'trace', 'exit']);
});

test('entry carries its speed into the water, trace its speed along it', () => {
  const contacts = createWaterContacts(waterAt);
  contacts.begin(.1); contacts.point('p', 0, 0, 10.5); contacts.end();
  contacts.begin(.1); contacts.point('p', 0, 0, 10.0); const [entry] = contacts.end();
  assert.equal(entry.phase, 'entry'); assert.ok(Math.abs(entry.impact - 5) < 1e-6, `impact ${entry.impact}`);
  contacts.begin(.1); contacts.point('p', .3, .4, 10.0); const [trace] = contacts.end();
  assert.equal(trace.phase, 'trace'); assert.ok(Math.abs(trace.speed - 5) < 1e-6, `speed ${trace.speed}`);
  assert.equal(trace.z, 10, 'a contact sits on the surface');
});

test('nothing touches dry ground, deep water out of reach, or a point that stops reporting without an exit', () => {
  const contacts = createWaterContacts(waterAt);
  contacts.begin(.1); contacts.point('dry', 60, 0, 9); contacts.point('deep', 0, 0, 8, { reach: .6 }); assert.equal(contacts.end().length, 0);
  contacts.begin(.1); contacts.point('gone', 0, 0, 10); contacts.end();
  contacts.begin(.1); assert.deepEqual(contacts.end().map(c => c.phase), ['exit'], 'a point that vanishes in the water leaves it');
});

test('a wing skimming the water traces it with its lowest vertices, tip to tip, and only while shown', () => {
  // A 4 m flat wing, its lowest edge at the trailing side; scene y up, z = -north.
  const geometry = new T.PlaneGeometry(4, 1.2, 8, 2); geometry.rotateX(-Math.PI / 2.4);
  const mesh = new T.Mesh(geometry), rig = new T.Group(); rig.add(mesh);
  const source = meshSource(mesh, 'wing', { count: 5 }), contacts = createWaterContacts(waterAt);
  const fly = (x, height) => { rig.position.set(x, height, 0); rig.updateMatrixWorld(true); contacts.begin(1 / 30); source.report(contacts); return contacts.end(); };
  assert.equal(fly(0, 12).length, 0, 'above the water');
  const low = fly(.8, 10.2), again = fly(1.6, 10.2);
  assert.ok(low.length === 5 && low.every(c => c.kind === 'wing' && c.phase === 'entry'), `five tips break in (${low.map(c => c.phase)})`);
  assert.ok(again.every(c => c.phase === 'trace' && Math.abs(c.speed - 24) < 1e-3), 'then trace at the wing\'s speed');
  rig.visible = false;
  assert.ok(fly(2.4, 10.2).every(c => c.phase === 'exit'), 'a hidden wing leaves the water');
});
