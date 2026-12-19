// The festival plan (S2 D3): placed where festival.json says, bulbs never within reach, nothing in the fire.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCollisionIndex} from '../../../shared/activities/collision.js';
import {TUNE} from '../src3d/festival-music.js';
import {planFestival,catenaryAt,C9} from '../src3d/festival-decor.js';

const config=JSON.parse(readFileSync(new URL('../../../shared/play/festival.json',import.meta.url)));
const slope=(x,y)=>34+.05*(x+668)+.03*(y+268);  // a gentle shore like the chosen spot's (grade ~0.05)

test('the festival stands on the chosen spot, round the fire',()=>{
  const plan=planFestival(config,slope);
  assert.deepEqual([plan.fire[0],-plan.fire[2]],config.spot_xy_m);
  assert.equal(plan.posts.length,config.lights.posts);
  for(const p of plan.posts)assert.ok(Math.abs(Math.hypot(p.foot[0]-plan.fire[0],p.foot[2]-plan.fire[2])-config.lights.ring_radius_m)<1e-6);
});

test('every ring bulb hangs clear of a walker, and the spans end on the posts',()=>{
  const plan=planFestival(config,slope),ring=plan.ringBulbs;
  for(let i=0;i<ring;i++){const [x,y,z]=plan.bulbs.slice(i*3,i*3+3);assert.ok(y-slope(x,-z)>=config.lights.min_clear_m-.05,`bulb ${i} at ${(y-slope(x,-z)).toFixed(2)} m`);}
  for(const s of plan.spans){assert.deepEqual(catenaryAt(s,0).map(v=>+v.toFixed(6)),s.a.map(v=>+v.toFixed(6)));}
  assert.ok(plan.colour.every(c=>c>=0&&c<C9.length));
  assert.ok(plan.bulbs.every(Number.isFinite));
});

test('the seats keep out of the fire',()=>{
  const plan=planFestival(config,slope),d=p=>Math.hypot(p[0]-plan.fire[0],p[2]-plan.fire[2]);
  for(const s of plan.seats)assert.ok(d(s.at)>config.bonfire.radius_m+1);
});

test('tree bulbs lie on the branches given, out of reach, capped, and up the whole tree',()=>{
  const branch=z=>({path:[[-672,-262,z,.1],[-669,-262,z-.2,.05],[-667,-262,z-.3,.02]]});
  const branches=Array.from({length:120},(_,i)=>branch(35+i*.15)),plan=planFestival(config,slope,[{branches}]);
  const lit=[];for(let i=plan.ringBulbs;i<plan.treeEnd;i++)lit.push([...plan.bulbs.slice(i*3,i*3+3)]);
  assert.equal(lit.length,config.trees.max_bulbs_per_tree);
  for(const [x,y,z] of lit){assert.ok(x>=-670.01&&x<=-666.99&&Math.abs(z-262)<1e-3);assert.ok(y-slope(x,-z)>=config.lights.min_clear_m);}
  const ups=lit.map(p=>p[1]);assert.ok(Math.max(...ups)>51&&Math.min(...ups)<39);
});

// Trunks round the spot, as offsets (survey 2026-12-07).
const TRUNKS=[[-4.1,6],[4.6,22.3],[21.5,14.2],[-15.5,-41.3],[4,-47.2],[47.8,1.8],[22,-46.2],[-33.2,-40.1],[62.1,-45.6],[76.1,-42.8]];
const apart=(a,b,gap)=>a.min[0]-gap>b.max[0]||b.min[0]-gap>a.max[0]||a.min[1]-gap>b.max[1]||b.min[1]-gap>a.max[1];

test('the decor stands clear of the fire, the trees and itself',()=>{
  const plan=planFestival(config,slope),{props}=plan,thing=id=>/(seat|pyramid|gate|bandstand)/.exec(id)?.[0]??/:([a-z]+\d*)/.exec(id)[1];
  for(const p of [...props.gates,...props.stalls,...props.canes,...props.cats,...props.lanterns,...props.tents,...props.baubles,...props.tables,props.pyramid,props.woodpile])
    assert.ok(Math.hypot(p.at[0]-plan.fire[0],p.at[2]-plan.fire[2])>config.lights.ring_radius_m,'outside the ring');
  for(const s of props.solids)for(const [x,y] of TRUNKS)assert.ok(apart(s,{min:[x-668,y-268],max:[x-668,y-268]},.5),`${s.id} clear of the trunk at ${x},${y}`);
  for(const [i,a] of plan.solids.entries())for(const b of plan.solids.slice(i+1))if(thing(a.id)!==thing(b.id))assert.ok(apart(a,b,0),`${a.id} and ${b.id} overlap`);
  assert.ok(props.lanterns.every(l=>l.at[1]>config.decor.lantern_min_z_m));
});

test('a walker has a clear way from the banners through the gate and street to the fire, and down to the rink',()=>{
  const {solids}=planFestival(config,slope),{lantern_paths:[approach,down],market,gates,rink}=config.decor;
  const routes=[[...[...approach].reverse(),gates[0].offset_m,market.from_m,market.to_m,[7,-4.3]],[[-1,12],gates[1].offset_m,...down,[0,rink.centre_m[1]-8]]];
  for(const route of routes)for(let i=1;i<route.length;i++)for(let f=0;f<=1;f+=.02){const x=route[i-1][0]+(route[i][0]-route[i-1][0])*f-668,y=route[i-1][1]+(route[i][1]-route[i-1][1])*f-268;
    for(const s of solids)assert.ok(apart(s,{min:[x,y],max:[x,y]},.9),`${s.id} stands in the way at ${x.toFixed(1)},${y.toFixed(1)}`);}
});

test('the festival is solid only while it stands',()=>{
  const solids=planFestival(config,slope).solids,hit=createCollisionIndex([]);solids.forEach(hit.add);
  const from=[-680,-268,35],to=[-660,-268,35];
  assert.ok(hit(from,to,.3)?.id.startsWith('festival:'));
  for(const s of solids)s.off=true;
  assert.equal(hit(from,to,.3),null);
});

test('the rink is big, on the ice, and open at both ends',()=>{
  const {props}=planFestival(config,slope),R=config.decor.rink;
  assert.ok(R.radii_m[0]*2>=100&&R.radii_m[1]*2>=60);
  for(const p of props.rink)assert.equal(p.at[1],R.ice_z_m);
  for(const p of props.rink)assert.ok(Math.abs(p.at[0]+668-R.centre_m[0])>R.way_in_m*.9,'posts leave the way in clear');
});

test('the music box plays whole bars',()=>{
  assert.equal(TUNE.reduce((n,[,beats])=>n+beats,0),64);
});

test('the rink canopy hangs clear of skaters',()=>{
  const {spans,props}=planFestival(config,(x,y)=>Math.min(slope(x,y),y>-236?12:99)),R=config.decor.rink,hung=spans.filter(s=>s.a[0]===props.ice.at[0]&&s.a[2]===props.ice.at[2]);
  assert.equal(hung.length,R.posts/2);
  for(const s of hung)for(let k=0;k<=20;k++)assert.ok(catenaryAt(s,k/20)[1]>R.ice_z_m+2.5);
});
