/** Matched stills of the winter world (S2 Lane D) against summer, same poses, same frozen clock.
 * NODE_PATH=<existing node_modules> CHROME_PATH=<chromium> node client/web/tools/review-winter.cjs <label> [winter=0|1]
 * TUMBLER_REVIEW_URL picks the server (default 8191); REVIEW_REV=<commit> renders that commit's client through it;
 * REVIEW_LIGHTS=golden,day,dusk (default golden); REVIEW_POSES=a,b limits the poses.
 * REVIEW_BEFORE: a page expression run once before the stills (e.g. swap a material to see if it draws).
 * REVIEW_PROBE: a page expression recorded with each view (debugging what a still can't show).
 * Writes <REVIEW_OUT or output/playwright/winter>/<label>-<light>-<pose>.png and <label>.json (errors, draw calls).
 */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const label=process.argv[2]||'candidate',winter=process.argv[3]??'1',out=path.resolve(process.env.REVIEW_OUT||'output/playwright/winter');
fs.mkdirSync(out,{recursive:true});
// [east, north, metres above sea] for the eye and the point looked at.
const allPoses={
 festival:{eye:[-668,-292,37.5],look:[-668,150,30]},          // the proposed festival spot, over the lake
 fromIce:{eye:[-640,-130,32],look:[-668,-268,34]},            // back from the ice to the spot (D3 acceptance)
 hollis:{eye:[-452,-286,44],look:[-484,-316,37]},             // a roof up close
 pathIn:{eye:[-600,-309.5,36],look:[-640,-285,37]},               // walking in from hollis's side (D3 acceptance)
 ring:{eye:[-655.5,-275.2,36],look:[-672,-263,38]},             // the bonfire, the canopy and the pine
 ume:{eye:[-236,-588,46],look:[-268,-620,39]},
 lakeAerial:{eye:[-300,-760,240],look:[-300,300,30]},
 falls:{eye:[-430,560,48],look:[-390,850,80]},                // the falls from out on the lake
 snowClose:{eye:[-645,-290,35.8],look:[-656,-279,33.6]},      // the blanket at a cat's eye height
 shore:{eye:[-690,-262,36],look:[-702,-222,30]},             // the lake's edge, where summer plants were left over
 stalls:{eye:[-642.5,-284.8,36],look:[-644.6,-277.5,35.9]},        // a street stall from across the street
 toIce:{eye:[-668.8,-257,36],look:[-668.8,-226,32.6]},          // the lake gate and the lantern path down to the ice
 gate:{eye:[-614,-301,36],look:[-640,-285,37.4]},                 // coming up to the gate
 street:{eye:[-632.5,-289.6,36],look:[-660,-273,36.6]},           // just inside it, down the street to the fire
 pyramid:{eye:[-682.9,-268.6,36],look:[-686.5,-260.5,39]},        // the pyramid from beside the fire
 rink:{eye:[-668.5,-233,33.2],look:[-668,-202,31]},               // the rink from the shore
 tents:{eye:[-664,-293,36],look:[-667,-305,35.4]},                // the guests' tents
 fair:{eye:[-606,-304,54],look:[-672,-264,34]},               // the whole festival from above the way in
 rinkIn:{eye:[-668,-207,32.2],look:[-668,-170,32.5]},
 rinkSpeed:{eye:[-712,-176,32],look:[-640,-172,32]},
 sculpture:{eye:[-659,-181,32],look:[-668,-170,33.5]},
 rinkAir:{eye:[-640,-262,66],look:[-668,-170,30]},
 band:{eye:[-660.5,-280.5,35.8],look:[-662.8,-289,36]},
 hut:{eye:[-667.5,-236,33.2],look:[-677,-230,32]},
 prints:{eye:[-646,-281,36],look:[-655,-276.5,33.5]},
 valley:{eye:[600,-900,120],look:[300,1700,900]},
 forest:{eye:[-640,380,48],look:[-710,450,60]},
};
const want=process.env.REVIEW_POSES?.split(','),poses=Object.fromEntries(Object.entries(allPoses).filter(([k])=>!want||want.includes(k)));
const lights=(process.env.REVIEW_LIGHTS||'golden').split(',');
(async()=>{
 setTimeout(()=>{console.error('review-winter: no result after twelve minutes');process.exit(3);},720000).unref();
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1}),report={label,winter,views:{},errors:[]};
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 await page.addInitScript(()=>Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[]}));
 if(process.env.REVIEW_REV){
  const git=(...args)=>require('node:child_process').execFileSync('git',args,{maxBuffer:1<<28});
  const changed=git('diff','--name-only','--diff-filter=a',process.env.REVIEW_REV,'--','client/web','shared').toString().split('\n').filter(f=>f&&!/^client\/web\/(tests|tools)\/|^shared\/tests\//.test(f));
  report.revFiles=changed;
  for(const file of changed){
   const body=git('show',`${process.env.REVIEW_REV}:${file}`),type={js:'text/javascript',json:'application/json',html:'text/html'}[file.split('.').pop()];
   await page.route(url=>url.pathname.endsWith('/'+file),route=>route.fulfill({body,...(type?{contentType:type}:{})}));
  }
 }
 try{
  await page.goto(`${process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8191'}/client/web/scene.html?winter=${winter}`);
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:300000});
  report.winterOn=await page.evaluate(()=>tumbler.winter?.on??null);
  // What is drawn, by group: where leftover summer things (grass, insects) live.
  report.groups=await page.evaluate(()=>{const count=o=>{let n=0;o.traverse(c=>{if(c.isMesh&&c.visible)n++;});return n;};
   const list=(o,depth)=>o.children.map(c=>({name:c.name||c.type,visible:c.visible,meshes:count(c),...(depth&&c.children.length&&c.children.length<40?{children:list(c,depth-1)}:{})}));
   return list(tumbler.scene,1);});
  await page.evaluate(async()=>{
   const t=tumbler,{style}=await import('./src3d/style.js');t.navigation.select('orbit');
   const adaptive=document.getElementById('adaptive');if(adaptive)adaptive.checked=false;
   t.navigation.update=()=>{};t.controls.enabled=false;document.querySelectorAll('.ui-switch').forEach(b=>b.style.display='none');t.flightRig.group.visible=false;t.character.object.visible=false;
   Object.defineProperty(style.time,'value',{get:()=>40,set:()=>{}});
   window.winterAim=(eye,look)=>{t.camera.position.set(eye[0],eye[2],-eye[1]);t.camera.lookAt(look[0],look[2],-look[1]);t.controls.target.set(eye[0],eye[2],-eye[1]).lerp(t.camera.position.clone().set(look[0],look[2],-look[1]),.4);/* the near shadow map follows it */t.camera.fov=62;t.camera.updateProjectionMatrix();t.camera.updateMatrixWorld();};
  });
  if(process.env.REVIEW_BEFORE)report.before=await page.evaluate(src=>(0,eval)(src),process.env.REVIEW_BEFORE);
  for(const light of lights){
   await page.evaluate(l=>{document.getElementById('light').value=l;document.getElementById('light').dispatchEvent(new Event('change'));},light);
   await page.waitForTimeout(1500);
   for(const [name,pose]of Object.entries(poses)){
    await page.evaluate(p=>winterAim(p.eye,p.look),pose);await page.waitForTimeout(2500);
    await page.screenshot({path:`${out}/${label}-${light}-${name}.png`});
    report.views[`${light}-${name}`]={...pose,...await page.evaluate(()=>({calls:tumbler.renderer.info.render.calls,triangles:tumbler.renderer.info.render.triangles}))};
    if(process.env.REVIEW_PROBE)report.views[`${light}-${name}`].probe=await page.evaluate(src=>(0,eval)(src),process.env.REVIEW_PROBE);
   }
  }
 }finally{
  fs.writeFileSync(`${out}/${label}.json`,JSON.stringify(report,null,1));await browser.close();
  console.log(JSON.stringify({label,winterOn:report.winterOn,errors:report.errors.slice(0,8),views:Object.keys(report.views).length}));
 }
})();
