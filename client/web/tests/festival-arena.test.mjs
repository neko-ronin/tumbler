import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const rules=JSON.parse(readFileSync(new URL('../../../shared/play/festival.json',import.meta.url)));
const A=rules.arena,gates=rules.decor.gates.map(g=>g.offset_m);

test('the arena holds the festival: every gate, guest and the way in are inside its wall, and he arrives clear of the gate prompt',()=>{
  for(const [x,y] of [...gates,...rules.guests.cats.map(c=>c.offset_m)])assert.ok(Math.hypot(x,y)<A.radius_m-10,`${x},${y}`);
  assert.ok(A.enter_m<A.radius_m,'he is inside the wall by the time the card comes down');
  assert.ok(A.in_m>A.gate_m+1,'arriving just inside the gate must not ask him to leave');
  const [gx,gy]=gates[0],l=Math.hypot(gx,gy),stand=[gx-gx/l*A.in_m,gy-gy/l*A.in_m];
  assert.ok(Math.hypot(...stand)<rules.guests.in_m,'he arrives inside the evening, so it begins under the card');
  assert.equal(A.intro.seconds.length,A.intro.shots.length,'one length for each move: shot to shot, the last to behind him');
});
