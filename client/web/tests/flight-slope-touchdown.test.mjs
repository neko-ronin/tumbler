import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {launchFlight,stepFlight,startFlightChallenge} from '../../../shared/activities/flight.js';
const config=JSON.parse(readFileSync(new URL('../../../shared/activities/flight.json',import.meta.url)));
const rules={...config,thermals:[],wind:{speed_mps:0,gust_mps:0},weather:{soaring:{wind_scale:0,gust_scale:0,thermal_scale:0,turbulence_mps:0}}};
// Set a valid current solver state in free air, then translate its complete rig
// to a plane crossing. The same post-force velocity is measured without contact.
function trial(mode,gx,gy,vertical,collapsed=false){
 const floor=(x,y)=>gx*x+gy*y,dt=1/120;
 let state={...launchFlight(rules,mode,{xy_m:[0,0],heading_deg:0,clearance_m:100},()=>0),vertical,vario:vertical,speed:8,throttle:0,engine:0};
 if(collapsed)state={...state,collapsed:true,vx:8,vy:0};
 else {
  state=stepFlight(state,{},dt,0,rules,270,()=>-1000);
  if(state.rotation)for(const key of ['pilot','wing'])state.rotation[key].velocity=[8,0,vertical];
  else for(const key of ['pilotVelocity','wingVelocity'])state.coupled[key]=[8,0,vertical];
 }
 const free=stepFlight(state,{},dt,dt,rules,270,()=>-1000);
 const velocity=free.coupled?.pilotVelocity??[free.vx,free.vy,free.vz];
 const shift=config.landing_clearance_m+floor(free.x,free.y)-free.z-.0001;
 state.z+=shift;
 if(state.rotation)for(const key of ['pilot','wing'])state.rotation[key].position[2]+=shift;
 else if(state.coupled)for(const key of ['pilotPosition','wingPosition'])state.coupled[key][2]+=shift;
 state=startFlightChallenge(state,'smooth-landing',rules);
 const landed=stepFlight(state,{},dt,dt,rules,270,floor);
 return {landed,velocity,expected:Math.max(0,(gx*velocity[0]+gy*velocity[1]-velocity[2])/Math.hypot(gx,gy,1))};
}
// Contour at 31°: from about 35° across the slope the rotational paraglider's uphill tip
// strikes the hill and collapses, a real tip strike, not a classification case.
for(const mode of Object.keys(config.modes))for(const collapsed of [false,true]){
 for(const [name,gx,gy,vertical] of [['flat',0,0,-1],['uphill',.8,0,-1],['downhill',-.6,0,-5],['contour',0,.6,-1],['hard',0,0,-7]]){
  test(`${mode} ${collapsed?'collapsed':'inflated'} ${name}: classify actual terrain-normal approach`,()=>{
   const {landed:s,expected}=trial(mode,gx,gy,vertical,collapsed);
   assert.ok(s.grounded,'the current solver crosses the terrain');
   assert.equal(!!s.collapsed,collapsed,'staging must preserve the intended inflated/collapsed path');
   assert.ok(Math.abs(s.landingNormalSpeed-expected)<.03,`${s.landingNormalSpeed} versus ${expected}`);
   const quality=expected<=config.landing.smooth_mps?'smooth':expected>=config.landing.hard_mps?'hard':'firm';
   assert.equal(s.landingQuality,quality);
   assert.equal(s.challenge.status,!s.collapsed&&expected<=rules.challenges['smooth-landing'].max_descent_mps&&s.landingGroundSpeed<=rules.challenges['smooth-landing'].max_ground_mps?'complete':'retry');
   if(name==='downhill')assert.ok(s.landingSpeed>4,'world descent remains available without defining slope impact');
  });
 }
}
