// Paths are the safe way through (the human, 2026-12-19): nobody slips on one standing, walking or running, wherever on
// it he stands, and the tread is always on or over the ground it crosses. Before this, standing still on T5 lost him
// his footing at 20% of its centre line and half of its edge, and its last 800 m lay inside the falls' rock step.
import test from 'node:test';
import assert from 'node:assert/strict';
import {trailWorld,along} from './helpers/trail-world.mjs';
import {stepGround} from '../../../shared/activities/moves.js';
import {createBalance,DOWN} from '../../../shared/activities/balance.js';

const w=trailWorld(),graded=w.worldmap.tracks.filter(t=>t.profile_z_m);
const world={height:w.height,hitTest:null,balance:{config:w.balance,surfaceAt:w.surfaceAt}};

test('every tread rides on the ground across its width, never inside it or up in the air',()=>{
  for(const t of graded){let deep=0,high=0,top=0,n=0;
    for(const p of along(t,2))for(const o of [-.5,0,.5]){const x=p.x+p.n[0]*o*t.width_m,y=p.y+p.n[1]*o*t.width_m,f=w.trail(x,y).z-w.ground.height(x,y);deep=Math.min(deep,f);top=Math.max(top,f);n++;if(f>4)high++;}
    assert.ok(deep>-.25,`${t.id}: the ground stands ${(-deep).toFixed(2)} m over the tread`);
    // T5's old line crosses gullies on 45-60 degree walls, where a 2 m path has to stand on built stone; it is short and never a viaduct.
    assert.ok(high/n<.05&&top<9,`${t.id}: ${(100*high/n).toFixed(1)}% of the tread is over 4 m up, ${top.toFixed(1)} m at most`);}
});

test('standing still anywhere on a path never costs footing',()=>{
  for(const t of graded)for(const o of [-1,-.5,0,.5,1])for(const [n,p] of along(t,40).entries()){if(n%5!==Math.round(o*2+2))continue;  // every 40 m, at a different place across it
    const r=o*(t.grading.bench_m+t.grading.shoulder_m*.8),x=p.x+p.n[0]*r,y=p.y+p.n[1]*r,z=w.height(x,y);if(z===null)continue;
    let s={x,y,z,heading:0,speed:0,grounded:true};
    for(let i=0;i<45;i++){s=stepGround(s,{x:0,y:0},1/30,w.walk,world);assert.ok(s.balance.phase==='steady',`${t.id} at ${p.d} m, ${r.toFixed(1)} m off centre: ${s.balance.phase}`);}
  }
});

test('running the steepest parts both ways keeps footing, and nothing blocks the way',()=>{
  for(const t of graded){const pts=along(t,3);
    const steep=pts.map((p,k)=>[Math.abs((w.height(p.x,p.y)??0)-(w.height(pts[Math.min(k+3,pts.length-1)].x,pts[Math.min(k+3,pts.length-1)].y)??0)),k]).sort((a,b)=>b[0]-a[0]).filter(([,k],i,a)=>a.slice(0,i).every(b=>Math.abs(b[1]-k)>24)).slice(0,4).map(a=>a[1]);
    for(const k of steep)for(const path of [pts.slice(Math.max(0,k-12),k+12),pts.slice(Math.max(0,k-12),k+12).reverse()]){
      let s={x:path[0].x,y:path[0].y,z:w.height(path[0].x,path[0].y),heading:0,speed:0,grounded:true},i=1;
      for(let n=0;n<600&&i<path.length;n++){const d=Math.hypot(path[i].x-s.x,path[i].y-s.y);if(d<.9){i++;continue;}
        s=stepGround(s,{x:(path[i].x-s.x)/d,y:(path[i].y-s.y)/d,run:true},1/30,w.walk,world);
        assert.ok(!DOWN.has(s.balance.phase),`${t.id} near ${path[i].d} m: ${s.balance.phase}`);}
      assert.equal(i,path.length,`${t.id}: stopped near ${path[Math.min(i,path.length-1)].d} m`);
    }}
});

test('someone who comes tumbling onto a path is caught by it',()=>{
  const t=graded.find(t=>t.id==='T5'),p=along(t,50)[60];
  let s={x:p.x,y:p.y,z:w.height(p.x,p.y),heading:0,speed:5,vx:p.t[0]*5,vy:p.t[1]*5,grounded:true,balance:{...createBalance(),phase:'tumble',budget:0,vx:p.t[0]*5,vy:p.t[1]*5}},time=0;
  for(;time<4&&s.balance.phase!=='steady';time+=1/60)s=stepGround(s,{x:0,y:0},1/60,w.walk,world);
  assert.equal(s.balance.phase,'steady');assert.ok(Math.hypot(s.x-p.x,s.y-p.y)<9,`slid ${Math.hypot(s.x-p.x,s.y-p.y).toFixed(1)} m`);
});
