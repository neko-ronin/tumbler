// The Ghost Run (shared/play/ghost-race.js) on the real run with the real unicycle: the race can be ridden, the ghost is
// only a replay until he is near, and then fights, and each of its tricks has an answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import {trailWorld,json} from './helpers/trail-world.mjs';
import {startFreeride,stepFreeride,strikeRider,createTraction} from '../../../shared/activities/freeride.js';
import {createRaceLine,sampleRun,timeAt,startRace,stepRace,validRun} from '../../../shared/play/ghost-race.js';
import {createRaceRider} from '../../../shared/play/race-rider.js';

const w=trailWorld(),config=json('shared/play/ghost-race.json'),rec=json('shared/play/ghost-run.json'),free=json('shared/activities/freeride.json');
const line=createRaceLine(w.worldmap.tracks.find(t=>t.id===config.track));
const world={height:w.rideHeight,traction:createTraction(free,(x,y)=>w.onPath(x,y)?'trail':'bare'),hitTest:null,balance:w.balance};

/** Ride a whole race; `drive(input, race, s)` may change what the rider does. */
export function ride({top_mps=13,drive=(i)=>i,seed=1,limit=260}={}){
  const start=line.at(config.start_m,-.8),race=startRace(config,line,rec,seed),log=[];
  const rider=createRaceRider(line,{top_mps,lane:()=>-.5});
  let s=startFreeride(free,{...start,z:w.rideHeight(start.x,start.y)}),lastGhost=race.ghost.s;
  for(let t=0;t<limit&&race.phase!=='done';t+=1/60){
    for(let k=0;k<2&&race.phase!=='countdown';k++){const i=drive(rider(s,race.player.s),race,s);s=stepFreeride(s,i,1/120,free,world);i.jump=false;}
    const events=stepRace(race,{x:s.x,y:s.y,height:s.z-w.rideHeight(s.x,s.y),vx:s.vx,vy:s.vy,grounded:s.grounded,down:!!s.tumble,riding:true},1/60,config,line,rec);
    for(const e of events){log.push({...e,t:race.t,s:race.player.s});if(e.type==='hit')s=strikeRider(s,e,free);
      if(e.type==='rescue'){const at=line.at(e.s);s=startFreeride(free,{...at,z:w.rideHeight(at.x,at.y)});}}
    assert.ok(Math.abs(race.ghost.o)<3.2&&Number.isFinite(race.ghost.s),`the ghost left the trail: ${race.ghost.o}`);
    assert.ok(race.ghost.s-lastGhost<.6&&race.ghost.s-lastGhost>-.01,`the ghost jumped ${(race.ghost.s-lastGhost).toFixed(2)} m in a frame (${race.ghost.mode})`);lastGhost=race.ghost.s;
  }
  return {race,log,count:type=>log.filter(e=>e.type===type).length};
}

test('the recording is a whole run and reads back by time and by place',()=>{
  assert.ok(validRun(rec,config));assert.ok(!validRun({...rec,s:rec.s.slice(0,50)},config));
  for(const s of [100,600,1200])assert.ok(Math.abs(sampleRun(rec,timeAt(rec,s)).s-s)<.05);
});

test('a steady rider finishes, is attacked on the way, and gets back up each time',()=>{
  const r=ride();
  assert.ok(r.race.result,'finished');assert.ok(r.race.result.time<220,`${r.race.result.time.toFixed(0)} s`);
  assert.ok(r.count('hit')>=2,`${r.count('hit')} hits`);assert.ok(r.count('crash')<=9,`${r.count('crash')} crashes`);
  assert.equal(r.log.find(e=>e.type==='windup').kind,'shove','the sword is the second surprise');
  assert.ok(r.log.find(e=>e.type==='ghost_wakes').s>config.ghost.innocent_m,'it behaves at first');
});

test('far from it, the ghost is exactly the recording',()=>{
  const race=startRace(config,line,rec),away={x:line.at(300).x,y:line.at(300).y,height:0,vx:0,vy:0,grounded:true,down:false,riding:true};
  race.player.s=300;let n=0;
  for(let t=0;t<15;t+=1/60){stepRace(race,away,1/60,config,line,rec);if(race.phase==='racing'){const g=race.ghost;assert.equal(g.mode,'replay');assert.ok(Math.abs(g.s-sampleRun(rec,g.clock).s)<1e-9);n++;}}
  assert.ok(n>500);
});

test('hopping as the sword comes in throws the ghost; leaning into it first puts it down; both cost it time',()=>{
  const hop=ride({drive:(i,race)=>{const a=race.ghost.act,A=config.attacks.spokes;return a?.kind==='spokes'&&a.phase==='windup'&&a.t>A.windup_s-.12?{...i,jump:true}:i;}});
  assert.ok(hop.log.some(e=>e.type==='ghost_down'&&e.why==='blade'),'the blade bit dirt');
  const plain=ride();
  assert.ok(!hop.log.some(e=>e.type==='hit'&&e.kind==='spokes'),'never in the spokes of a rider who hops');
  assert.ok(hop.race.result.time<plain.race.result.time,'answering it is faster than taking it');
});

test('he can win, and he can lose to it',()=>{
  const answer=(i,race,s)=>{const a=race.ghost.act;if(!a||a.phase!=='windup')return i;
    if(a.kind==='spokes')return a.t>config.attacks.spokes.windup_s-.12?{...i,jump:true}:i;return {...i,brake:1,push:0};};
  assert.ok(ride({top_mps:15,drive:answer}).race.result.won,'a quick rider who answers beats it');
  assert.ok(!ride({top_mps:8}).race.result.won,'a slow one does not');
});
