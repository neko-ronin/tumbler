/** The living air and water in play: the real cat, the real chase camera, frames of what happens.
 * NODE_PATH=... CHROME_PATH=... node client/web/tools/review-living-play.cjs <label> <scenario>
 * Scenarios: `cost` (ms a frame at LIVING_VIEWS [name, eye, target, light]; pair with REV), `run` (through the fog in the meadow and the trees), `wake` (a fixed eye beside his run through fog), `dive` (off a height into the lake), `fps` (frame pacing
 * at fixed views, LIVING_VIEWS). Writes output/playwright/living/<label>-<scenario>-NN.png and <label>-<scenario>.json.
 */
const {chromium}=require('playwright'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const label=process.argv[2]||'play',what=process.argv[3]||'run',out=path.resolve('output/playwright/living');fs.mkdirSync(out,{recursive:true});
const report={label,what,load1m:os.loadavg()[0],errors:[],log:[]},write=()=>fs.writeFileSync(`${out}/${label}-${what}.json`,JSON.stringify(report,null,1));
setTimeout(()=>{console.error('deadline');write();process.exit(3);},480000).unref();
const E=process.env;
(async()=>{let browser;
 try{
  browser=await chromium.launch({headless:E.HEADED!=='1',executablePath:E.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')report.errors.push(m.text().slice(0,900));});
  await page.addInitScript(()=>{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[]});
   // The clock can be held and stepped by hand, so a splash is seen every 40 ms however slow the machine is.
   const raf=window.requestAnimationFrame.bind(window);let queue=[],t=0;window.__hold=false;
   window.requestAnimationFrame=f=>window.__hold?(queue.push(f),queue.length):raf(s=>{t=s;window.__hold?queue.push(f):f(s);});
   window.__step=(n,ms=20)=>{for(let i=0;i<n;i++){t+=ms;const q=queue;queue=[];for(const f of q)f(t);}};});
  // REV=<commit>: that commit's own code and data through today's server, for a pair.
  if(E.REV){const {execFileSync}=require('node:child_process');let served=0;
   await page.route(/\.(js|mjs|json|html|css)(\?.*)?$/,route=>{const file=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);
    try{const body=execFileSync('git',['show',`${E.REV}:${file}`],{maxBuffer:1<<28,stdio:['ignore','pipe','ignore']});served++;
     return route.fulfill({body,contentType:/\.m?js$/.test(file)?'text/javascript':file.endsWith('.json')?'application/json':file.endsWith('.css')?'text/css':'text/html'});}catch{return route.continue();}});
   report.rev=()=>served;}
  await page.goto((E.TUMBLER_REVIEW_URL||'http://127.0.0.1:8171')+'/client/web/scene.html'+(E.REVIEW_QUERY||''));
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
  await page.evaluate(l=>{const a=document.getElementById('adaptive');if(a)a.checked=false;tumbler.setLight(l);document.getElementById('light').value=l;const css=document.createElement('style');css.textContent='body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}';document.head.append(css);},E.LIVING_LIGHT||(['run','wake','wing'].includes(what)?'fog':'golden'));
  const shot=async n=>{await page.screenshot({path:`${out}/${label}-${what}-${String(n).padStart(2,'0')}.png`});report.log.push(await page.evaluate(()=>{const s=tumbler.navigation.state;return s?[s.x,s.y,s.z,s.vz??0,s.mode,s.swimPhase??'',tumbler.underwater.depth,tumbler.ecology.hunt?.caught?'fish':''].map(v=>typeof v==='number'?+v.toFixed(2):v):null;}));};
  if(what==='run'){
   const from=JSON.parse(E.FROM||'[-560,1010]'),to=JSON.parse(E.TO||'[-430,960]');
   await page.evaluate(([f,t])=>{tumbler.arriveAt({arrive_xy_m:f,facing_deg:Math.atan2(t[0]-f[0],t[1]-f[1])*180/Math.PI},{passesTime:false});
    tumbler.navigation.puppet=s=>{const d=Math.hypot(t[0]-s.x,t[1]-s.y);return d<2?null:{x:(t[0]-s.x)/d,y:(t[1]-s.y)/d,run:true};};},[from,to]);
   for(let i=0;i<+(E.SHOTS||6);i++){await page.waitForTimeout(+(E.GAP||900));await shot(i);}
  }else if(what==='wake'){
   // A fixed eye beside his path: the fog before he comes, as he passes, and after. The path is FROM to TO; EYE is [along 0..1, m aside, m up, 1 for no wake]; along null keeps the game's own camera.
   const from=JSON.parse(E.FROM||'[-560,1010]'),to=JSON.parse(E.TO||'[-430,960]'),eye=JSON.parse(E.EYE||'[.3,-9,5]');
   await page.evaluate(f=>tumbler.arriveAt({arrive_xy_m:f,facing_deg:0},{passesTime:false}),from);await page.waitForTimeout(6000);
   await page.evaluate(([f,t,e])=>{const T=tumbler,n=T.navigation,d=Math.hypot(t[0]-f[0],t[1]-f[1]),ux=(t[0]-f[0])/d,uy=(t[1]-f[1])/d,x=f[0]+(t[0]-f[0])*e[0],y=f[1]+(t[1]-f[1])*e[0],h=n.state.mode==='swim'?30:n.state.z;
    window.__side={eye:[x-uy*e[1],h+e[2],-(y+ux*e[1])],at:[x,h+.8,-y]};const was=n.update.bind(n);if(e[0]!==null)n.update=(...a)=>{const r=was(...a);T.camera.position.fromArray(__side.eye);T.camera.lookAt(...__side.at);T.camera.updateMatrixWorld();return r;};
    if(e[3])T.fogWake.update=()=>{T.fogWake.area.value.w=0;};window.__go=false;n.puppet=s=>{const q=Math.hypot(t[0]-s.x,t[1]-s.y);if(!__go&&s.mode==='swim')return {x:0,y:1,run:true,pitch:1};return !__go||q<2?null:{x:(t[0]-s.x)/q,y:(t[1]-s.y)/q,run:true,...s.mode==='swim'&&{pitch:1}};};window.__hold=true;},[from,to,eye]);
   await page.waitForTimeout(300);await page.evaluate(()=>__step(tumbler.navigation.state.mode==='swim'?500:60,20));await shot(0);await page.evaluate(()=>{__go=true;});
   for(let i=1;i<=+(E.SHOTS||7);i++){await page.evaluate(()=>__step(30,20));await shot(i);
    report.log.push(await page.evaluate(()=>{const w=tumbler.fogWake,r=tumbler.renderer,s=tumbler.navigation.state,a=w.area.value,out={area:a.toArray(),base:w.base.value};
     const t=w.target?.();if(!t)return out;const b=new Uint16Array(256*256*4);r.readRenderTargetPixels(t,0,0,256,256,b);const h=v=>{const e=(v>>10)&31,m=v&1023;return (v&32768?-1:1)*(e?2**(e-15)*(1+m/1024):2**-14*m/1024);};
     let best=[0,0,0];for(let i=0;i<65536;i++){const z=h(b[i*4+2]);if(z>best[0])best=[z,i%256,i>>8,h(b[i*4+3])];}out.torn=best;out.at=[(s.x-a.x)/.4,(-s.y-a.y)/.4,s.z];return out;}));}
  }else if(what==='wing'){
   // A wing's own disturbance and nothing else, drawn along the top of the fog, seen from behind: AT [x, y] world, UP metres over the fog's floor, SPEED m/s; WAKE_OFF=1 for the pair.
   const [x,y]=JSON.parse(E.AT||'[-378,75]');
   await page.evaluate(()=>{tumbler.navigation.select('orbit');tumbler.navigation.update=()=>{};tumbler.controls.enabled=false;});await page.waitForTimeout(9000);
   report.log.push(await page.evaluate(([x,y,up,v,off])=>{const T=tumbler,w=T.fogWake,was=w.update.bind(w);let t=0;window.__hold=true;
    w.update=(dt,c,b)=>{t+=dt;const px=x+v*(t-4),h=30+up;T.camera.position.set(px-26,h+9,-y+7);T.camera.lookAt(px+4,h-2,-y);T.camera.updateMatrixWorld();
     off?w.area.value.w=0:was(dt,{x:px,y:h,z:-y},[{x:px,y:h,z:-y,vx:v,vz:0,r:2.2}]);};return w.area.value.toArray();},[x,y,+(E.UP||12),+(E.SPEED||14),!!E.WAKE_OFF]));
   for(let i=0;i<+(E.SHOTS||3);i++){await page.evaluate(()=>__step(80,20));await page.screenshot({path:`${out}/${label}-${what}-${String(i).padStart(2,'0')}.png`});
    report.log.push(await page.evaluate(()=>{const T=tumbler,r=T.renderer,h=v=>{const e=(v>>10)&31,m=v&1023;return (v&32768?-1:1)*(e?2**(e-15)*(1+m/1024):2**-14*m/1024);},c=T.camera.position;
     const b=new Uint16Array(256*256*4);r.readRenderTargetPixels(T.fogWake.target(),0,0,256,256,b);let n=0,best=0,at=0;for(let i=0;i<65536;i++){const z=h(b[i*4+2]);if(z>.4)n++;if(z>best){best=z;at=i;}}
     const d=new Uint16Array(4),F=T.fogFlow,cell=v=>Math.floor((v/F.span+.5)*1024);r.readRenderTargetPixels(F.display,cell(c.x+20),cell(c.z),1,1,d);const f=[...d].map(h).map(v=>+v.toFixed(1));return {eye:c.toArray().map(v=>+v.toFixed(1)),tornCells:n,best:[best,at%256,at>>8,h(b[at*4+3])],base:T.fogWake.base.value,area:T.fogWake.area.value.toArray(),layer:f};}));}
  }else if(what==='dive'){
   // Off a height over the lake: placed in the air with a runner's speed, then only the player's own keys.
   const [x,y,z]=JSON.parse(E.FROM||'[-378,0,75]');
   await page.evaluate(([x,y,z])=>{const n=tumbler.navigation;tumbler.arriveAt({arrive_xy_m:[x+30,y+230],facing_deg:180},{passesTime:false});},[x,y,z]);await page.waitForTimeout(2500);await page.waitForFunction(()=>!tumbler.navigation.shot,null,{timeout:60000}).catch(()=>report.errors.push('the arrival shot never ended'));
   await page.evaluate(([x,y,z])=>{const s=tumbler.navigation.state;Object.assign(s,{x,y,z,vx:0,vy:4,vz:0,mode:'ground',grounded:false,heading:Math.PI/2,jumpPhase:'airborne',jumpStyle:'hop',jumpTime:0,fallFrom:z});},[x,y,z]);
   if(E.EVAL)report.eval=await page.evaluate(E.EVAL);
   // STEPS: frames of 20 ms to run before each picture. SIDE=1 watches from beside, level with the surface.
   if(E.SIDE)await page.evaluate(([x,y,where])=>{const t=tumbler,up=t.navigation.update.bind(t.navigation);t.navigation.update=dt=>{up(dt);t.camera.position.set(...where);t.camera.lookAt(x,31,-y-4);t.camera.updateMatrixWorld();};},[x,y,JSON.parse(E.SIDE)]);
   await page.evaluate(()=>{window.__hold=true;});await page.waitForTimeout(300);
   const steps=JSON.parse(E.STEPS||'[1,20,20,12,10,6,3,3,3,3,4,6,8,10,15,25,40,60]');
   for(let i=0;i<steps.length;i++){if(E.KEYS_AT&&i===+E.KEYS_AT.split(':')[0])await page.keyboard.down(E.KEYS_AT.split(':')[1]);await page.evaluate(n=>__step(n),steps[i]);await shot(i);}
  }else if(what==='firstdive'){
   // The longest frames of a first dive and a second, off a height, at full speed.
   await page.waitForTimeout(20000);
   for(let k=0;k<2;k++){await page.evaluate(()=>tumbler.arriveAt({arrive_xy_m:[-348,305],facing_deg:180},{passesTime:false}));await page.waitForTimeout(3000);await page.waitForFunction(()=>!tumbler.navigation.shot,null,{timeout:60000}).catch(()=>{});
    report.log.push(await page.evaluate(async([x,y,z])=>{const T=tumbler,n=T.navigation;const gaps=[];let last=performance.now(),go=true;const tick=()=>{const t=performance.now(),s=n.state;gaps.push([+(t-last).toFixed(0),s?.mode??'',+(s?.z??0).toFixed(0)]);last=t;if(go)requestAnimationFrame(tick);};requestAnimationFrame(tick);
      await new Promise(r=>setTimeout(r,1500));const quiet=Math.max(...gaps.splice(0).map(g=>g[0]));Object.assign(n.state,{x,y,z,vx:0,vy:4,vz:0,under:false,mode:'ground',grounded:false,heading:Math.PI/2,jumpPhase:'airborne',jumpStyle:'hop',jumpTime:0,fallFrom:z});
      await new Promise(r=>setTimeout(r,5000));go=false;const mid=gaps.map(g=>g[0]).sort((a,b)=>a-b)[gaps.length>>1];return {quiet,mid,worst:gaps.sort((a,b)=>b[0]-a[0]).slice(0,5)};},JSON.parse(E.FROM||'[-378,78,60]')));await page.waitForTimeout(4000);}
  }else if(what==='ledges'){
   // Ground over deep still water: [drop m, x, y, way to the water in degrees]. Heights as the player's feet find them.
   report.probe=await page.evaluate(()=>{const h=tumbler.walkHeight;return [h(-378,75),h.waterAt(-378,75),h(-380,300),h(-690,410)];});
   report.log=await page.evaluate(()=>{const h=tumbler.walkHeight,out=[];for(let x=-1100;x<700;x+=6)for(let y=-500;y<900;y+=6){const z=h(x,y);if(!(z>30)||h.waterAt(x,y))continue;let best=null;
     for(let a=0;a<360;a+=30){const c=Math.sin(a*Math.PI/180),s=Math.cos(a*Math.PI/180),w=h.waterAt(x+c*9,y+s*9);if(w&&w.depth>1.5&&!w.flow.some(v=>Math.abs(v)>1)&&z-w.surface_z>(best?.[0]??.3))best=[+(z-w.surface_z).toFixed(1),x,y,a,+w.depth.toFixed(1)];}if(best)out.push(best);}return out.sort((a,b)=>b[0]-a[0]).slice(0,25);});
  }else if(what==='leap'){
   // Only the player's keys: he stands at FROM [x, y], faces FACE degrees, and runs (W, Shift). Nothing else is touched.
   const [x,y]=JSON.parse(E.FROM);await page.evaluate(([x,y,f])=>tumbler.arriveAt({arrive_xy_m:[x,y],facing_deg:f},{passesTime:false}),[x,y,+E.FACE]);await page.waitForTimeout(3000);await page.waitForFunction(()=>!tumbler.navigation.shot,null,{timeout:60000}).catch(()=>report.errors.push('the arrival shot never ended'));
   await page.keyboard.down('Shift');await page.keyboard.down('w');const jump=+(E.JUMP_AT||0);
   for(let i=0;i<+(E.SHOTS||12);i++){if(jump&&i===jump)await page.keyboard.press('Space');await page.waitForTimeout(+(E.GAP||300));await shot(i);}
  }else if(what==='letgo'){
   // From under a wing over the lake: he flies, then the player lets go of it, and nothing is touched after that. FROM [x, y, z], MODE.
   const at=JSON.parse(E.FROM||'[-378,130,110]');
   await page.evaluate(([x,y,z,m])=>{const n=tumbler.navigation;n.select(m,'0');},[...at,E.MODE||'paraglider']);await page.waitForTimeout(6000);
   await page.evaluate(([x,y,z])=>{tumbler.navigation.resumeFlight({x,y,z,heading:-Math.PI/2});window.__hold=true;},at);await page.waitForTimeout(300);await page.evaluate(()=>__step(150,20));await shot(0);report.log.push(await page.evaluate(()=>{const c=tumbler.camera.matrixWorld.elements;return ['before','looks '+[-c[8],-c[9],-c[10]].map(v=>v.toFixed(2)),'heading '+tumbler.navigation.state.heading.toFixed(2)];}));
   await page.keyboard.down('e');await page.evaluate(()=>__step(2,20));await page.keyboard.up('e');let i=1;
   for(const n of JSON.parse(E.STEPS||'[10,20,20,20,15,10,5,5,10,20,30]')){await page.evaluate(n=>__step(n,20),n);report.log.push(await page.evaluate(()=>{const d=tumbler.navigation.dive;const c=tumbler.camera.matrixWorld.elements,r=tumbler.scene.getObjectByName('flight_rig')??null;return [d?.phase,+(d?.speed??0).toFixed(1),'looks '+[-c[8],-c[9],-c[10]].map(v=>v.toFixed(2)),'heading '+tumbler.navigation.state.heading.toFixed(2)];}));await shot(i++);}
  }else if(what==='path'){
   // His path through ground fog as a player sees it when he turns round: he runs 9 s east over open, foggy, empty meadow (or from FROM),
   // stops, and the eye looks back along it. WAKE_OFF=1 for the pair. Same clock both times.
   await page.evaluate(()=>{tumbler.setLight('fog');});await page.waitForTimeout(12000);
   const at=E.FROM?JSON.parse(E.FROM):await page.evaluate(()=>{const T=tumbler,F=T.fogFlow,r=T.renderer,N=1024,b=new Uint16Array(N*N*4);r.readRenderTargetPixels(F.display,0,0,N,N,b);const h=v=>{const e=(v>>10)&31,m=v&1023;return (v&32768?-1:1)*(e?2**(e-15)*(1+m/1024):2**-14*m/1024);};
    const depth=(x,y)=>h(b[(Math.floor((-y/F.span+.5)*N)*N+Math.floor((x/F.span+.5)*N))*4+1]),cats=T.folkLayer.api.world.cats.map(c=>c.body.state);let best=null;
    for(let x=-1500;x<900;x+=20)for(let y=-300;y<1200;y+=20){let ok=true,z0=null,sum=0;for(let k=0;k<=60&&ok;k+=10){const z=T.walkHeight(x+k,y),d=depth(x+k,y);if(z==null||T.walkHeight.waterAt?.(x+k,y)||d<2||d>7||(T.forestSoil.sample(x+k,y)??0)>.25){ok=false;break;}if(z0!==null&&Math.abs(z-z0)>1.2)ok=false;z0=z;sum+=d;}
     if(!ok||cats.some(c=>Math.hypot(c.x-x-30,c.y-y)<90))continue;const s=-Math.abs(sum/7-4);if(!best||s>best[2])best=[x,y,s];}return best;});
   report.log.push(at);await page.evaluate(([x,y])=>tumbler.navigation.placeOnFoot(x,y,0),at);await page.evaluate(()=>{window.__hold=true;});await page.waitForTimeout(300);
   await page.evaluate(([x,y,off])=>{const T=tumbler,n=T.navigation;if(off)T.fogWake.update=()=>{T.fogWake.area.value.w=0;};let t=0;n.puppet=s=>{t+=1/120;const a=.5*Math.sin((s.x-x)*.12);return s.x<x+52?{x:Math.cos(a),y:Math.sin(a),run:true}:null;};
    const was=n.update.bind(n);window.__back=false;n.update=(...a)=>{const r=was(...a),s=n.state;if(__back){T.camera.position.set(s.x+4,s.z+3.2,-s.y);T.camera.lookAt(s.x-12,s.z+.3,-(s.y));T.camera.updateMatrixWorld();}return r;};},[...at.slice(0,2),!!E.WAKE_OFF]);
   await page.evaluate(()=>__step(150,20));await shot(0);await page.evaluate(()=>{__step(100,20);__back=true;__step(25,20);});await shot(1);for(let i=2;i<5;i++){await page.evaluate(()=>__step(75,20));await shot(i);}
  }else if(what==='march'){
   // The fog pass alone: 30 draws in a row, finished on the GPU, milliseconds for one. The best of 12 batches, which other programs disturb least, and the median.
   const views=JSON.parse(E.LIVING_VIEWS);await page.evaluate(()=>{const n=tumbler.navigation,A=tumbler.cloudPass.air,was=A.render;n.select('orbit');n.update=()=>{};tumbler.controls.enabled=false;A.render=(...a)=>{window.__air=a;return was(...a);};A.alone=()=>was(...__air);});
   for(const [name,eye,target,light] of views){
    await page.evaluate(([l,e,t])=>{const T=tumbler;window.__hold=false;T.setLight(l);T.camera.position.fromArray(e);T.camera.lookAt(...t);T.controls.setTarget?.(...t);T.camera.updateMatrixWorld();T.forest.update(T.camera,T.camera.position);},[light,eye,target]);await page.waitForTimeout(9000);
    report.log.push([name,...await page.evaluate(async()=>{window.__hold=true;await new Promise(r=>setTimeout(r,300));__step(3,16);const gl=tumbler.renderer.getContext(),px=new Float32Array(4),all=[],end=()=>{tumbler.cloudPass.air.alone();gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,px);if(gl.getError())throw Error('the fog target could not be read');};
     for(let b=0;b<12;b++){end();const t=performance.now();for(let i=0;i<30;i++)tumbler.cloudPass.air.alone();end();all.push((performance.now()-t)/30);await new Promise(r=>setTimeout(r,60));}all.sort((a,b)=>a-b);return [+all[0].toFixed(2),+all[6].toFixed(2)];}),+os.loadavg()[0].toFixed(1)]);await page.evaluate(()=>{window.__hold=false;requestAnimationFrame(()=>{});__step(1,16);});}
  }else if(what==='variants'){
   // The fog pass with pieces of its shader changed, turn about in one page: VARIANTS={name:[[from,to],...]}. Milliseconds for one draw, median of 9 batches, and the best.
   const views=JSON.parse(E.LIVING_VIEWS),V=JSON.parse(E.VARIANTS);await page.evaluate(()=>{const n=tumbler.navigation,A=tumbler.cloudPass.air,was=A.render;n.select('orbit');n.update=()=>{};tumbler.controls.enabled=false;A.render=(...a)=>{window.__air=a;return was(...a);};A.alone=()=>was(...__air);});
   for(const [name,eye,target,light] of views){
    await page.evaluate(([l,e,t])=>{const T=tumbler;window.__hold=false;T.setLight(l);T.camera.position.fromArray(e);T.camera.lookAt(...t);T.camera.updateMatrixWorld();T.forest.update(T.camera,T.camera.position);},[light,eye,target]);await page.waitForTimeout(9000);
    report.log.push([name,await page.evaluate(async V=>{window.__hold=true;await new Promise(r=>setTimeout(r,300));__step(3,16);const R=tumbler.renderer,gl=R.getContext(),px=new Float32Array(4),real=R.render.bind(R),made=window.__made??={};let now=null;
     R.render=(s,c)=>{const q=s.children[0],m=q?.material;if(now&&m?.defines?.WAKE){let v=made[now];if(!v){let f=m.fragmentShader;for(const [a,b] of V[now]){if(!f.includes(a))throw Error(now+': no '+a);f=f.replace(a,b);}v=made[now]=m.clone();v.uniforms=m.uniforms;v.fragmentShader=f;}q.material=v;real(s,c);q.material=m;}else real(s,c);};
     const end=()=>{tumbler.cloudPass.air.alone();gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,px);},names=Object.keys(V),t={};for(const n of names){now=n;end();t[n]=[];}
     for(let b=0;b<9;b++)for(const n of names){now=n;end();const a=performance.now();for(let i=0;i<20;i++)tumbler.cloudPass.air.alone();end();t[n].push((performance.now()-a)/21);}
     now=null;R.render=real;return Object.fromEntries(names.map(n=>{const a=t[n].sort((x,y)=>x-y);return [n,[+a[4].toFixed(2),+a[0].toFixed(2)]];}));},V),+os.loadavg()[0].toFixed(1)]);await page.evaluate(()=>{window.__hold=false;requestAnimationFrame(()=>{});__step(1,16);});}
  }else if(what==='keys'){
   // The whole hunt with a player's keys alone: E lets go of the wing, W swims, the arrows look at the nearest fish, Space comes up.
   const at=JSON.parse(E.FROM||'[-378,130,110]'),K=page.keyboard,held=new Set(),set=async want=>{for(const k of [...held])if(!want.has(k)){await K.up(k);held.delete(k);}for(const k of want)if(!held.has(k)){await K.down(k);held.add(k);}};
   await page.evaluate(m=>tumbler.navigation.select(m,'0'),E.MODE||'paraglider');await page.waitForTimeout(6000);
   await page.evaluate(([x,y,z])=>{tumbler.navigation.resumeFlight({x,y,z,heading:-Math.PI/2});window.__hold=true;},at);await page.waitForTimeout(300);await page.evaluate(()=>__step(50,20));
   await K.press('e',{delay:60}).catch(()=>{});await K.down('e');await page.evaluate(()=>__step(2,20));await K.up('e');let i=0,was='',t=0;const every=+(E.EVERY||40);
   for(let n=0;n<+(E.TICKS||400);n++){
    const r=await page.evaluate(n=>{__step(n,20);const T=tumbler,st=T.navigation.state,h=T.ecology.hunt,c=T.camera.matrixWorld.elements;let f=null,d=1e9;
     for(const q of h.fish){if(q.gone>0)continue;const e=Math.hypot(q.p[0]-st.x,q.p[1]-st.y,q.p[2]-st.z-.8);if(e<d){d=e;f=q;}}
     const look=[-c[8],-c[9],-c[10]],to=f?[f.p[0]-st.x,f.p[2]-st.z-.8,-(f.p[1]-st.y)]:look,yaw=v=>Math.atan2(v[0],-v[2]),pit=v=>Math.atan2(v[1],Math.hypot(v[0],v[2]));
     return {mode:st.mode,phase:T.navigation.dive?.phase??null,z:+st.z.toFixed(1),d:+d.toFixed(2),caught:h.caught?(h.caught.out?'surfaced':'caught'):'',turn:Math.atan2(Math.sin(yaw(to)-yaw(look)),Math.cos(yaw(to)-yaw(look))),nod:pit(to)-pit(look)};},E.CLIP?2:5);t+=E.CLIP?.04:.1;if(E.CLIP)await page.screenshot({path:`${E.CLIP}/${String(n).padStart(4,'0')}.jpg`,type:'jpeg',quality:92});
    const want=new Set();if(r.mode==='swim'&&!r.phase){if(r.caught)want.add('Space');else{want.add('w');if(Math.abs(r.turn)>.06)want.add(r.turn>0?'ArrowRight':'ArrowLeft');if(Math.abs(r.nod)>.06)want.add(r.nod>0?'ArrowUp':'ArrowDown');}}await set(want);
    const now=[r.mode,r.phase,r.caught].join();if(now!==was||n%every===0){was=now;report.log.push([+t.toFixed(1),r.mode,r.phase,r.caught,'z '+r.z,'fish '+r.d]);if(i<24)await shot(i++);}
    if(r.caught==='surfaced'&&(report.after=(report.after??0)+1)>(E.CLIP?50:30))break;
   }
   await set(new Set());
  }else if(what==='still'){
   // One held view with the clock running, 25 pictures a second to CLIP: LIVING_VIEWS=[[name,eye,target,light]], TICKS pictures.
   const [[,eye,target,light]]=JSON.parse(E.LIVING_VIEWS);await page.evaluate(()=>{tumbler.navigation.select('orbit');tumbler.navigation.update=()=>{};tumbler.controls.enabled=false;});
   await page.evaluate(([l,e,t])=>{const T=tumbler;T.setLight(l);T.camera.position.fromArray(e);T.camera.lookAt(...t);T.controls.setTarget?.(...t);T.camera.updateMatrixWorld();T.forest.update(T.camera,T.camera.position);},[light,eye,target]);await page.waitForTimeout(15000);
   await page.evaluate(()=>{window.__hold=true;});await page.waitForTimeout(300);
   for(let n=0;n<+(E.TICKS||200);n++){await page.evaluate(()=>__step(1,40));await page.screenshot({path:`${E.CLIP}/${String(n).padStart(4,'0')}.jpg`,type:'jpeg',quality:92});}
  }else if(what==='hitch'){
   // How long the picture stands still when the morning fog comes for the first time, and the second.
   await page.waitForTimeout(25000);for(let k=0;k<2;k++)report.log.push(await page.evaluate(async H=>{const T=tumbler,gaps=[];let last=performance.now(),go=true;const tick=()=>{const n=performance.now();gaps.push(+(n-last).toFixed(0));last=n;if(go)requestAnimationFrame(tick);};requestAnimationFrame(tick);
     await new Promise(r=>setTimeout(r,2500));const before=Math.max(...gaps.splice(0));const inner={},undo=[];for(const [k,o,m] of [['begin',T.fogFlow,'begin'],['setSun',T.fogFlow,'setSun'],['draw',T.renderer,'render'],['read',T.renderer,'readRenderTargetPixels']]){if(!o?.[m])continue;const was=o[m];inner[k]=0;o[m]=function(...x){const q=performance.now();try{return was.apply(this,x);}finally{inner[k]+=performance.now()-q;}};undo.push(()=>{o[m]=was;});}
     const t=performance.now();T.setLight(H);const call=performance.now()-t;const px=new Uint8Array(4),gl=T.renderer.getContext();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);inner.gpuAfter=performance.now()-t-call;undo.forEach(f=>f());for(const k in inner)inner[k]=+inner[k].toFixed(0);await new Promise(r=>setTimeout(r,6000));go=false;const after=[...gaps].sort((a,b)=>b-a).slice(0,5);T.setLight('golden');await new Promise(r=>setTimeout(r,2000));return {inner,before,call:+call.toFixed(0),after};},E.HOUR||'fog'));
  }else if(what==='parts'){
   // What each part of the frame costs: whole frames with it and without it, turn about in one page, so load and heat fall on both alike. Median of the differences.
   const views=JSON.parse(E.LIVING_VIEWS);await page.evaluate(()=>{tumbler.navigation.select('orbit');tumbler.navigation.update=()=>{};tumbler.controls.enabled=false;});
   for(const [name,eye,target,light] of views){
    await page.evaluate(([l,e,t])=>{const T=tumbler;window.__hold=false;T.setLight(l);T.camera.position.fromArray(e);T.camera.lookAt(...t);T.controls.setTarget?.(...t);T.camera.updateMatrixWorld();T.forest.update(T.camera,T.camera.position);},[light,eye,target]);await page.waitForTimeout(4000);
    const r=await page.evaluate(async ([rounds,E_PARTS])=>{window.__hold=true;await new Promise(q=>setTimeout(q,250));const T={__proto__:tumbler,air:tumbler.cloudPass.air},gl=tumbler.renderer.getContext(),px=new Uint8Array(4);
     const frame=()=>{const t=performance.now();__step(1,16);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return performance.now()-t;};
     const mute=(o,k)=>{const was=o[k];return [()=>{o[k]=()=>{};},()=>{o[k]=was;}];},steps=n=>[()=>T.air.steps?.(n),()=>T.air.steps?.()];
     const hide=re=>{const all=[];tumbler.scene.traverse(o=>{if(o.isMesh&&o.visible&&re.test(o.name+' '+(o.material?.name??'')))all.push(o);});return [()=>all.forEach(o=>o.visible=false),()=>all.forEach(o=>o.visible=true)];};
     const only=E_PARTS,parts={same:[()=>{},()=>{}],water:hide(/water|lake|river_surface/i),fish:hide(/river_fish/),air:mute(T.air,'render'),...T.fogFlow&&{fogFlow:mute(T.fogFlow,'update'),fogWake:mute(T.fogWake,'update'),waves:mute(T.waterWaves,'update')},ecology:mute(T.ecology,'update'),folk:mute(T.folkLayer,'update')};
     const med=a=>a.sort((x,y)=>x-y)[a.length>>1],out={};for(let i=0;i<8;i++)frame();
     for(const [k,[off,on]] of Object.entries(parts)){if(only&&!only.includes(k))continue;const d=[],all=[];for(let i=0;i<rounds;i++){on();frame();const a=frame();off();frame();const b=frame();d.push(a-b);all.push(a);}on();out[k]=+med(d).toFixed(1);out.frame=+med(all).toFixed(1);}
     // The processor's share, by what it was doing: every call timed inside one frame.
     const spent={},back=[];for(const [k,o,m] of [['ecology',T.ecology,'update'],['folk',T.folkLayer,'update'],['waves',T.waterWaves,'update'],['fogFlow',T.fogFlow,'update'],['fogWake',T.fogWake,'update'],['air',T.air,'render'],['draw',T.renderer,'render'],['forest',T.forest,'update']]){
      if(!o?.[m])continue;const was=o[m],l=[];spent[k]=l;let now=0;o[m]=function(...a){const t=performance.now();try{return was.apply(this,a);}finally{now+=performance.now()-t;}};back.push(()=>{l.push(now);now=0;},()=>{o[m]=was;});}
     for(let i=0;i<30;i++){__step(1,16);back.forEach((f,k)=>k%2||f());gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);}back.forEach((f,k)=>k%2&&f());
     out.spent=Object.fromEntries(Object.entries(spent).map(([k,l])=>[k,+med(l).toFixed(2)]));
     const cpu=[],gpu=[],calls=[];for(let i=0;i<20;i++){const t=performance.now();T.renderer.info.autoReset=false;T.renderer.info.reset();__step(1,16);const m=performance.now();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);cpu.push(m-t);gpu.push(performance.now()-m);calls.push(T.renderer.info.render.calls);}
     out.cpu=+med(cpu).toFixed(1);out.gpu=+med(gpu).toFixed(1);out.calls=calls;out.triangles=T.renderer.info.render.triangles;
     window.__hold=false;requestAnimationFrame(()=>{});__step(1,16);return out;},[+(E.ROUNDS||7),E.PARTS?.split(',')]);
    report.log.push([name,light,+os.loadavg()[0].toFixed(1),r]);}
  }else if(what==='cost'){
   // Milliseconds for whole frames, each made to finish on the GPU before the next: for comparing builds and hours only.
   const views=JSON.parse(E.LIVING_VIEWS);await page.evaluate(()=>{tumbler.navigation.select('orbit');tumbler.navigation.update=()=>{};tumbler.controls.enabled=false;});
   for(let round=0;round<+(E.ROUNDS||2);round++)for(const [name,eye,target,light] of views){
    await page.evaluate(([l,e,t])=>{const T=tumbler;window.__hold=false;T.setLight(l);T.camera.position.fromArray(e);T.camera.lookAt(...t);T.controls.setTarget?.(...t);T.camera.updateMatrixWorld();T.forest.update(T.camera,T.camera.position);},[light,eye,target]);await page.waitForTimeout(3500);
    const ms=await page.evaluate(async()=>{window.__hold=true;await new Promise(r=>setTimeout(r,250));const gl=tumbler.renderer.getContext(),px=new Uint8Array(4),all=[];
     for(let i=0;i<50;i++){const t=performance.now();__step(1,16);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);if(i>9)all.push(performance.now()-t);}window.__hold=false;requestAnimationFrame(()=>{});__step(1,16);all.sort((a,b)=>a-b);return [all[20],all[4]].map(v=>+v.toFixed(1));});
    // The pace a player would get: the page left to run by itself for 5 s, frames a second and the slowest twentieth's gap.
    const pace=await page.evaluate(()=>new Promise(done=>{const gaps=[];let last=performance.now();const end=last+5000,tick=()=>{const n=performance.now();gaps.push(n-last);last=n;if(n<end)requestAnimationFrame(tick);else{const all=gaps.slice(5).sort((a,b)=>a-b);done([+(1000*all.length/all.reduce((a,b)=>a+b,0)).toFixed(1),+all[Math.floor(all.length*.95)].toFixed(0)]);}};requestAnimationFrame(tick);}));
    report.log.push([round,name,light,...ms,+os.loadavg()[0].toFixed(1),...pace]);}
   if(report.rev)report.rev=report.rev();
  }else{
   const views=JSON.parse(E.LIVING_VIEWS);await page.evaluate(()=>{tumbler.navigation.select('orbit');tumbler.navigation.update=()=>{};tumbler.controls.enabled=false;});
   const lights=(E.LIVING_LIGHTS||'fog,golden').split(',');
   for(let round=0;round<+(E.ROUNDS||2);round++)for(const [name,eye,target] of views)for(const light of lights){
    await page.evaluate(([l,e,t])=>{const T=tumbler;T.setLight(l);T.camera.position.fromArray(e);T.camera.lookAt(...t);T.controls.setTarget?.(...t);T.camera.updateMatrixWorld();T.forest.update(T.camera,T.camera.position);},[light,eye,target]);await page.waitForTimeout(2500);
    // GPU time of one whole frame, forced to finish: only for comparing hours and builds with each other.
    const r=await page.evaluate(async()=>{const gaps=[];let last=performance.now();const end=last+4000;await new Promise(d=>{const k=n=>{gaps.push(n-last);last=n;n<end?requestAnimationFrame(k):d();};requestAnimationFrame(k);});return +(1000*gaps.length/gaps.reduce((a,b)=>a+b,0)).toFixed(1);});
    report.log.push([round,name,light,r,+os.loadavg()[0].toFixed(1)]);}
  }
 }catch(e){report.errors.push(String(e));}
 write();console.log(JSON.stringify({label,what,probe:report.probe,rev:report.rev,eval:report.eval,log:report.log,errors:[...new Set(report.errors)].slice(0,6)}));
 await Promise.race([browser?.close(),new Promise(r=>setTimeout(r,8000))]);process.exit(0);
})();
