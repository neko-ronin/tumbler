// The fish, the dive and the catch, on a clock stepped by hand (so two runs match).
//   NODE_PATH=<playwright> CHROME_PATH=<chrome> node client/web/tools/review-fish.cjs <out> [part ...]
//   parts: shoal (from 40 m up, then beside it), split (a body swims through it), dive (air, entry, plunge, pull-out, from the side),
//          catch (one taken and carried up), timing (CPU of ecology.update)     env: TUMBLER_REVIEW_URL (default :8172), FISH_LIGHT=day
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const out=path.resolve(process.argv[2]||'output/fish'),parts=new Set(process.argv.slice(3));if(!parts.size)for(const p of ['shoal','split','dive','catch','timing'])parts.add(p);
fs.mkdirSync(out,{recursive:true});const deadline=setTimeout(()=>{console.error('deadline');process.exit(3);},8*60e3);
(async()=>{
  const report={errors:[],log:[]};
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--use-angle=metal','--enable-gpu','--disable-backgrounding-occluded-windows']});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.on('pageerror',e=>{report.errors.push(e.message);console.log('PAGEERR',e.message);});
    page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text().slice(0,900));console.log('CONSOLE',m.text().slice(0,900));}});
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'webdriver',{get:()=>false});
      localStorage.setItem('tumbler.ui-mode','player');localStorage.setItem('tumbler.juno-parakite-tour.v1','seen');
      const raf=window.requestAnimationFrame.bind(window);let queue=[],t=0;window.__hold=false;
      window.requestAnimationFrame=f=>window.__hold?(queue.push(f),queue.length):raf(s=>{t=s;window.__hold?queue.push(f):f(s);});
      window.__step=(ms=20)=>{t+=ms;const q=queue;queue=[];for(const f of q)f(t);};
    });
    await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8172')+'/client/web/scene.html');
    await page.waitForFunction(()=>window.tumbler?.startup.rendered,null,{timeout:300000});await page.click('#loading-begin');
    await page.waitForFunction(()=>tumbler.startup.playing&&tumbler.neighbours,null,{timeout:90000});await page.waitForFunction(()=>!tumbler.navigation.shot,null,{timeout:30000}).catch(()=>{});
    await page.evaluate(light=>{
      const t=tumbler;t.setLight?.(light);const a=document.getElementById('adaptive');if(a)a.checked=false;
      const s=document.createElement('style');s.textContent='body *:not(:has(canvas)):not(canvas){visibility:hidden!important}';document.head.appendChild(s);
      window.shoal=t.ecology.shoals[0];window.mid=()=>[0,1,2].map(k=>shoal.fish.reduce((n,f)=>n+f.p[k],0)/shoal.fish.length);
      // The camera is put where a part wants it after the game has moved it and before anything reads it.
      const up=t.navigation.update.bind(t.navigation);t.navigation.update=dt=>{up(dt);const v=window.view?.();if(v){t.camera.position.set(v.eye[0],v.eye[2],-v.eye[1]);t.camera.lookAt(v.at[0],v.at[2],-v.at[1]);t.camera.fov=v.fov??50;t.camera.updateProjectionMatrix();t.camera.updateMatrixWorld();}};
      // Until navigation.js passes context.dive: the same numbers, made here.
      const cu=t.character.update;t.character.update=(dt,pose,speed,c={})=>{const s=t.navigation.state;if(c.dive===undefined&&s&&s.mode!=='swim'&&s.grounded===false&&(s.vz??0)<-2&&window.diving)c={...c,dive:{phase:'air',vx:s.vx,vy:s.vy,vz:s.vz,speed:Math.hypot(s.vx,s.vy,s.vz),height_m:s.z-30}};return cu(dt,pose,speed,c);};
      window.drop=(x,y,z,v)=>{t.arriveAt({arrive_xy_m:[x+30,y+230],facing_deg:180},{passesTime:false});window.diving=true;};
      window.fall=(x,y,z,v)=>Object.assign(t.navigation.state,{x,y,z,vx:v[0],vy:v[1],vz:v[2],mode:undefined,grounded:false,heading:Math.atan2(v[1],v[0]),speed:Math.hypot(v[0],v[1]),jumpPhase:'airborne',jumpStyle:'hop',jumpTime:0,fallFrom:z,plunge:undefined,swimPhase:undefined});
    },process.env.FISH_LIGHT||'day');
    await page.waitForTimeout(1500);await page.evaluate(()=>{const c=shoal.home.centre_m;drop(c[0],c[1],60,[0,0,0]);});await page.waitForTimeout(3500);
    await page.evaluate(()=>{window.__hold=true;});await page.waitForTimeout(400);
    const step=(n,ms=20)=>page.evaluate(([n,ms])=>{for(let i=0;i<n;i++)__step(ms);},[n,ms]),shot=n=>page.screenshot({path:path.join(out,n+'.jpg'),type:'jpeg',quality:92});
    if(parts.has('shoal')){
      // A view waits for the shoal to stream in, then looks at it from where it is.
      await page.evaluate(()=>{const c=shoal.home.centre_m;window.view=()=>({eye:[c[0]-14,c[1]-22,70],at:[...mid().slice(0,2),28],fov:50});});await step(120);
      for(let k=0;k<4;k++){await step(15);await shot(`above40-${k}`);}
      await page.evaluate(()=>{window.view=()=>{const m=mid();return {eye:[m[0]-1,m[1]-1.5,50],at:[m[0],m[1],m[2]],fov:50};};});await step(20);await shot('above20');
      await page.evaluate(()=>{window.view=()=>{const m=mid();return {eye:[m[0]-6.5,m[1]-2,m[2]-.4],at:m,fov:55};};});await step(40);for(let k=0;k<3;k++){await step(20);await shot(`beside-${k}`);}
      await page.evaluate(()=>{window.view=()=>{const f=shoal.fish.reduce((a,b)=>a.near<(b.near=Math.abs(b.p[2]-mid()[2])+Math.hypot(b.p[0]-mid()[0]+2.5,b.p[1]-mid()[1]))?a:b,{near:1e9}),n=Math.hypot(f.v[0],f.v[1])||1;return {eye:[f.p[0]-f.v[1]/n*.75,f.p[1]+f.v[0]/n*.75,f.p[2]+.12],at:f.p,fov:40};};});await step(3);await shot('close');
    }
    const body=(from,v)=>page.evaluate(([from,v])=>{const m=mid(),p=m.map((q,i)=>q+from[i]);Object.assign(tumbler.navigation.state,{x:p[0],y:p[1],z:p[2]-.55,vx:v[0],vy:v[1],vz:v[2],mode:'swim',swimPhase:'dive',under:true,grounded:false,plunge:Math.hypot(...v),heading:Math.atan2(v[1],v[0])});},[from,v]);
    if(parts.has('split')){
      await page.evaluate(()=>{const m=mid();window.view=()=>({eye:[m[0]-1,m[1]-9,Math.min(29,m[2]+3)],at:m,fov:55});});await step(20);await shot('split-0');await body([-8,0,.3],[14,0,0]);
      for(let k=1;k<=8;k++){await step(8);await shot(`split-${k}`);}
      for(let k=9;k<=11;k++){await step(100);await shot(`split-${k}`);}
    }
    if(parts.has('dive')){
      // From 40 m, a camera falling beside him.
      await page.evaluate(()=>{const c=shoal.home.centre_m;fall(c[0]-6,c[1]-20,70,[0,5,3]);window.view=()=>{const s=tumbler.navigation.state;return {eye:[s.x+4.6,s.y+.5,Math.max(s.z,12)+.5],at:[s.x,s.y,s.z+.5],fov:45};};});
      const log=[];for(let k=0;k<150;k++){await step(1);const s=await page.evaluate(()=>{const s=tumbler.navigation.state;return [s.mode??'air',s.swimPhase??'',+s.z.toFixed(1),+(s.vz??0).toFixed(1),+Math.hypot(s.vx??0,s.vy??0).toFixed(1)];});log.push(s);if(k%6===5)await shot(`dive-${String(k+1).padStart(3,'0')}`);}
      report.log.push(...log.filter((_,k)=>k%6===5));
      await page.evaluate(()=>{const s=tumbler.navigation.state;window.swimOn=setInterval;window.view=()=>({eye:[s.x,s.y,s.z],at:[s.x+1,s.y,s.z]});});
    }
    if(parts.has('catch')){
      report.hunt=[];await page.evaluate(()=>{window.events=[];tumbler.ecology.hunt.onEvent=e=>events.push(e);const m=mid();window.view=()=>{const s=tumbler.navigation.state;return {eye:[s.x+.6,s.y-2.6,s.z+.9],at:[s.x+.35,s.y,s.z+.6],fov:48};};});
      await body([-7,0,0],[11,0,0]);for(let k=0;k<6;k++){await step(12);await shot(`catch-${k}`);report.hunt.push(await page.evaluate(()=>({caught:!!tumbler.ecology.hunt.caught,struggle:+tumbler.ecology.hunt.struggle.toFixed(2)})));}
      // A big one, put in his way.
      await page.evaluate(()=>{const h=tumbler.ecology.hunt;window.big=1;});
      await page.evaluate(()=>{const h=tumbler.ecology.hunt,f=h.fish.filter(f=>f.slot!==undefined)[0];h.take(Object.assign(f,{size:.9}));});
      for(let k=0;k<8;k++){for(let i=0;i<12;i++){await page.evaluate(()=>{const s=tumbler.navigation.state;if(s.z<29.2)Object.assign(s,{vx:1,vz:2.6,swimPhase:'dive'});__step(20);});}await shot(`carry-${k}`);}report.events=await page.evaluate(()=>events);
    }
    if(parts.has('timing'))report.timing=await page.evaluate(()=>{const e=tumbler.ecology,m=mid();window.view=()=>({eye:[m[0]-8,m[1],m[2]],at:m});for(let k=0;k<5;k++)__step(16);const ms=[],up=e.update;e.update=(...a)=>{const t=performance.now();up(...a);ms.push(performance.now()-t);};for(let k=0;k<200;k++)__step(16);e.update=up;ms.sort((a,b)=>a-b);const c=tumbler.renderer.info.render;return {ecology_ms:ms[100],p95:ms[190],fish:e.hunt.fish.length};});
  }catch(e){report.errors.push(String(e.stack||e));console.log(e);}
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report).slice(0,3500));
  clearTimeout(deadline);await Promise.race([browser.close(),new Promise(r=>setTimeout(r,5000))]);process.exit(report.errors.length?1:0);
})();
