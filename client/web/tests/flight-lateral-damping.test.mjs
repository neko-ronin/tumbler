import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {launchFlight,stepFlight} from '../../../shared/activities/flight.js';

const source=JSON.parse(readFileSync(new URL('../../../shared/activities/flight.json',import.meta.url)));
// Release settling within 4 s is the coupled control law's; the rotational gliders fly raw
// (decided 2026-11-28) and ease over longer, pinned in flight-rotational-wings.
const pinCoupled=c=>({...c,modes:Object.fromEntries(Object.entries(c.modes).map(([k,m])=>[k,k==='parakite'?m:{...m,solver:'coupled'}]))});
const still={...source,ceiling_m:1e6,world_limit_m:1e6,thermals:[],wind:{speed_mps:0,gust_mps:0},
  weather:{soaring:{wind_scale:0,gust_scale:0,thermal_scale:0,turbulence_mps:0}}};

// Product target for a small disturbance, not a measured certification limit.
// No steering or camera: isolate the physical lateral suspension mode.
for(const mode of Object.keys(source.modes))test(`${mode}: a small sideways canopy disturbance settles promptly`,()=>{
  let s=launchFlight(still,mode,{xy_m:[0,0],heading_deg:0,clearance_m:2500},()=>0);
  const late=[];
  for(let tick=0;tick<10*120;tick++){
    // Push the wing the solver actually integrates: the rotational state, or the coupled particles.
    if(tick===4*120){if(s.rotation)s.rotation={...s.rotation,wing:{...s.rotation.wing,velocity:s.rotation.wing.velocity.map((v,i)=>i===1?v+1:v)}};else s.coupled.wingVelocity[1]+=1;}
    s=stepFlight(s,{},1/120,tick/120,still,270,()=>0);
    if(tick>=8*120){
      const c=s.coupled,r=c.wingPosition.map((v,i)=>v-c.pilotPosition[i]);
      late.push(Math.atan2(-Math.sin(s.heading)*r[0]+Math.cos(s.heading)*r[1],r[2]));
    }
  }
  const swing=(Math.max(...late)-Math.min(...late))*180/Math.PI;
  assert.ok(swing<.3,`sideways motion four seconds after disturbance: ${swing.toFixed(3)} degrees peak-to-peak`);
});

const released=pinCoupled(still);
for(const mode of Object.keys(source.modes))test(`${mode}: steering release settles without suppressing the turn`,()=>{
  for(const direction of [-1,1]){
    let s=launchFlight(released,mode,{xy_m:[0,0],heading_deg:0,clearance_m:2500},()=>0);
    const late=[];let headingAtRelease;
    const end=mode==='parakite'?22:14,lateAt=end-4;
    for(let tick=0;tick<end*120;tick++){
      s=stepFlight(s,{turn:tick>=360&&tick<960?direction*.8:0},1/120,tick/120,released,270,()=>0);
      if(tick===959)headingAtRelease=s.heading;
      if(tick>=lateAt*120){
        const c=s.coupled,r=c.wingPosition.map((v,i)=>v-c.pilotPosition[i]);
        late.push(Math.atan2(-Math.sin(s.heading)*r[0]+Math.cos(s.heading)*r[1],r[2]));
      }
    }
    assert.ok(direction*headingAtRelease<-.2,'the requested bank still turns the actual trajectory');
    const swing=(Math.max(...late)-Math.min(...late))*180/Math.PI;
    if(mode==='parakite')assert.ok(s.pressure>.99&&Math.abs(s.bank)<.01&&Math.abs(s.vario)<5,'the raw arc returns to a supported glide');
    assert.ok(swing<1.5,`post-turn lateral motion: ${swing.toFixed(3)} degrees peak-to-peak`);
  }
});
