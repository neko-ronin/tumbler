/** Where a frame goes, per system: what each one draws, what its removal would save, what it computes and what it throws away.
 * Inspection only: nothing here ships, and the game is patched in the page, never on disk.
 *
 *   NODE_PATH=<node_modules with playwright> node client/web/tools/profile-frame.cjs <label>
 *
 * TUMBLER_REVIEW_URL  server (default http://127.0.0.1:8046)      PROFILE_OUT     folder (default output/perf-profile)
 * PROFILE_SCENES      comma list of scenes below                  PROFILE_DPR     device scale (default 1)
 * PROFILE_LIGHT       a light preset, e.g. golden (default: the hour the game opens in, morning fog)
 * PROFILE_STALL_S     also watch for freezes this many seconds, as shipped and then with npc:simple
 * PROFILE_MAX_LOAD    stop if the one-minute load passes this (default 6)
 * PROFILE_SWITCHES    comma list, 'none' to skip the switching    PROFILE_REPS / PROFILE_WINDOW_MS  (default 5 / 800)
 *
 * Per scene: `draws` (one frame: calls and triangles by pass and system), `cpu` (sampled profile: each child of drawFrame,
 * and the hottest functions), `garbage` (bytes allocated by function, collected objects included) and `switches`.
 * A switch leaves one system's draws (`draw:`) or its update (`update:`) out, alternating with the whole game in one page.
 * The milliseconds it gives back are the CEILING for any cheaper stand-in, not what one would save.
 * Two kinds are working stand-ins, tried out in the page: `cull:` packs a system's instances down to those in view (the
 * same picture), and `npc:simple` flies the cats on the plain polar instead of the player's 480 Hz rig.
 * `beyond:400` leaves out every draw wholly farther than 400 m: the ceiling for a distant panorama (`left`: [calls, k triangles]).
 * `lod:0` leaves out the forest's trees drawn at that level (`left`: [calls, k triangles, trees]).
 * `waste` samples each world draw's triangles: the share wholly out of view, and the share smaller than a pixel.
 * Logs: logs/profile-frame/<date>.jsonl.
 */
const {chromium}=require('playwright'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const label=process.argv[2]||'profile',out=path.resolve(process.env.PROFILE_OUT||'output/perf-profile');fs.mkdirSync(out,{recursive:true});
const url=process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8046',dpr=+(process.env.PROFILE_DPR||1);
const reps=+(process.env.PROFILE_REPS||5),windowMs=+(process.env.PROFILE_WINDOW_MS||800);
const maxLoad=+(process.env.PROFILE_MAX_LOAD||6);  // another program's work lands in these numbers
const session=`${label}-${process.pid}`,logDir=path.resolve('logs/profile-frame');fs.mkdirSync(logDir,{recursive:true});
const log=(event,extra={},level='info')=>{const ts=new Date().toISOString();
  fs.appendFileSync(`${logDir}/${ts.slice(0,10)}.jsonl`,JSON.stringify({ts,level,component:'profile-frame',event,session_id:session,pid:process.pid,...extra})+'\n');
  console.log(ts.slice(11,19),event,JSON.stringify(extra).slice(0,400));};
// On foot at a named place as the player arrives there, or a free camera held at [east, north, metres above ground].
const SCENES={
  village:{place:'tree-village'},meadow:{place:'landing-meadow'},lake:{place:'lake-shore'},homestead:{place:'homestead'},
  run:{place:'landing-meadow',keys:['KeyW']},                       // moving: no switches, the view changes under them
  flight:{place:'landing-meadow',paramotor:true},                   // moving
  valley500:{eye:[0,-1500,500],look:[0,2000,0]},
  high1100:{eye:[0,-1500,1100],look:[0,4000,700]},
  winter:{place:'lake-shore',winter:true},
};
const scenes=(process.env.PROFILE_SCENES||Object.keys(SCENES).join(',')).split(',');
for(const s of scenes)if(!SCENES[s]){console.error(`unknown scene ${s}; known: ${Object.keys(SCENES)}`);process.exit(2);}

/** Runs in the page: names every system, and lets the draws and updates of one be left out. */
function install(){
  const t=tumbler,R=t.renderer,roots=new Map(),names=new WeakMap();
  const name=(o,n)=>{if(o?.isObject3D&&!roots.has(o))roots.set(o,n);};
  for(const k of Object.keys(t)){if(k==='scene'||k==='camera')continue;const v=t[k];if(!v||typeof v!=='object')continue;for(const f of ['group','mesh','object','marker'])try{name(v[f],k);}catch{}}
  const nameOf=o=>{let n=names.get(o);if(n)return n;
    for(let p=o;p;p=p.parent)if(roots.has(p)){n=roots.get(p);break;}else if(p.parent===t.scene||!p.parent){n=p.name||o.name||(o.material?.name)||p.type;break;}
    n=String(n).replace(/_[\d.-]+$/,'');names.set(o,n);return n;};
  const passOf=(scene,object)=>{const target=R.getRenderTarget();
    if(!scene?.isScene||object?.customDepthMaterial&&!scene)return 'shadow';
    if(target===t.cloudPass.opaque)return 'world';
    if(scene===t.cloudPass.volumes)return 'clouds';
    return target?`other ${target.width}x${target.height}`:'screen';};
  const draw=R.renderBufferDirect.bind(R);let census=null;const P=window.__profile={skip:null,worldMeshes:new Set()};
  R.renderBufferDirect=(camera,scene,geometry,material,object,group)=>{
    const pass=passOf(scene,object),who=nameOf(object);
    if(P.skip&&P.skip(who,pass,object))return;
    if(census&&pass==='world')P.worldMeshes.add(object);
    if(!census)return draw(camera,scene,geometry,material,object,group);
    const i=R.info.render,c=i.calls,n=i.triangles;draw(camera,scene,geometry,material,object,group);
    const row=census[`${pass}|${who}`]??={calls:0,triangles:0};row.calls+=i.calls-c;row.triangles+=i.triangles-n;
  };
  const frames=k=>new Promise(done=>{const f=t.metrics.frame;const tick=()=>t.metrics.frame-f>=k?done():requestAnimationFrame(tick);requestAnimationFrame(tick);});
  P.takeCensus=async()=>{await frames(1);P.worldMeshes.clear();census={};const f=t.metrics.frame;await frames(4);const n=t.metrics.frame-f,c=census;census=null;
    return Object.entries(c).map(([k,v])=>({pass:k.split('|')[0],system:k.split('|')[1],calls:Math.round(v.calls/n),triangles:Math.round(v.triangles/n)})).sort((a,b)=>b.triangles-a.triangles);};
  P.heapGrowth=async ms=>{let last=performance.memory.usedJSHeapSize,up=0;const s=performance.now();while(performance.now()-s<ms){await new Promise(requestAnimationFrame);const u=performance.memory.usedJSHeapSize;if(u>last)up+=u-last;last=u;}return +(up/(performance.now()-s)/1e3).toFixed(1);};
  // Frames longer than 150 ms, and the heap's floor: what the small collections leave behind until a big one stops the game.
  P.stalls=async ms=>{const t0=performance.now(),long=[],floor=[];let last=t0,low=Infinity,mark=t0,prev=performance.memory.usedJSHeapSize;
    while(performance.now()-t0<ms){await new Promise(requestAnimationFrame);const now=performance.now(),u=performance.memory.usedJSHeapSize;
      if(now-last>150)long.push({at_s:+((now-t0)/1000).toFixed(1),ms:Math.round(now-last),freed_mb:Math.round((prev-u)/1e6)});
      low=Math.min(low,u);if(now-mark>10000){floor.push(Math.round(low/1e6));low=Infinity;mark=now;}last=now;prev=u;}
    return {long,floor_mb_every_10s:floor};};
  P.pace=async ms=>{const f=t.metrics.frame,s=performance.now();__script.ms=0;await new Promise(r=>setTimeout(r,ms));const n=t.metrics.frame-f;
    return {frame:(performance.now()-s)/n,script:__script.ms/n,n};};
  const clip=new t.camera.projectionMatrix.constructor(),m=clip.clone(),inst=clip.clone();
  const corner=(e,x,y,z)=>[e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14],e[3]*x+e[7]*y+e[11]*z+e[15]];
  const outside=v=>[c=>c[0]>c[3],c=>c[0]<-c[3],c=>c[1]>c[3],c=>c[1]<-c[3],c=>c[2]<-c[3],c=>c[2]>c[3]].some(f=>v.every(f));
  // ponytail: rest positions only (no wind, no skinning), 400 random triangles a mesh; occlusion is not counted.
  P.waste=()=>{const by={},w=R.domElement.width/2,h=R.domElement.height/2;clip.multiplyMatrices(t.camera.projectionMatrix,t.camera.matrixWorldInverse);
    P.worldMeshes.forEach(o=>{const g=o.geometry,a=g.attributes.position,ix=g.index,n=Math.min(g.drawRange.count,ix?ix.count:a.count)/3|0,k=o.isInstancedMesh?o.count:1;if(!n||!k||o.isSkinnedMesh)return;
      let out=0,small=0;const S=400;for(let s=0;s<S;s++){m.multiplyMatrices(clip,o.matrixWorld);if(o.isInstancedMesh){o.getMatrixAt(Math.random()*k|0,inst);m.multiply(inst);}
        const f=(Math.random()*n|0)*3,v=[0,1,2].map(j=>{const i=ix?ix.getX(f+j):f+j;return corner(m.elements,a.getX(i),a.getY(i),a.getZ(i));});
        if(outside(v)){out++;continue;}if(v.some(c=>c[3]<=0))continue;
        const [p,q,u]=v.map(c=>[c[0]/c[3]*w,c[1]/c[3]*h]);if(Math.abs((q[0]-p[0])*(u[1]-p[1])-(u[0]-p[0])*(q[1]-p[1]))/2<1)small++;}
      const row=by[nameOf(o)]??={triangles:0,unseen:0,subpixel:0};row.triangles+=n*k;row.unseen+=n*k*out/S;row.subpixel+=n*k*small/S;});
    return Object.entries(by).sort((a,b)=>b[1].triangles-a[1].triangles).map(([system,r])=>({system,triangles:r.triangles,unseen:+(r.unseen/r.triangles).toFixed(2),subpixel:+(r.subpixel/r.triangles).toFixed(2)}));};
  const packed=new Map(),sphere=new (t.scene.children.find(o=>o.geometry?.boundingSphere)?.geometry.boundingSphere.constructor)();
  function cull(what,on){
    if(!on){for(const [o,{count,arrays}] of packed){for(const [a,copy] of arrays){a.array.set(copy);a.clearUpdateRanges();a.needsUpdate=true;}o.count=count;}packed.clear();return;}
    clip.multiplyMatrices(t.camera.projectionMatrix,t.camera.matrixWorldInverse);const e=clip.elements;
    const planes=[[1,0],[-1,0],[1,1],[-1,1],[1,2],[-1,2]].map(([s,r])=>{const p=[0,1,2,3].map(c=>e[c*4+3]+s*e[c*4+r]),l=Math.hypot(p[0],p[1],p[2]);return p.map(v=>v/l);});
    for(const o of P.worldMeshes){if(!o.isInstancedMesh||nameOf(o)!==what||packed.has(o))continue;
      if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
      const attrs=[o.instanceMatrix,o.instanceColor,...Object.values(o.geometry.attributes).filter(a=>a.isInstancedBufferAttribute)].filter(Boolean);
      packed.set(o,{count:o.count,arrays:attrs.map(a=>[a,a.array.slice()])});let n=0;
      for(let i=0;i<o.count;i++){o.getMatrixAt(i,inst);sphere.copy(o.geometry.boundingSphere).applyMatrix4(inst).applyMatrix4(o.matrixWorld);const c=sphere.center,r=sphere.radius+1.5;  // room for the wind
        if(planes.some(p=>p[0]*c.x+p[1]*c.y+p[2]*c.z+p[3]<-r))continue;
        for(const a of attrs)a.array.copyWithin(n*a.itemSize,i*a.itemSize,(i+1)*a.itemSize);n++;}
      o.count=n;for(const a of attrs){a.clearUpdateRanges();a.needsUpdate=true;}}
    if(!packed.size)throw new Error('no instances drawn by '+what);}
  const updates={};
  P.set=(sw,on)=>{const [kind,what]=sw.split(':');
    if(kind==='draw')P.skip=on?(who,pass)=>what==='clouds'?pass==='clouds':what==='shadow'?pass==='shadow':who===what&&pass!=='shadow':null;
    else if(kind==='update'){const o=t[what];if(!o)throw new Error('no system '+what);if(on){updates[what]=o.update;o.update=()=>{};}else o.update=updates[what];}
    else if(kind==='lod'){const mine=new RegExp(`lod${what}(?!\\d)`),left=P.left={};
      P.skip=on?(who,pass,o)=>{if(pass!=='world'||who!=='forest'||!mine.test(o.name))return false;const g=o.geometry,k=o.isInstancedMesh?o.count:1,row=left.trees??={calls:0,triangles:0,instances:0};
        row.calls++;row.instances+=k;row.triangles+=(g.index?.count??g.attributes.position.count)/3*k;return true;}:null;}
    else if(kind==='beyond'){const far=+what,left=P.left={};P.leftFrom=t.metrics.frame;
      // Whole draws only, by their nearest point: a mesh that spans the map (homes, tracks, the horizon's ring) counts as near.
      P.skip=on?(who,pass,o)=>{if(pass!=='world')return false;const b=o.boundingSphere??o.geometry.boundingSphere;if(!b||o.isSkinnedMesh||who==='water')return false;
        sphere.copy(b).applyMatrix4(o.matrixWorld);if(sphere.center.distanceTo(t.camera.position)-sphere.radius<far)return false;
        const g=o.geometry,n=(g.index?.count??g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1),row=left[who]??={calls:0,triangles:0};row.calls++;row.triangles+=n;return true;}:null;}
    else if(kind==='cull')cull(what,on);
    else if(kind==='npc'){const w=t.folk.world;if(on){P.flight=w.flight;w.flight=structuredClone(w.flight);delete w.flight.coupled;for(const k of Object.values(w.flight.modes))delete k.solver;}else w.flight=P.flight;}
    else if(kind==='lake')t.mirror.mode=on?'off':'layered';
    else if(kind==='fog'){const a=t.cloudPass.air;if(on){P.air=a.render;a.render=()=>{};}else a.render=P.air;}};
  P.systems=[...new Set(roots.values())];
  return {systems:P.systems,pixels:[R.domElement.width,R.domElement.height],gpuTimer:!!R.getContext().getExtension('EXT_disjoint_timer_query_webgl2')};
}
const where=f=>`${f.functionName||'(anonymous)'} ${f.url.split('/').slice(-1)[0]}:${f.lineNumber+1}`;
function readCpu({nodes,samples,timeDeltas},frames){
  const by=new Map(nodes.map(n=>[n.id,{...n,self:0}]));samples.forEach((id,i)=>{by.get(id).self+=timeDeltas[i]/1000;});
  const total=n=>n.total??=n.self+(n.children??[]).reduce((s,c)=>s+total(by.get(c)),0),self={},inside={};let script=0;
  for(const n of by.values()){const f=n.callFrame,w=where(f);self[w]=(self[w]||0)+n.self;
    if(f.functionName==='drawFrame'){script+=total(n);for(const c of n.children??[]){const k=by.get(c);inside[where(k.callFrame)]=(inside[where(k.callFrame)]||0)+total(k);}}}
  const top=(o,k)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,k).map(([w,ms])=>[w,+(ms/frames).toFixed(2)]);
  return {drawFrameMs:+(script/frames).toFixed(2),children:top(inside,30),self:top(self,40)};
}
function readGarbage(head,frames,seconds){
  const self={};(function walk(n){const b=n.selfSize;if(b){const w=where(n.callFrame);self[w]=(self[w]||0)+b;}n.children.forEach(walk);})(head);
  const sum=Object.values(self).reduce((a,b)=>a+b,0);
  return {mbPerSecond:+(sum/seconds/1e6).toFixed(2),kbPerFrame:+(sum/frames/1e3).toFixed(1),top:Object.entries(self).sort((a,b)=>b[1]-a[1]).slice(0,30).map(([w,b])=>[w,+(b/frames/1e3).toFixed(1)])};
}
(async()=>{
  if(process.env.PROFILE_SWITCHES!=='none'&&os.loadavg()[0]>maxLoad){console.error(`machine busy (load ${os.loadavg()[0].toFixed(1)}), not started`);process.exit(4);}
  const begun=Date.now(),report={label,url,dpr,scenes:{},errors:[]};let browser;
  log('process_start',{argv:process.argv.slice(2),ppid:process.ppid,cwd:process.cwd(),scenes});
  const save=()=>fs.writeFileSync(`${out}/${label}.json`,JSON.stringify(report,null,1));
  const end=async code=>{save();log('process_exit',{code,wall_ms:Date.now()-begun,peak_rss_kb:process.resourceUsage().maxRSS});if(browser)await Promise.race([browser.close(),new Promise(r=>setTimeout(r,5000))]);process.exit(code);};
  process.on('SIGINT',()=>end(130));process.on('SIGTERM',()=>end(143));
  try{
    browser=await chromium.launch({headless:false,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--enable-precise-memory-info','--disable-gpu-vsync','--disable-frame-rate-limit']});
    for(const winter of [false,true]){
      const mine=scenes.filter(s=>!!SCENES[s].winter===winter);if(!mine.length)continue;
      const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:dpr});
      page.on('pageerror',e=>{report.errors.push(e.message);log('page_error',{message:e.message},'error');});
      await page.addInitScript(()=>{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[]});
        window.__script={ms:0};const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>raf(n=>{const s=performance.now();try{f(n);}finally{__script.ms+=performance.now()-s;}});});
      const t0=Date.now();await page.goto(`${url}/client/web/scene.html?ui=player${winter?'&winter=1':''}`);
      await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
      log('page_ready',{winter,ms:Date.now()-t0});
      const info=await page.evaluate(install);report.info=info;log('installed',{pixels:info.pixels,gpuTimer:info.gpuTimer});
      await page.evaluate(()=>{const a=document.getElementById('adaptive');if(a)a.checked=false;tumbler.begin?.({auto:true});});
      await page.waitForTimeout(3000);
      const cdp=await page.context().newCDPSession(page);await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:200});
      for(const name of mine){
        const s=SCENES[name],r=report.scenes[name]={load:[+os.loadavg()[0].toFixed(1)]};
        r.state=await page.evaluate(async ({L,...s})=>{const t=tumbler;t.openingFlight?.skip?.();t.navigation.cancelShot?.();
          if(s.place){if(window.__nav){t.navigation.update=__nav;window.__nav=null;}t.arriveAt(t.places.places.find(p=>p.id===s.place),{passesTime:false});t.navigation.cancelShot?.();}
          else{t.navigation.select('orbit');window.__nav??=t.navigation.update;t.navigation.update=()=>{};t.controls.enabled=false;const g=(e,n)=>t.ground.height(e,n)??0;
            t.camera.position.set(s.eye[0],g(s.eye[0],s.eye[1])+s.eye[2],-s.eye[1]);t.controls.target.set(s.look[0],g(s.look[0],s.look[1])+s.look[2],-s.look[1]);t.camera.lookAt(t.controls.target);t.camera.updateMatrixWorld();}
          if(L)t.setLight(L);return {mode:t.navigation.mode};},{...s,L:process.env.PROFILE_LIGHT});
        // He must be standing before the wing will open.
        if(s.paramotor){await page.waitForTimeout(1500);r.state.refused=await page.evaluate(()=>tumbler.startParamotor());if(r.state.refused)throw new Error(`no take-off: ${r.state.refused}`);await page.waitForTimeout(8000);}
        for(const k of s.keys??[])await page.keyboard.down(k);
        await page.waitForTimeout(4000);
        r.view=await page.evaluate(()=>({mode:tumbler.navigation.mode,eye:tumbler.camera.position.toArray().map(Math.round),reflection:tumbler.mirror.stats?.mode,light:document.getElementById('light')?.value,menu:document.body.dataset.menu??null,shot:!!tumbler.navigation.shot}));
        r.pace=await page.evaluate(()=>__profile.pace(2500));
        r.draws=await page.evaluate(()=>__profile.takeCensus());
        r.waste=await page.evaluate(()=>__profile.waste());
        const count=()=>page.evaluate(()=>tumbler.metrics.frame);
        let f=await count();await cdp.send('Profiler.start');await page.waitForTimeout(2500);const {profile}=await cdp.send('Profiler.stop');r.cpu=readCpu(profile,await count()-f);
        r.heapGrowthMbPerSecond=await page.evaluate(()=>__profile.heapGrowth(1500));
        f=await count();const g0=Date.now();await cdp.send('HeapProfiler.startSampling',{samplingInterval:16384,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true});
        await page.waitForTimeout(2500);const heap=await cdp.send('HeapProfiler.stopSampling');r.garbage=readGarbage(heap.profile.head,await count()-f,(Date.now()-g0)/1000);
        await page.screenshot({path:`${out}/${label}-${name}.png`});
        log('scene_profiled',{scene:name,frame_ms:+r.pace.frame.toFixed(1),script_ms:+r.pace.script.toFixed(1),garbage_mb_s:r.garbage.mbPerSecond,heap_growth_mb_s:r.heapGrowthMbPerSecond,view:r.view});
        if(!s.keys&&!s.paramotor&&process.env.PROFILE_SWITCHES!=='none'){
          // Whatever draws a real share of this view, plus the full-screen passes and the heavier updates.
          const big={};for(const d of r.draws)if(d.pass==='world')big[d.system]=(big[d.system]||0)+d.triangles/20000+d.calls/10;
          const auto=Object.entries(big).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k])=>`draw:${k}`);
          const list=process.env.PROFILE_SWITCHES?.split(',')??[...auto,'draw:clouds','draw:shadow','lake:off','fog:off','update:folkLayer','update:forest','cull:placements','cull:closeMeadow','npc:simple'];
          r.switches={};
          for(const sw of list){const a=[],b=[];
            if(os.loadavg()[0]>maxLoad)throw new Error(`machine busy (load ${os.loadavg()[0].toFixed(1)}): timings would mean nothing`);
            try{for(let i=0;i<reps;i++){a.push(await page.evaluate(ms=>__profile.pace(ms),windowMs));
              await page.evaluate(sw=>__profile.set(sw,true),sw);await page.waitForTimeout(200);b.push(await page.evaluate(ms=>__profile.pace(ms),windowMs));
              await page.evaluate(sw=>__profile.set(sw,false),sw);await page.waitForTimeout(200);}
            }catch(e){r.switches[sw]={error:e.message.split('\n')[0]};report.errors.push(`${name} ${sw}: ${e.message.split('\n')[0]}`);log('switch_failed',{scene:name,sw,message:e.message.split('\n')[0]},'error');continue;}
            const left=/^(beyond|lod)/.test(sw)?await page.evaluate(async sw=>{__profile.set(sw,true);const f=tumbler.metrics.frame,l=__profile.left;await new Promise(r=>setTimeout(r,500));const n=tumbler.metrics.frame-f;__profile.set(sw,false);return Object.fromEntries(Object.entries(l).map(([k,v])=>[k,[Math.round(v.calls/n),Math.round(v.triangles/n/1000),...('instances' in v?[Math.round(v.instances/n)]:[])]]));},sw):undefined;
            const saved=a.map((x,i)=>x.frame-b[i].frame),m=v=>{const o=[...v].sort((x,y)=>x-y);return o[o.length>>1];};  // medians: one stall must not decide it
            r.switches[sw]={left,base:+m(a.map(x=>x.frame)).toFixed(1),saved:+m(saved).toFixed(1),low:+Math.min(...saved).toFixed(1),high:+Math.max(...saved).toFixed(1),scriptSaved:+m(a.map((x,i)=>x.script-b[i].script)).toFixed(1)};
            if(sw.startsWith('npc')){await page.evaluate(sw=>__profile.set(sw,true),sw);r.switches[sw].heapGrowthMbPerSecond=await page.evaluate(()=>__profile.heapGrowth(1500));await page.evaluate(sw=>__profile.set(sw,false),sw);}
            log('switch_timed',{scene:name,sw,...r.switches[sw]});}
        }
        if(process.env.PROFILE_STALL_S){r.stalls={};for(const sw of ['as shipped','npc:simple']){if(sw!=='as shipped')await page.evaluate(sw=>__profile.set(sw,true),sw);
          r.stalls[sw]=await page.evaluate(ms=>__profile.stalls(ms),process.env.PROFILE_STALL_S*1000);log('stalls_watched',{scene:name,sw,...r.stalls[sw]});}}
        for(const k of s.keys??[])await page.keyboard.up(k);
        r.load.push(+os.loadavg()[0].toFixed(1));save();
      }
      await page.close();
    }
  }catch(e){report.errors.push(e.message);log('run_failed',{error_type:e.name,message:e.message},'critical');return end(1);}
  await end(report.errors.length?1:0);
})();
