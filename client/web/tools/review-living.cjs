/** Matched stills for the living air and water review (docs/reviews/living-air-water-2026-12-22).
 * NODE_PATH=<existing node_modules> CHROME_PATH=<chromium> node client/web/tools/review-living.cjs <label> [pose,pose,...]
 * TUMBLER_REVIEW_URL selects the server (default 8171); writes output/playwright/living/<label>-<pose>.png and <label>.json.
 * Eyes and targets are scene metres (x east, y up, z = -north); y written as 'g+2' stands that far over the ground.
 * LIVING_LIGHT overrides the hour; LIVING_EVAL runs a page expression before the first view; LIVING_FRAMES=n adds n
 * stills LIVING_STEP seconds (default .5) apart; LIVING_PACE=<ms> also counts the frames the page presents.
 */
const {chromium}=require('playwright'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const label=process.argv[2]||'candidate',out=path.resolve('output/playwright/living');fs.mkdirSync(out,{recursive:true});
const poses={
 // Fog: from far above, over the valley, among trunks, at the cliff the falls come over, along the shore.
 fogHigh:{eye:[-1700,1150,1500],target:[-250,60,-250],light:'fog'},
 fogTop:{eye:[-300,900,200],target:[-380,30,-150],light:'fog'},
 fogAerial:{eye:[-150,260,150],target:[-850,60,-650],light:'fog'},
 fogCliff:{eye:[-380,38,-250],target:[-390,110,-860],light:'fog'},
 fogBrow:{eye:[-900,330,-200],target:[-390,130,-900],light:'fog'},
 fogTrees:{eye:[-690,'g+1.7',-402],target:[-770,'g+8',-520],light:'fog'},
 fogShore:{eye:[-349,'g+1.8',217],target:[-420,36,-100],light:'fog'},
 fogStand:{stand:[-700,450],light:'fog'},
 duskShore:{eye:[-349,'g+1.8',217],target:[-420,36,-100],light:'bluehour'},
 dayShore:{eye:[-349,'g+1.8',217],target:[-420,36,-100],light:'golden'},
 // Water: the lake from the shore and the air, and what a diver sees on the way down and under.
 lakeLow:{eye:[-353,32.2,202],target:[-372,29.6,140],light:'golden'},
 lakeWide:{eye:[-700,40,80],target:[400,30,-150],light:'day'},
 lakeDiver:{eye:[-372,75,0],target:[-378,30,-24],light:'golden'},
 lakeAir:{eye:[-900,380,300],target:[-390,30,-200],light:'golden'},
 underShelf:{eye:[-372,27,80],target:[-375,14,-60],light:'golden'},
 underDeep:{eye:[-378,14,-150],target:[-480,12,-160],light:'day'},
 underUp:{eye:[-372,22,0],target:[-372,40,12],light:'day'},
 underTrout:{eye:[-372,22,10],target:[-350,19,2],light:'day'},
 underWeed:{eye:[-400,27,150],target:[-418,25.8,140],light:'golden'},
};
if(process.env.LIVING_POSES)Object.assign(poses,JSON.parse(process.env.LIVING_POSES));
const only=process.argv[3]?process.argv[3].split(','):Object.keys(poses);
const report={label,load1m:os.loadavg()[0],views:{},errors:[]},write=()=>fs.writeFileSync(`${out}/${label}.json`,JSON.stringify(report,null,1));
setTimeout(()=>{console.error('review-living: deadline');write();process.exit(3);},+(process.env.LIVING_DEADLINE||540)*1000).unref();
(async()=>{
 let browser;
 try{
  browser=await chromium.launch({headless:process.env.HEADED!=='1',...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),
   args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')report.errors.push(m.text().slice(0,1500));});
  await page.addInitScript(()=>Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[]}));
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8171')+'/client/web/scene.html'+(process.env.REVIEW_QUERY||''));
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
  await page.evaluate(async()=>{
   const t=tumbler,{style}=await import('./src3d/style.js');window.reviewStyle=style;t.navigation.select('orbit');
   const adaptive=document.getElementById('adaptive');if(adaptive)adaptive.checked=false;
   t.navigation.update=()=>{};t.controls.enabled=false;t.flightRig.group.visible=false;t.character.object.visible=false;
   let real=40;window.clock={held:40};Object.defineProperty(style.time,'value',{get:()=>clock.held??real,set:v=>{real=v;}});
   const css=document.createElement('style');css.textContent='body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}';document.head.append(css);
   const g=(x,z)=>t.ground.height(x,-z)??30,at=([x,y,z])=>[x,typeof y==='string'?g(x,z)+ +y.slice(2):y,z];
   window.aim=p=>{
    if(p.light!==window.lightNow){t.setLight(p.light);window.lightNow=p.light;}
    if(p.stand){let best=-1;const [cx,cy]=p.stand;for(let dx=-600;dx<=600;dx+=30)for(let dy=-600;dy<=600;dy+=30){const x=cx+dx,y=cy+dy,c=t.forestSoil.sample(x,y)??0,h=g(x,-y);if(c>best&&h>33&&!t.walkHeight.waterAt?.(x,y)){best=c;p.eye=[x,h+1.8,-y];}}
     const s=style.sun.value;p.target=[p.eye[0]+s.x*50,p.eye[1]+10,p.eye[2]+s.z*50];}
    t.camera.position.fromArray(at(p.eye));t.camera.lookAt(...at(p.target));t.controls.setTarget?.(...at(p.target));t.camera.fov=p.fov??62;t.camera.updateProjectionMatrix();t.camera.updateMatrixWorld();t.forest.update(t.camera,t.camera.position);};
   window.pace=async ms=>{const held=clock.held;clock.held=null;const gaps=[];let last=performance.now();const end=last+ms;
    await new Promise(done=>{const tick=now=>{gaps.push(now-last);last=now;now<end?requestAnimationFrame(tick):done();};requestAnimationFrame(tick);});
    clock.held=held;gaps.sort((a,b)=>a-b);return {fps:+(1000*gaps.length/gaps.reduce((a,b)=>a+b,0)).toFixed(1),median:+gaps[gaps.length>>1].toFixed(1),p95:+gaps[Math.floor(gaps.length*.95)].toFixed(1)};};
  });
  if(process.env.LIVING_EVAL)report.eval=await page.evaluate(process.env.LIVING_EVAL);
  for(const name of only){
   const p={...poses[name],...(process.env.LIVING_LIGHT?{light:process.env.LIVING_LIGHT}:{})};
   await page.evaluate(p=>{window.aim(p);},p);await page.waitForTimeout(+(process.env.LIVING_WAIT||3000));
   if(p.eval)await page.evaluate(p.eval);
   await page.screenshot({path:`${out}/${label}-${name}.png`});const view=report.views[name]={light:p.light};
   for(let f=1;f<=+(process.env.LIVING_FRAMES||0);f++){await page.evaluate(([f,s])=>{clock.held=40+f*s;},[f,+(process.env.LIVING_STEP||.5)]);await page.waitForTimeout(250);await page.screenshot({path:`${out}/${label}-${name}-f${f}.png`});}
   await page.evaluate(()=>{clock.held=40;});
   if(process.env.LIVING_PACE)view.pace=await page.evaluate(ms=>window.pace(ms),+process.env.LIVING_PACE);
   write();
  }
 }catch(e){report.errors.push(String(e));}
 write();console.log(JSON.stringify({label,views:Object.keys(report.views).length,pace:Object.fromEntries(Object.entries(report.views).map(([k,v])=>[k,v.pace])),eval:report.eval,errors:[...new Set(report.errors)].slice(0,6)}));
 await Promise.race([browser?.close(),new Promise(r=>setTimeout(r,8000))]);process.exit(Object.keys(report.views).length?0:1);
})();
