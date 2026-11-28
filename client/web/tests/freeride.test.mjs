import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {createTraction,grindEdges,createGrindIndex,startFreeride,stepFreeride,wingAccel,startTumble} from '../../../shared/activities/freeride.js';
const read=p=>JSON.parse(readFileSync(new URL(`../../../${p}`,import.meta.url)));
const config=read('shared/activities/freeride.json'),balance=read('shared/activities/balance.json');
const g=config.gravity_mps2,dt=1/120;
const flat=()=>0,slope=grade=>(x)=>-grade*x;
const surface=(key)=>createTraction(config,()=>key);
// A surface with no pockets, for clean numbers.
const plain=(name,balanceSurface='grass')=>()=>({terrain:'x',name,label:name,...config.surfaces[name],pocket:0,balance:balanceSurface});
const world=(o={})=>({height:flat,traction:plain('trail'),balance,grind:null,...o});
function run(s,input,seconds,w,visit=null){for(let i=0;i<seconds*120;i++){s=stepFreeride(s,typeof input==='function'?input(s,i):input,dt,config,w);visit?.(s);}return s;}
const speed=s=>Math.hypot(s.vx,s.vy);

test('pockets are a pure function of place: the same mud in the same spot, about their share of the ground',()=>{
  const a=surface('waterside'),b=surface('waterside');let mud=0,n=0;
  for(let x=0;x<400;x+=2)for(let y=0;y<400;y+=2){const t=a(x,y);assert.deepEqual(t,b(x,y));n++;if(t.name==='mud')mud++;}
  assert.ok(mud/n>.15&&mud/n<.6,`mud covers ${(mud/n*100).toFixed(0)}%`);
  assert.ok(config.surfaces.mud.mu<config.surfaces.soft_soil.mu&&config.surfaces.ice.mu<config.surfaces.packed_snow.mu);
  // Granite carries loose grus pockets, snow carries ice and powder.
  const names=k=>{const t=surface(k),s=new Set();for(let x=0;x<300;x+=3)for(let y=0;y<300;y+=3)s.add(t(x,y).name);return s;};
  assert.deepEqual([...names('stone')].sort(),['granite','grus']);assert.deepEqual([...names('snow')].sort(),['ice','packed_snow','powder']);
});

test('pedalling reaches the cadence limit, braking stops and a stand back-pedals',()=>{
  let s=run(startFreeride(config,{x:0,y:0,z:0}),{push:1},20,world());
  assert.ok(speed(s)>config.unicycle.pedal_limit_mps*.9&&speed(s)<config.unicycle.pedal_limit_mps+.3,`${speed(s)}`);
  s=run(s,{brake:1},3,world());assert.ok(Math.abs(s.vx)<config.unicycle.reverse_mps+.1&&s.vx<=0,`brakes then rolls back: ${s.vx}`);
});

test('the traction circle: a hard turn on ice slides, digging in holds it',()=>{
  const ice=world({traction:plain('ice','snow')});
  const turn=dig=>{let s={...startFreeride(config,{x:0,y:0,z:0}),vx:8};let slip=0;s=run(s,{steer:1,dig},1.2,ice,v=>{slip=Math.max(slip,v.slip);});return {s,slip};};
  const loose=turn(0),dug=turn(1);
  assert.ok(loose.slip>.3,`slides on ice (${loose.slip})`);assert.ok(dug.slip<loose.slip,`digging grips (${dug.slip} < ${loose.slip})`);
  assert.ok(dug.s.poise>loose.s.poise||loose.s.tumble,'sliding spends poise');
  // Dig costs speed in soft ground.
  const mud=world({traction:plain('mud')}),coast=dig=>speed(run({...startFreeride(config,{x:0,y:0,z:0}),vx:6},{dig},1,mud));
  assert.ok(coast(1)<coast(0)-.3);
});

test('grind edges: a box gives its four top edges, never its bottom ones',()=>{
  const box=[],v=(x,y,z)=>[x,y,z],quad=(a,b,c,d)=>box.push(...a,...b,...c,...a,...c,...d);
  const p=[v(0,0,0),v(2,0,0),v(2,1,0),v(0,1,0),v(0,0,1),v(2,0,1),v(2,1,1),v(0,1,1)];
  quad(p[0],p[1],p[2],p[3]);quad(p[4],p[5],p[6],p[7]);quad(p[0],p[1],p[5],p[4]);quad(p[1],p[2],p[6],p[5]);quad(p[2],p[3],p[7],p[6]);quad(p[3],p[0],p[4],p[7]);
  const e=grindEdges(box,config);assert.equal(e.length/6,4);
  for(let i=0;i<e.length;i+=6)assert.ok(e[i+1]===1&&e[i+4]===1,'top edges (local y = 1)');
});

test('the hub catches a rail from above, rides it downhill and flies off its end',()=>{
  const rail={kind:'rail',id:'r',points:[[0,0,3],[10,0,2]]};
  const w=world({grind:createGrindIndex([rail],config)});
  let s={...startFreeride(config,{x:1,y:.1,z:3.4,grounded:false}),vx:2,vz:-1};
  const events=[];s=run(s,{},5,w,v=>v.event&&events.push(v.event));
  assert.ok(events.includes('grind_start'),events.join());assert.ok(events.includes('grind_end'),events.join());
  assert.ok(!events.includes('grind_lost'),'no input stays on: the lean is forgiving');
});

test('a held steer leans him off the rail, which costs poise but not the run',()=>{
  const w=world({grind:createGrindIndex([{kind:'wire',id:'w',points:[[0,0,3],[60,0,3]]}],config)});
  let s={...startFreeride(config,{x:1,y:0,z:3.2,grounded:false}),vx:5,vz:-1};const events=[];
  s=run(s,(v,i)=>({steer:i>30?1:0}),3,w,v=>v.event&&events.push(v.event));
  assert.ok(events.includes('grind_lost'),events.join());assert.ok(!events.includes('tumble'));assert.ok(s.poise<1);
});

test('the speed wing glides at trim on its glide ratio and lifts a fast rider off the ground',()=>{
  // In a steady glide lift carries the weight's share across the path: V = trim sqrt(cos gamma).
  const w=config.wing,gamma=Math.atan(1/w.glide),V=w.trim_mps*Math.sqrt(Math.cos(gamma));
  const s={...startFreeride(config,{x:0,y:0,z:0,wing:true}),vx:V*Math.cos(gamma),vz:-V*Math.sin(gamma)};
  const a=wingAccel(s,{},config);
  assert.ok(Math.abs(a[2]-g)<1e-6&&Math.abs(a[0])<1e-6,`${a.map(x=>x.toFixed(3))}`);
  let r={...startFreeride(config,{x:0,y:0,z:0,wing:true}),vx:w.trim_mps};r=run(r,{},.2,world());assert.equal(r.grounded,false,'flies');
  let slow={...startFreeride(config,{x:0,y:0,z:0,wing:true}),vx:8};slow=run(slow,{},.2,world());assert.equal(slow.grounded,true,'too slow to fly');
});

test('on foot under the wing he lands back into walking, or tumbles from a hard one',()=>{
  let s={...startFreeride(config,{x:0,y:0,z:6,mount:'foot',wing:true,grounded:false}),vx:12};
  s=run(s,{brake:.6},4,world());assert.equal(s.onFoot,true);
  let hard={...startFreeride(config,{x:0,y:0,z:30,mount:'foot',grounded:false})};let ev=null;hard=run(hard,{},4,world(),v=>{ev??=v.event;});
  assert.equal(ev,'tumble_foot');
});

test('a hard landing tumbles; rolling with it, digging in and a timed jump pop him back up',()=>{
  const w=world({height:slope(.4),traction:plain('meadow')});
  const crash=()=>{let s={...startFreeride(config,{x:0,y:0,z:20,grounded:false}),vx:6};s=run(s,{},2.5,w);assert.ok(s.tumble,'tumbling');return s;};
  // Jumping straight away is too soon: it spends the recovery.
  let s=crash();s=stepFreeride(s,{jump:true},dt,config,w);assert.equal(s.event,'pop_miss');
  // Stick along the motion and dig, then jump.
  s=crash();
  for(let i=0;i<120&&s.tumble;i++){const v=Math.hypot(s.vx,s.vy)||1;s=stepFreeride(s,{stick:[s.vx/v,s.vy/v],dig:1},dt,config,w);}
  assert.ok(s.tumble.recover>=config.tumble.pop_ready,`${s.tumble.recover}`);
  s=stepFreeride(s,{jump:true},dt,config,w);assert.equal(s.event,'pop');assert.equal(s.tumble,null);assert.equal(s.mount,'unicycle');
  // Left alone he stands up and remounts.
  let rest=crash(),ev=[];rest=run(rest,{},12,world({traction:plain('meadow')}),v=>v.event&&ev.push(v.event));
  assert.ok(ev.includes('stood'),ev.join());assert.equal(rest.mount,'unicycle');assert.equal(rest.tumble,null);
});

test('steps never mutate their input and the version is checked',()=>{
  const s=startFreeride(config,{x:0,y:0,z:0}),copy=structuredClone(s);stepFreeride(s,{push:1,steer:1},dt,config,world());assert.deepEqual(s,copy);
  const t=startTumble({...startFreeride(config,{x:0,y:0,z:0}),vx:5},config,'test'),c=structuredClone(t);stepFreeride(t,{stick:[1,0]},dt,config,world());assert.deepEqual(t,c);
  assert.throws(()=>startFreeride({...config,version:2},{x:0,y:0,z:0}),/Unsupported/);
});

test('in the game: B and P switch between every combination of feet, unicycle and wing, and his paws ride the pedals',async()=>{
  const T=await import('../vendor/three.module.min.js');
  const {parseGLB}=await import('../src3d/glb.js');const {createCharacter}=await import('../src3d/character.js');
  const {createNavigation}=await import('../src3d/navigation.js');const {createFreerideRig}=await import('../src3d/freeride-rig.js');
  const player=read('shared/characters/player.json'),flight=read('shared/activities/flight.json'),ride=read('shared/activities/ride.json'),worldmap=read('shared/world/worldmap.json');
  const glb=p=>parseGLB(readFileSync(new URL(`../../../shared/geometry/${p}`,import.meta.url)));
  const previous=new Map(['window','document','navigator'].map(n=>[n,Object.getOwnPropertyDescriptor(globalThis,n)]));
  for(const [k,v] of Object.entries({window:new EventTarget(),document:new EventTarget(),navigator:{getGamepads:()=>[]}}))Object.defineProperty(globalThis,k,{value:v,configurable:true});
  const canvas=new EventTarget();canvas.tagName='CANVAS';canvas.focus=()=>{};canvas.setPointerCapture=()=>{};
  const cat=createCharacter(glb(player.asset),player),freeRig=createFreerideRig(glb(config.unicycle.asset),glb(config.wing.asset),config,player.flight_attachment.position_m);
  const nav=createNavigation(new T.PerspectiveCamera(),canvas,{target:new T.Vector3(),setTarget(){},update(){}},{height:()=>0},flight,worldmap,new T.Group(),()=>null,
    {config:ride,rig:new T.Group(),meshes:{ski:new T.Group()},height:()=>0,snowAt:()=>0,surfaceAt:()=>'ground'},cat,player,
    {balance:{config:balance,surfaceAt:()=>'grass'},freeride:{config,rig:freeRig,world:world({traction:plain('trail')})}});
  const key=(code,down=true)=>{const e=new Event(down?'keydown':'keyup');Object.defineProperties(e,{code:{value:code},target:{value:canvas}});window.dispatchEvent(e);};
  const tap=code=>{key(code);key(code,false);};
  try{
    nav.select('walk');nav.update(1/60);
    tap('KeyB');nav.update(1/60);assert.equal(nav.mode,'unicycle');assert.equal(nav.state.mount,'unicycle');assert.equal(freeRig.body.visible,true);
    // Pedalling: the cat sits the saddle and each ankle is within a few cm of its pedal.
    key('KeyW');for(let i=0;i<90;i++)nav.update(1/60);key('KeyW',false);
    assert.ok(Math.hypot(nav.state.vx,nav.state.vy)>2);
    const pedals=freeRig.update(0,{...nav.state,scale:1,unicycle:true,wing:false});cat.object.updateMatrixWorld(true);
    for(const side of ['L','R']){const heel=cat.model.getObjectByName('heel.'+side).getWorldPosition(new T.Vector3());assert.ok(heel.distanceTo(pedals.pedals[side])<.06,`${side} ankle ${heel.distanceTo(pedals.pedals[side]).toFixed(3)} m from its pedal`);}
    tap('KeyP');nav.update(1/60);assert.equal(nav.state.wing,true);assert.equal(freeRig.wing.visible,true);
    tap('KeyB');nav.update(1/60);assert.equal(nav.mode,'walk');assert.equal(nav.walkWing,true,'the wing stays out on foot');
    tap('KeyP');nav.update(1/60);assert.equal(nav.walkWing,false);assert.equal(freeRig.wing.visible,false);
    // On foot, airborne, B brings the unicycle under him; in the air B steps off again.
    tap('KeyB');nav.update(1/60);assert.equal(nav.mode,'unicycle');
    nav.state.grounded=false;nav.state.z=5;tap('KeyB');nav.update(1/60);assert.equal(nav.state.mount,'foot');
    for(let i=0;i<120&&nav.mode==='unicycle';i++)nav.update(1/60);assert.equal(nav.mode,'walk','lands back on his feet');
    nav.select('unicycle','granite-trail');assert.equal(nav.mode,'unicycle');assert.equal(cat.object.visible,true);
  }finally{nav.dispose();cat.dispose();for(const [n,d] of previous)d?Object.defineProperty(globalThis,n,d):delete globalThis[n];}
});
