import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JOURNEY, HOUR_LABELS, nextHour, courseHour } from '../src3d/journey-hours.js';

test('the game starts in the morning fog, then late afternoon, golden hour, twilight, blue hour, dusk, full moon, and wraps', () => {
  assert.deepEqual(JOURNEY.map(k => HOUR_LABELS[k]), ['Morning fog', 'Late afternoon', 'Golden hour', 'Twilight', 'Blue hour', 'Dusk', 'Full moon']);
  let hour = JOURNEY[0];
  const seen = [];
  for (let i = 0; i < JOURNEY.length; i++) { hour = nextHour(hour); seen.push(HOUR_LABELS[hour]); }
  assert.deepEqual(seen, ['Late afternoon', 'Golden hour', 'Twilight', 'Blue hour', 'Dusk', 'Full moon', 'Morning fog']);
});

test('clear morning is not on the journey, and rejoins it at the start', () => {
  assert.ok(!JOURNEY.includes('day')); assert.equal(nextHour('day'), JOURNEY[0]);
});

test('a course is always reached between the morning fog and golden hour', () => {
  const arrive = Object.fromEntries(JOURNEY.map(k => [HOUR_LABELS[k], HOUR_LABELS[courseHour(k)]]));
  assert.deepEqual(arrive, { 'Morning fog': 'Late afternoon', 'Late afternoon': 'Golden hour', 'Golden hour': 'Morning fog', Twilight: 'Morning fog', 'Blue hour': 'Morning fog', Dusk: 'Morning fog', 'Full moon': 'Morning fog' });
});

test('the dev light menu offers every hour under the same name as the player sees', () => {
  const html = readFileSync(new URL('../scene.html', import.meta.url), 'utf8');
  const menu = html.match(/<select id="light">(.*?)<\/select>/s)[1];
  const options = Object.fromEntries([...menu.matchAll(/<option value="(\w+)">([^<]+)</g)].map(m => [m[1], m[2]]));
  assert.deepEqual(options, HOUR_LABELS);
});
