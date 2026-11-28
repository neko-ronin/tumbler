import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stepScenicCourse} from '../../../shared/activities/scenic-course.js';
import {createParaGuide} from '../src3d/para-guide.js';
const course={label:'Weave',landmarks:[{label:'Start',position_m:[0,0,100]},{label:'Shoulder',position_m:[100,0,90]},{label:'Return',position_m:[0,-100,80]}]};
const fixture=()=>{const element={hidden:false,textContent:'',setAttribute(k,v){this[k]=v;}};return {element,guide:createParaGuide(element,{getWorldDirection(v){v.set(1,0,0);}})};};
test('near a shoulder the guide previews the next authored turn without changing flight state',()=>{
 const {element,guide}=fixture(),state={x:20,y:0,z:90,speed:24},before=structuredClone(state);
 guide.update(course,{index:1},state);assert.match(element.textContent,/then ↷ Return/);assert.match(element['aria-label'],/right toward Return/);assert.deepEqual(state,before);
 guide.update(course,{index:1},{...state,x:-500});assert.doesNotMatch(element.textContent,/then/);
});
test('completion replaces stale accessible direction and hidden states stay hidden',()=>{
 const {element,guide}=fixture(),state={x:100,y:0,z:90};guide.update(course,{index:1},state);guide.update(course,{index:3},state);assert.equal(element['aria-label'],'Weave: Valley reached');
 for(const [s,on]of [[{...state,grounded:true},true],[{...state,collapsed:true},true],[state,false]]){guide.update(course,{index:1},s,on);assert.equal(element.hidden,true);}
});
test('arrival points toward the authored meadow and leaves truthful terminal feedback visible',()=>{
 const {element,guide}=fixture(),c={...course,arrival:{entry_xy_m:[200,0],landing_xy_m:[200,-500],label:'Meadow landing'}},s={mode:'parakite',x:200,y:-400,z:20};
 guide.update(c,{index:3,phase:'approach'},s);assert.match(element.textContent,/Meadow landing/);assert.equal(element.hidden,false);
 guide.update(c,{index:3,phase:'landed'},{...s,grounded:true,landingQuality:'hard'});assert.equal(element.hidden,false);assert.match(element.textContent,/hard touchdown/);
 guide.update(c,{index:3,phase:'retry'},{...s,collapsed:true});assert.equal(element.hidden,false);assert.match(element.textContent,/Run ended/);
 guide.update(c,{index:3,phase:'landed'},{...s,grounded:true},false);assert.equal(element.hidden,true);
});
const arrivalCourse={...course,arrival:{entry_xy_m:[0,500],landing_xy_m:[0,0],landing_radius_m:100,label:'Meadow landing'}};
test('landing guidance distinguishes a low final from overflight, lateral miss and overshoot',()=>{
 const {element,guide}=fixture(),progress={index:3,phase:'approach'};
 const show=(state,agl)=>{guide.update(arrivalCourse,progress,{mode:'parakite',speed:20,vx:0,vy:-20,...state},true,{agl});return element.textContent;};
 assert.match(show({x:0,y:80,z:10},10),/Landing area.*low, aligned approach/i);
 assert.match(show({x:0,y:80,z:250},250),/High overflight/i);
 assert.doesNotMatch(element.textContent,/hold your line/i);
 assert.match(show({x:200,y:80,z:10},10),/Outside landing area/i);
 assert.match(show({x:0,y:-120,z:10},10),/Past landing area.*continue ahead/i);
 assert.doesNotMatch(element.textContent,/[↶↷]/);
 assert.match(show({x:0,y:80,z:10,vx:0,vy:20},10),/Moving away/i);
 assert.doesNotMatch(element.textContent,/hold your line/i);
 assert.match(show({x:0,y:350,z:10},10),/Final approach/i);
 assert.doesNotMatch(show({x:0,y:80,z:10,vario:3},10),/hold your line|Final approach|low, aligned/i);
});
test('unknown terrain clearance never claims a final approach or hold line',()=>{
 const {element,guide}=fixture();guide.update(arrivalCourse,{index:3,phase:'approach'},{mode:'parakite',x:0,y:80,z:200,vx:0,vy:-20});
 assert.doesNotMatch(element.textContent,/hold your line|Final approach/i);
});

test('a missed entry cannot ask a low overshoot to turn back to the entry point',()=>{
 const {element,guide}=fixture();guide.update(arrivalCourse,{index:3,phase:'exit'},{mode:'parakite',x:0,y:-150,z:10,vx:0,vy:-20},true,{agl:10});
 assert.match(element.textContent,/Past landing area.*continue ahead/i);assert.doesNotMatch(element.textContent,/[↶↷]/);
});

test('The Long Way Home keeps real arrival, guide-off and fresh retry contracts',()=>{
 const c=JSON.parse(readFileSync(new URL('../../../shared/activities/speedflying.json',import.meta.url))).courses.find(c=>c.id==='long-way-home');
 const a=c.arrival,{element,guide}=fixture(),s={mode:'parakite',x:a.entry_xy_m[0],y:a.entry_xy_m[1],z:80,speed:20,vx:-12,vy:-15};
 const before=structuredClone(s),end={index:c.landmarks.length};
 const approach=stepScenicCourse(c,end,s,[0,0]);assert.equal(approach.phase,'approach');
 guide.update(c,approach,s,false,{agl:80});assert.equal(element.hidden,true);assert.deepEqual(s,before);
 const touchdown={...s,x:a.landing_xy_m[0],y:a.landing_xy_m[1],z:2,grounded:true,landingQuality:'hard'};
 const landed=stepScenicCourse(c,approach,touchdown,[0,0]);assert.equal(landed.phase,'landed');
 guide.update(c,landed,touchdown,true,{agl:2});assert.match(element.textContent,/hard touchdown/);
 const failed=stepScenicCourse(c,approach,{...touchdown,collapsed:true},[0,0]);assert.equal(failed.phase,'retry');
 guide.update(c,failed,{...touchdown,collapsed:true});assert.match(element.textContent,/Run ended/);
 assert.equal(stepScenicCourse(c,null,{...s,grounded:false},[0,0]).phase,'route','new run discards the terminal latch');
});
