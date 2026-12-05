/** Pure geometry tests for the festoon lights: shore crossing, village ring,
 *  wrapped island trees, light pools and palettes. No renderer, no DOM: the
 *  planner and the safety assertion are the contract.
 *  Run with `node --test client/web/tests/rope-lights.test.mjs`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import { planRopeLights, catenaryAt, selfCheck, buildRopeLights } from '../src3d/rope-lights.js';

const LEVEL = 30;
/** A small stand-in for the real valley: a village slope, a shallow shore, a
 *  5 m channel and an island crown. `height` takes MAP x/y, like ground.height. */
function height(x, y) {
  if (y >= 76) return 29 + (y - 76) * 19 / 84;
  if (y >= 30) return LEVEL - (1 + 4 * Math.sin(Math.PI * (y - 30) / 46));
  return LEVEL + 8 * Math.exp(-((x / 40) ** 2 + (y / 25) ** 2));
}
const args = () => ({
  islandXY: [0, 0],
  villageAnchors: [
    { position_m: [140, 300, 60], tags: ['far'] },
    { position_m: [0, 160, 47.4], tags: ['B1'] },
  ],
  height,
  waterLevel: LEVEL,
});
/** Six village trunks round a clearing (B1 nearest the shore) and two conifers
 *  on the island crown, as main.js passes them. */
const fullArgs = () => ({
  islandXY: [0, 0],
  villageAnchors: [[0, 152], [12, 158], [12, 168], [0, 174], [-12, 168], [-12, 158]],
  islandTrees: [
    { xy: [10, 10], base: height(10, 10), height: 20, radius: 4 },
    { xy: [-8, 14], base: height(-8, 14), height: 18, radius: 3.5 },
  ],
  height,
  waterLevel: LEVEL,
});
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
/** The same six trunks with the measured 3.65 m clean-bark radius, as main.js
 *  now passes them. */
const trunkArgs = () => {
  const anchors = fullArgs().villageAnchors;
  return {
    islandXY: [0, 0], villageAnchors: anchors,
    villageTrunks: anchors.map(xy => ({ xy, base: height(...xy), radius: 3.65 })),
    islandTrees: fullArgs().islandTrees, height, waterLevel: LEVEL,
  };
};
const sameXY = (a, b) => a[0] === b[0] && a[1] === b[1];
const insidePoly = ([x, z], poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};
const shrink = (poly, metres) => {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  return poly.map(([x, z]) => {
    const dx = cx - x, dz = cz - z, d = Math.hypot(dx, dz) || 1;
    return [x + dx / d * metres, z + dz / d * metres];
  });
};
const polyArea = poly => Math.abs(poly.reduce((s, p, i) => {
  const q = poly[(i + 1) % poly.length];
  return s + p[0] * q[1] - q[0] * p[1];
}, 0)) / 2;

test('catenary ends meet their supports and the middle sags by the named amount', () => {
  const span = { a: [0, 10, 0], b: [20, 10, 0], sag: 2, length: 20 };
  assert.deepEqual(catenaryAt(span, 0), [0, 10, 0]);
  assert.deepEqual(catenaryAt(span, 1), [20, 10, 0]);
  assert.ok(Math.abs(catenaryAt(span, 0.5)[1] - 8) < 1e-9);
  const q1 = catenaryAt(span, 0.25)[1], q3 = catenaryAt(span, 0.75)[1];
  assert.ok(Math.abs(q1 - q3) < 1e-9);
  const drop = 10 - q1;
  assert.ok(drop > 1.2 && drop < 1.8, `quarter drop ${drop} should be a catenary shape`);
  assert.ok(q1 > 8 && q1 < 10);
});

test('planner is deterministic and chooses the nearest village trunk', () => {
  const a = planRopeLights(args()), b = planRopeLights(args());
  assert.deepEqual(a, b);
  assert.deepEqual(a.anchor, [0, 52.2, -160]); // ground 48, 4.2 m up, scene z = -map y
  assert.equal(a.island.length, 3); // a real post on the crown, not the bare centre
  assert.ok(Math.abs(a.island[2] + 24) < 2);
  assert.ok(a.posts.length >= 4);
  assert.ok(a.spans.length === a.posts.length); // one support is the village trunk, not a post
  assert.ok(a.stats.bulbs > 100 && a.stats.bulbs < 3000);
  assert.ok(a.stats.waterBulbs > 0);
  assert.equal(a.reflections.length, a.stats.waterBulbs);
});

test('bulbs over water get a reflection anchored at the lake surface', () => {
  const plan = planRopeLights(args());
  let overWater = 0;
  for (const span of plan.spans) for (const [x, y, z] of span.bulbs) {
    if (height(x, -z) < LEVEL) overWater += 1;
  }
  assert.ok(overWater > 0);
  assert.equal(plan.reflections.length, overWater);
  for (const r of plan.reflections) {
    assert.equal(r.position[1], LEVEL); // the mirror sits on the water, not below it
    assert.ok(height(r.position[0], -r.position[2]) < LEVEL); // directly under a water bulb
    assert.ok(r.height > 0); // bulb height above the surface, for the streak length
    assert.equal(plan.bulbs[r.bulb * 3], r.position[0]);
  }
});

test('post feet stay on ground or in less than 2 m of water, and bulbs keep clearance', () => {
  const plan = planRopeLights(args());
  for (const post of plan.posts) {
    const ground = height(post.foot[0], -post.foot[2]);
    assert.ok(LEVEL - ground <= 2, `post foot depth ${LEVEL - ground}`);
  }
  for (const span of plan.spans) {
    assert.ok(span.bulbSpacing >= 0.48 && span.bulbSpacing <= 0.78);
    assert.ok(span.bulbs.length > 0);
    for (const [x, y, z] of span.bulbs) {
      const floor = Math.max(LEVEL, height(x, -z));
      assert.ok(y - floor >= 0.6 - 1e-6, `bulb clearance ${(y - floor).toFixed(3)} m`);
    }
  }
  assert.ok(plan.stats.minClearance >= 0.6 - 1e-6);
});

test('the safety assertion rejects a bulb in the water and over-deep posts', () => {
  const plan = planRopeLights(args());
  assert.doesNotThrow(() => selfCheck(plan, { height, waterLevel: LEVEL }));
  const flooded = structuredClone(plan);
  flooded.spans[0].bulbs[0][1] = LEVEL - 1;
  assert.throws(() => selfCheck(flooded, { height, waterLevel: LEVEL }), /bulb/);
  const deep = structuredClone(plan);
  deep.posts[0].foot[2] = -50; // map y = 50: the channel is 5 m deep there
  assert.throws(() => selfCheck(deep, { height, waterLevel: LEVEL }), /post foot/);
});

test('the village ring closes on the first trunk and every bulb clears a walker', () => {
  const plan = planRopeLights(fullArgs());
  const loop = plan.ringSpans.filter(s => !s.cross);
  assert.equal(loop.length, 6);
  for (let i = 0; i < loop.length; i += 1) {
    const next = loop[(i + 1) % loop.length];
    for (let k = 0; k < 3; k += 1) assert.ok(near(loop[i].b[k], next.a[k]), 'ring span ends at the next attachment');
  }
  assert.ok(near(loop[loop.length - 1].b[0], loop[0].a[0]), 'last span ends at the first trunk');
  for (const span of plan.ringSpans) for (const [x, y, z] of span.bulbs) {
    const floor = Math.max(LEVEL, height(x, -z));
    assert.ok(y - floor >= 2.5 - 1e-6, `ring bulb clearance ${(y - floor).toFixed(3)} m`);
  }
  assert.ok(plan.stats.parts.ring > 100);
});

test('helix bulbs hug the drawn crown, starting at max(1.8, 0.12h) and ending at 0.9h', () => {
  const plan = planRopeLights(fullArgs());
  assert.equal(plan.wraps.length, 2);
  for (const w of plan.wraps) {
    assert.ok(w.bulbs.length > 50);
    assert.ok(near(w.bottom, Math.max(1.8, 0.12 * w.height), 1e-6));
    assert.ok(near(w.top, 0.9 * w.height, 1e-6));
    for (const [x, y, z] of w.bulbs) {
      const up = y - w.base;
      assert.ok(up >= w.bottom - 1e-6 && up <= w.top + 1e-6, `helix height ${up.toFixed(2)} m`);
      const t = Math.max(0, Math.min(1, (up - 1.8) / (0.95 * w.height)));
      const cone = w.radius * Math.pow(Math.max(0, 1 - t), 0.9);
      const r = Math.hypot(x - w.xy[0], -z - w.xy[1]);
      assert.ok(Math.abs(r - cone) < 0.06, `helix radius ${r.toFixed(2)} should hug ${cone.toFixed(2)} m`);
    }
  }
  assert.equal(plan.stats.parts.wraps, plan.wraps.reduce((n, w) => n + w.bulbs.length, 0));
});

test('the glow pool is draped on the ground and covers the ring and the trees', () => {
  const plan = planRopeLights(fullArgs());
  assert.ok(plan.glow.position.length / 3 > 100);
  for (let i = 0; i < plan.glow.position.length; i += 3) {
    const [x, y, z] = [plan.glow.position[i], plan.glow.position[i + 1], plan.glow.position[i + 2]];
    assert.ok(near(y, height(x, -z) + 1.0, 1e-3), 'glow sheet sits 1 m up, over the grass');
  }
  assert.equal(plan.glow.index.length % 6, 0);
  for (let i = 0; i < plan.glow.index.length; i += 1) assert.ok(plan.glow.index[i] < plan.glow.position.length / 3);
  assert.ok(plan.glow.influence.length > 0);
  for (let i = 0; i < plan.glow.influence.length; i += 1) assert.ok(plan.glow.influence[i] < plan.bulbs.length / 3);
});

test('the pool fades to zero at its edge and stays dim, with bulb colour', () => {
  const plan = planRopeLights(fullArgs());
  const lights = buildRopeLights(plan, {});
  const colour = lights.glow.geometry.attributes.aGlowColor.array;
  const edge = plan.glow.edge;
  assert.ok(edge.length === plan.glow.position.length / 3);
  let edges = 0, interior = 0, peak = 0, lit = null;
  for (let v = 0; v < edge.length; v += 1) {
    const c = [colour[v * 3], colour[v * 3 + 1], colour[v * 3 + 2]];
    if (edge[v] === 0) { edges += 1; assert.deepEqual(c, [0, 0, 0], 'edge vertex is black'); }
    if (edge[v] === 1 && Math.max(...c) > 0) { interior += 1; lit = c; }
    peak = Math.max(peak, ...c);
  }
  assert.ok(edges > 20 && interior > 20, `${edges} edge, ${interior} lit vertices`);
  assert.ok(peak > 0 && peak <= 0.3 + 1e-6, `peak pool brightness ${peak.toFixed(3)}`);
  assert.ok(lit && (lit[0] !== lit[1] || lit[1] !== lit[2]), 'the pool is coloured, not white/grey');
  lights.dispose();
});

test('palettes recolour bulbs, halos and the pool; christmas is the default', () => {
  const plan = planRopeLights(fullArgs());
  const lights = buildRopeLights(plan, { style: { time: { value: 1 }, wind: { value: new T.Vector2(1, 0) } } });
  assert.equal(lights.palette, 'christmas');
  assert.equal(lights.halos.material.uniforms.uTwinkle.value, 1);
  const halo = lights.halos.geometry.attributes.aColor.array.slice();
  const bulb = lights.bulbMesh.instanceColor.array.slice();
  const pool = lights.glow.geometry.attributes.aGlowColor.array.slice();
  const refl = lights.reflections.geometry.attributes.aColor.array.slice();
  const warmTint = lights.glowColour();
  lights.setPalette('warm');
  assert.equal(lights.palette, 'warm');
  assert.equal(lights.halos.material.uniforms.uTwinkle.value, 0);
  assert.notDeepEqual(Array.from(lights.halos.geometry.attributes.aColor.array), Array.from(halo));
  assert.notDeepEqual(Array.from(lights.bulbMesh.instanceColor.array), Array.from(bulb));
  assert.notDeepEqual(Array.from(lights.glow.geometry.attributes.aGlowColor.array), Array.from(pool));
  assert.notDeepEqual(Array.from(lights.reflections.geometry.attributes.aColor.array), Array.from(refl));
  assert.deepEqual(lights.glowColour(), [1, 0.55, 0.22]);
  assert.notDeepEqual(lights.glowColour(), warmTint);
  lights.setPalette('christmas');
  assert.deepEqual(Array.from(lights.halos.geometry.attributes.aColor.array), Array.from(halo));
  assert.deepEqual(Array.from(lights.glow.geometry.attributes.aGlowColor.array), Array.from(pool));
  assert.deepEqual(lights.glowColour(), warmTint);
  lights.dispose();
});

test('the drawing is six draws, dims to hidden, and follows the wind clock', () => {
  const plan = planRopeLights(args());
  const style = { time: { value: 1 }, wind: { value: new T.Vector2(1, 0) } };
  const lights = buildRopeLights(plan, { style });
  assert.equal(lights.group.children.length, 6);
  assert.equal(lights.stats.drawCalls, 6);
  assert.equal(lights.bulbs.length, plan.stats.bulbs * 3);
  for (let i = 0; i < 3; i += 1) {
    assert.ok(Math.abs(lights.bulbs[i] - plan.spans[0].bulbs[0][i]) < 1e-4);
  }
  const refl = lights.reflections;
  assert.equal(refl.geometry.attributes.position.count, plan.reflections.length * 4);
  assert.equal(refl.geometry.index.count, plan.reflections.length * 6);
  assert.ok(refl.renderOrder > 0);
  assert.equal(refl.material.blending, T.AdditiveBlending);
  assert.equal(refl.material.depthWrite, false);
  assert.equal(refl.material.depthTest, true);
  assert.equal(refl.material.fog, false);
  assert.equal(refl.geometry.attributes.position.getY(0), LEVEL);
  assert.equal(lights.group.visible, true);
  lights.setLevel(0);
  assert.equal(lights.group.visible, false);
  assert.equal(lights.glow.visible, false);
  assert.equal(refl.material.uniforms.uLevel.value, 0);
  lights.setLevel(0.5);
  assert.equal(lights.group.visible, true);
  assert.equal(lights.glow.visible, true);
  assert.equal(lights.halos.material.uniforms.uLevel.value, 0.5);
  assert.equal(refl.material.uniforms.uLevel.value, 0.5);
  lights.update(12.5, [0.75, -0.25]);
  const u = lights.halos.material.uniforms;
  assert.equal(u.uTime.value, 12.5);
  assert.deepEqual(u.uWind.value.toArray(), [0.75, -0.25]);
  assert.equal(refl.material.uniforms.uTime.value, 12.5);
  assert.deepEqual(refl.material.uniforms.uWind.value.toArray(), [0.75, -0.25]);
  assert.ok(lights.bulbMesh.material.onBeforeCompile);
  lights.dispose();
  assert.equal(lights.group.parent, null);
});

test('each village trunk carries a surface garland, and no cross spans remain', () => {
  const plan = planRopeLights(trunkArgs());
  assert.equal(plan.villageWraps.length, 6);
  assert.equal(plan.ringSpans.length, 6);
  assert.ok(plan.ringSpans.every(s => !s.cross), 'the atrium has no cross strings');
  for (const w of plan.villageWraps) {
    assert.equal(w.radius, 3.65);
    assert.ok(w.bulbs.length >= 60 && w.bulbs.length <= 200, `${w.bulbs.length} bulbs per trunk`);
    for (const [x, y, z] of w.bulbs) {
      const up = y - w.base;
      assert.ok(up >= 5 - 1e-6 && up <= 11 + 1e-6, `garland bulb at ${up.toFixed(2)} m`);
      const r = Math.hypot(x - w.xy[0], z + w.xy[1]);
      assert.ok(r >= 3.65 + 0.15 - 0.01 && r <= 3.65 + 0.2 + 0.005, `garland radius ${r.toFixed(3)} m`);
    }
    for (const t of [w.tPrev, w.tNext]) {
      const p = w.pointAt(t);
      const up = p[1] - w.base;
      assert.ok(up >= 6 && up <= 8, `attach ${up.toFixed(2)} m above the trunk's own ground`);
      assert.ok(near(Math.hypot(p[0] - w.xy[0], p[2] + w.xy[1]), 3.65 + 0.2, 1e-9), 'attach on the bole surface');
    }
  }
  assert.equal(plan.stats.parts.villageWraps, plan.villageWraps.reduce((n, w) => n + w.bulbs.length, 0));
});

test('no ring or garland bulb enters a trunk, and none hangs below 3 m', () => {
  const plan = planRopeLights(trunkArgs());
  for (const trunk of plan.villageTrunks) {
    for (const bulbs of [plan.ringSpans.flatMap(s => s.bulbs), ...plan.villageWraps.map(w => w.bulbs)]) {
      for (const [x, y, z] of bulbs) {
        const up = y - trunk.base;
        if (up < 4.5 || up > 14) continue;
        const r = Math.hypot(x - trunk.xy[0], z + trunk.xy[1]);
        assert.ok(r >= trunk.radius + 0.1 - 1e-6, `bulb ${r.toFixed(3)} m from trunk ${trunk.xy}`);
      }
    }
  }
  for (const s of plan.ringSpans) for (const [x, y, z] of s.bulbs) {
    assert.ok(y - height(x, -z) >= 3 - 1e-6, `ring bulb ${(y - height(x, -z)).toFixed(2)} m above ground`);
  }
  assert.doesNotThrow(() => selfCheck(plan, { height, waterLevel: LEVEL }));
});

test('the swags stay outside the atrium shrunk by 1 m', () => {
  const plan = planRopeLights(trunkArgs());
  const centres = plan.villageTrunks.map(t => [t.xy[0], -t.xy[1]]);
  const interior = shrink(centres, 1);
  for (const s of plan.ringSpans) {
    const m = s.bulbs[Math.floor(s.bulbs.length / 2)];
    assert.equal(insidePoly([m[0], m[2]], interior), false, `midpoint of ${s.fromXY} -> ${s.toXY} cuts the atrium`);
  }
});

test('the garland closes through every trunk and each swag ends on a spiral', () => {
  const plan = planRopeLights(trunkArgs());
  const cx = plan.villageTrunks.reduce((s, t) => s + t.xy[0], 0) / 6;
  const cy = plan.villageTrunks.reduce((s, t) => s + t.xy[1], 0) / 6;
  const expected = plan.villageTrunks.map(t => t.xy).slice().sort((a, b) =>
    Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  assert.deepEqual(plan.ringSpans.map(s => s.fromXY), expected);
  for (let i = 0; i < plan.ringSpans.length; i += 1) {
    const s = plan.ringSpans[i], next = plan.ringSpans[(i + 1) % plan.ringSpans.length];
    assert.ok(sameXY(s.toXY, next.fromXY), 'one trunk hands the garland to the next');
  }
  assert.ok(sameXY(plan.ringSpans.at(-1).toXY, plan.ringSpans[0].fromXY), 'the last swag returns to the first trunk');
  for (const s of plan.ringSpans) {
    const from = plan.villageWraps.find(w => sameXY(w.xy, s.fromXY));
    const to = plan.villageWraps.find(w => sameXY(w.xy, s.toXY));
    assert.ok(from && to);
    for (let k = 0; k < 3; k += 1) {
      assert.ok(near(s.a[k], from.pointAt(s.fromT)[k], 1e-9), 'swag starts on the first trunk\'s spiral');
      assert.ok(near(s.b[k], to.pointAt(s.toT)[k], 1e-9), 'swag ends on the next trunk\'s spiral');
    }
  }
});

test('the shore run starts on the nearest trunk surface and the pool lights the hull', () => {
  const plan = planRopeLights(trunkArgs());
  const nearest = plan.villageTrunks.reduce((a, t) => Math.hypot(t.xy[0], t.xy[1]) < Math.hypot(a.xy[0], a.xy[1]) ? t : a);
  assert.ok(sameXY(nearest.xy, [0, 152]));
  assert.ok(near(Math.hypot(plan.anchor[0] - nearest.xy[0], plan.anchor[2] + nearest.xy[1]), 3.65 + 0.2));
  assert.ok(near(plan.anchor[1], nearest.base + 7));
  for (let k = 0; k < 3; k += 1) assert.ok(near(plan.spans[0].a[k], plan.anchor[k]));
  assert.ok(plan.atriumHull?.length >= 3);
  const centres = plan.villageTrunks.map(t => [t.xy[0], -t.xy[1]]);
  for (const c of centres) assert.ok(insidePoly(c, plan.atriumHull), 'the pool covers every trunk');
  const xs = plan.atriumHull.map(p => p[0]), zs = plan.atriumHull.map(p => p[1]);
  assert.ok(polyArea(plan.atriumHull) < (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs)) - 1,
    'the pool follows the hull rather than a bounding box');
  const lights = buildRopeLights(plan, {});
  assert.equal(lights.stats.drawCalls, 6);
  assert.equal(lights.group.children.length, 6);
  const cx = centres.reduce((s, p) => s + p[0], 0) / centres.length;
  const cz = centres.reduce((s, p) => s + p[1], 0) / centres.length;
  const colour = lights.glow.geometry.attributes.aGlowColor.array;
  let closestVertex = null;
  for (let v = 0; v < plan.glow.edge.length; v += 1) {
    const d = Math.hypot(plan.glow.position[v * 3] - cx, plan.glow.position[v * 3 + 2] - cz);
    if (!closestVertex || d < closestVertex.d) closestVertex = { d, v };
  }
  assert.ok(closestVertex.d < 2.5, 'a pool vertex sits at the atrium centre');
  assert.equal(plan.glow.edge[closestVertex.v], 1);
  assert.ok(Math.max(...colour.slice(closestVertex.v * 3, closestVertex.v * 3 + 3)) > 0, 'the atrium floor itself is lit');
  lights.dispose();
});
