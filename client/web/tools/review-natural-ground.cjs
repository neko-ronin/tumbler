/** Matched stills for the natural-ground pass (docs/reviews/natural-ground-2026-12-15).
 * NODE_PATH=<existing node_modules> node client/web/tools/review-natural-ground.cjs <label> [pose,...]
 * TUMBLER_REVIEW_URL selects the server (default 8170). Clock pinned, HUD hidden, golden light.
 * output/playwright/natural-ground/<label>-<pose>.png and <label>.json
 */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const label=process.argv[2]||'candidate',only=process.argv[3]?.split(','),out=path.resolve('output/playwright/natural-ground');
fs.mkdirSync(out,{recursive:true});
// [east, north, eye above ground, target east, target north, target lift]
const poses={
 clearing:[-1200,550,1.6,-1120,650,1],
 hillside:[950,800,1.6,1080,1000,0],
 floor:[-1200,550,14,-500,250,0],
 open:[0,-1024,1.6,0,-500,0],
 openHigh:[0,-1024,25,300,-300,0],
 aerial:[-400,300,850,100,1500,0],
 massif:[700,1050,220,-380,1700,40],
 valley:[300,-1500,60,-200,-500,0],
 erratic:[-63.7,-1024.2,1.6,-70.7,-1018.2,1],
};
const deadline=setTimeout(()=>{console.error('deadline');process.exit(2);},420000);
(async()=>{
 const browser=await chromium.launch({headless:false,executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1}),report={label,errors:[],views:{}};
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 await page.addInitScript(dump=>{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[]});window.DUMP_COVER=dump;},!!process.env.DUMP_COVER);
 if(process.env.CLOCK)await page.addInitScript(t=>{window.REVIEW_CLOCK=t;},+process.env.CLOCK);  // the pinned clock's second, to prove what moves
 // REVIEW_REV=<commit> serves that commit's client and shared code through this server: a matched baseline.
 if(process.env.REVIEW_REV){
  // No shell: the revision is verified as a commit and every argument is passed as-is.
  const git=(...a)=>require('node:child_process').execFileSync('git',a,{maxBuffer:1<<28});
  const rev=git('rev-parse','--verify','--end-of-options',process.env.REVIEW_REV+'^{commit}').toString().trim();
  const changed=git('diff','--name-only','-z','--diff-filter=a',rev,'--','client/web','shared').toString().split('\0').filter(f=>f&&!/\/(tests|tools)\//.test(f));
  report.rev=rev;report.revFiles=changed;
  for(const file of changed){
   const body=git('show',`${rev}:${file}`),type={js:'text/javascript',mjs:'text/javascript',json:'application/json',html:'text/html'}[file.split('.').pop()];
   await page.route(`**/${file}*`,route=>route.fulfill({body,...(type?{contentType:type}:{})}));
  }
 }
 try{
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html');
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
  report.setup=await page.evaluate(async()=>{
   const t=tumbler,{style}=await import('./src3d/style.js');
   document.getElementById('adaptive').checked=false;t.navigation.update=()=>{};t.controls.enabled=false;
   t.flightRig.group.visible=false;t.character.object.visible=false;Object.defineProperty(style.time,'value',{get:()=>window.REVIEW_CLOCK??40,set:()=>{}});
   const hud=document.createElement('style');hud.textContent='[class^=tag-],[class*=" tag-"],#version,#fps-readout,.ui-switch,.folk-label,.tumble-label{display:none!important}';document.head.appendChild(hud);
   const g=t.ground;
   window.groundReview={aim(x,y,eye,tx,ty,lift=0){const h=g.height(x,y)??0;t.camera.position.set(x,h+eye,-y);t.camera.lookAt(tx,(g.height(tx,ty)??0)+lift,-ty);t.camera.fov=62;t.camera.updateProjectionMatrix();t.camera.updateMatrixWorld();t.forest.update(t.camera);t.terrain?.update(t.camera,900);}};
   const {soilCoverAt}=await import('./src3d/meadow-shading.js');let bench=performance.now(),acc=0;
   if(soilCoverAt)for(let i=0;i<100000;i++){const x=-1500+(i%317)*9.3,y=-1500+Math.floor(i/317)*9.3;acc+=soilCoverAt(x,y,(a,b)=>g.height(a,b)??0,300);}
   const soilUsPerCall=soilCoverAt?(performance.now()-bench)/100:null;
   const c=style.cover.value.image,grid=style.coverGrid.value;let red=null;
   if(window.DUMP_COVER){const n=c.width,cv=document.createElement('canvas');cv.width=cv.height=n;const ctx=cv.getContext('2d'),img=ctx.createImageData(n,n);
    for(let r=0;r<n;r++)for(let q=0;q<n;q++){const i=(r*n+q)*4,o=((n-1-r)*n+q)*4;img.data[o]=img.data[o+1]=img.data[o+2]=c.data[i];img.data[o+3]=255;}ctx.putImageData(img,0,0);red=cv.toDataURL();}
   let sum=0,cells=0;for(let i=0;i<c.data.length;i+=4)if(c.data[i]){sum+=c.data[i];cells++;}
   return {soilUsPerCall,cover:{...c.userData,...style.cover.value.userData},rocks:{...t.ecology.rocks?.stats,levels:undefined},kinds:Object.entries(t.placement?.instances?.reduce?.((m,i)=>(m[i.kind]=(m[i.kind]||0)+1,m),{})??{}),grass:t.meadow.stats.patches,coverCells:cells,coverMean:sum/Math.max(1,cells)/255,grid:[grid.x,grid.y,grid.z,grid.w],red};
  });
  // REVIEW_EVAL: a page expression run after setup, e.g. a layer switch for a matched pair.
  if(process.env.REVIEW_EVAL)report.eval=await page.evaluate(src=>(0,eval)(src),process.env.REVIEW_EVAL);
  if(report.setup.red){fs.writeFileSync(`${out}/${label}-cover.png`,Buffer.from(report.setup.red.split(',')[1],'base64'));delete report.setup.red;}
  // A close look at the lone erratic nearest the open meadow, from 9 m off, eye height.
  const erratic=(report.setup.cover.erratics??[]).sort((a,b)=>Math.hypot(a[0],a[1]+1024)-Math.hypot(b[0],b[1]+1024))[0];
  fs.writeFileSync(`${out}/${label}-erratics.json`,JSON.stringify(report.setup.cover.erratics??[]));report.setup.cover.erratics=report.setup.cover.erratics?.length;
  // A stone site (moraine.js) nearest the open meadow, from 12 m off at eye height, and the same from 30 m up.
  // SITE=x,y frames that spot instead, e.g. to shoot an older build that has no sites.
  const site=process.env.SITE?process.env.SITE.split(',').map(Number):(report.setup.cover.stoneSites?.sites??[]).sort((a,b)=>Math.hypot(a[0],a[1]+1024)-Math.hypot(b[0],b[1]+1024))[0];
  if(site){poses.site=[site[0]+10,site[1]-7,1.6,site[0],site[1],1.2];poses.siteHigh=[site[0]+28,site[1]-30,30,site[0],site[1],0];report.site=site;}
  // AIM="name:x,y,eye,tx,ty,lift;..." adds free poses.
  for(const a of (process.env.AIM||'').split(';').filter(Boolean)){const [name,at]=a.includes(':')?a.split(':'):['aim',a];poses[name]=at.split(',').map(Number);}
  // 'plant' stands 9 m off the ledge pine (mountain-plants.js) nearest PLANT=x,y (default by the 780,1700 talus), on its downhill side.
  const pine=await page.evaluate(([px,py])=>{let best=null;tumbler.scene?.traverse?.(o=>{if(!/^mountain_plants_pine.*_1$/.test(o.name))return;const a=o.instanceMatrix.array;for(let i=0;i<o.count;i++){const x=a[i*16+12],y=-a[i*16+14],d=Math.hypot(x-px,y-py);if(!best||d<best.d)best={d,x,y};}});
   if(!best)return null;const h=(x,y)=>tumbler.ground.height(x,y),gx=h(best.x+2,best.y)-h(best.x-2,best.y),gy=h(best.x,best.y+2)-h(best.x,best.y-2),g=Math.hypot(gx,gy)||1;return [best.x-gx/g*9-gy/g*5,best.y-gy/g*9+gx/g*5,9,best.x,best.y,2];},(process.env.PLANT||'780,1700').split(',').map(Number));
  if(pine)poses.plant=pine;
  if(report.setup.cover.stoneSites)fs.writeFileSync(`${out}/${label}-sites.json`,JSON.stringify(report.setup.cover.stoneSites.sites));
  for(const [name,pose]of Object.entries(poses)){
   if(only&&!only.includes(name))continue;
   await page.evaluate(p=>groundReview.aim(...p),pose);await page.waitForTimeout(1800);
   await page.screenshot({path:`${out}/${label}-${name}.png`});
   report.views[name]=await page.evaluate(()=>({calls:tumbler.renderer.info.render.calls,triangles:tumbler.renderer.info.render.triangles}));
  }
  // TIMING=1: frames the game's own loop presents over 6 s in each timed view (adaptive quality off).
  if(process.env.TIMING){report.timing={};
   for(const name of ['open','openHigh','valley','erratic']){
    await page.evaluate(p=>groundReview.aim(...p),poses[name]);await page.waitForTimeout(2500);
    report.timing[name]=await page.evaluate(async()=>{const m=tumbler.metrics,f0=m.frame;m.framesMs.length=0;await new Promise(r=>setTimeout(r,6000));
     const a=[...m.framesMs].sort((x,y)=>x-y);return {frames:m.frame-f0,p50:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],triangles:tumbler.renderer.info.render.triangles,calls:tumbler.renderer.info.render.calls};});
   }}
  report.programFailures=await page.evaluate(()=>tumbler.renderer.info.programs.filter(p=>p.diagnostics?.runnable===false).length);
 }catch(e){report.errors.push(String(e));}
 finally{
  if(!Object.keys(report.views).length)report.empty='no views captured';
  fs.writeFileSync(`${out}/${label}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify({label,errors:report.errors,views:Object.keys(report.views),programFailures:report.programFailures}));
  clearTimeout(deadline);await Promise.race([browser.close(),new Promise(r=>setTimeout(r,8000))]);process.exit(report.errors.length||report.empty?1:0);
 }
})();
