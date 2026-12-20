import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JOURNEY, HOUR_LABELS, nextHour, courseHour } from '../src3d/journey-hours.js';

test('the journey runs late afternoon, golden hour, twilight, blue hour, dusk, then wraps', () => {
  assert.deepEqual(JOURNEY.map(k => HOUR_LABELS[k]), ['Late afternoon', 'Golden hour', 'Twilight', 'Blue hour', 'Dusk']);
  let hour = JOURNEY[0];
  const seen = [];
  for (let i = 0; i < JOURNEY.length; i++) { hour = nextHour(hour); seen.push(HOUR_LABELS[hour]); }
  assert.deepEqual(seen, ['Golden hour', 'Twilight', 'Blue hour', 'Dusk', 'Late afternoon']);
});

test('moon, fog and morning are not on the journey, and rejoin it at the start', () => {
  for (const k of ['moon', 'fog', 'day']) { assert.ok(!JOURNEY.includes(k)); assert.equal(nextHour(k), JOURNEY[0]); }
});

test('a course is always reached in daylight, golden hour at the latest', () => {
  const arrive = Object.fromEntries([...JOURNEY, 'moon'].map(k => [HOUR_LABELS[k], HOUR_LABELS[courseHour(k)]]));
  assert.deepEqual(arrive, { 'Late afternoon': 'Golden hour', 'Golden hour': 'Late afternoon', Twilight: 'Late afternoon', 'Blue hour': 'Late afternoon', Dusk: 'Late afternoon', 'Full moon': 'Late afternoon' });
});

test('the dev light menu offers every hour under the same name as the player sees', () => {
  const html = readFileSync(new URL('../scene.html', import.meta.url), 'utf8');
  const menu = html.match(/<select id="light">(.*?)<\/select>/s)[1];
  const options = Object.fromEntries([...menu.matchAll(/<option value="(\w+)">([^<]+)</g)].map(m => [m[1], m[2]]));
  assert.deepEqual(options, HOUR_LABELS);
});
