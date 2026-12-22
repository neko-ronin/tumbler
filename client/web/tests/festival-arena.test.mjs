import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from '../vendor/three.module.min.js';
import {spline} from '../src3d/festival-arena.js';
import {parseGLB} from '../src3d/glb.js';
import {buildWorldCollision} from '../src3d/collision.js';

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

test('the opening shots fly clear of the trees round the lake',()=>{
  const bytes=p=>readFileSync(new URL(`../../../${p}`,import.meta.url)),[sx,sy]=rules.spot_xy_m;
  const near=JSON.parse(bytes('shared/world/out/placement.json')).instances.filter(i=>/tree|redwood/.test(i.kind)&&Math.hypot(i.position_m[0]-sx,i.position_m[1]-sy)<140);
  const glb=p=>{const b=bytes('shared/geometry/'+p);return parseGLB(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
  const hit=buildWorldCollision({instances:near},Object.fromEntries([...new Set(near.map(i=>i.asset))].map(a=>[a,glb(a)])));
  // The shore is near enough flat for the nearest tree's foot to stand for the ground.
  const ground=(x,y)=>near.reduce((a,b)=>Math.hypot(b.position_m[0]-x,b.position_m[1]-y)<Math.hypot(a.position_m[0]-x,a.position_m[1]-y)?b:a).position_m[2];
  const P=A.intro.shots.map(({from:[x,y,h]})=>new Vector3(sx+x,sy+y,ground(sx+x,sy+y)+h)),at=i=>P[Math.max(0,Math.min(P.length-1,i))],p=new Vector3();
  assert.ok(near.length>20,`${near.length} trees`);
  for(let i=0;i<P.length-1;i++)for(let n=0;n<=100;n++){
    spline(at(i-1),at(i),at(i+1),at(i+2),n/100,p);
    // 2 m of air over the treetops, where boughs reach past the crown's outline; low down it passes under boughs.
    const high=p.z-ground(p.x,p.y)>12,met=hit.soft([p.x,p.y,p.z],high?2:.3);
    assert.equal(met.length,0,`move ${i}, ${n}% through, at ${[p.x-sx,p.y-sy,p.z].map(v=>v.toFixed(1))}: in ${met.map(o=>o.shape.id)}`);
  }
});
