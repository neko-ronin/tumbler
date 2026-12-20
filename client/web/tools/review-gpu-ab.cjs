/** GPU time per frame, variants cycled inside one page load (natural-ground round 19, 2026-12-17).
 * Frame counts across page loads drift with the fanless M2 Air's heat (the same build measured 247 and
 * 188 frames an hour apart); cycling variants in place makes heat hit all of them alike.
 * NODE_PATH=<existing node_modules> CHROME_PATH=<chromium> node client/web/tools/review-gpu-ab.cjs
 *  TUMBLER_REVIEW_URL  server (default http://127.0.0.1:8170)
 *  VARIANTS  JSON {name: page expression}; each runs after the previous variant's undo list (window.reset_) is
 *            emptied, so a variant pushes its own undo, e.g. {"base":"0","base2":"0","off":"...;reset_.push(()=>...)"}.
 *            Keep a duplicate baseline: it is the noise check.
 *  POSES  JSON {name:{eye:[east,north,metres up],look:[the same]}}, for views other than the three usual ones.
 *  ROUNDS (5), WIN ms per sample (2500).
 * Prints, per pose, the median GPU ms per frame of each variant and its change from the first.
 * Timing uses EXT_disjoint_timer_query_webgl2: one query spans everything between two animation frames.
 */
const {chromium}=require('playwright');
const variants=JSON.parse(process.env.VARIANTS||'{"base":"0","base2":"0"}'),rounds=+(process.env.ROUNDS||5),win=+(process.env.WIN||2500);
const poses=process.env.POSES?JSON.parse(process.env.POSES):{meadowLow:{eye:[0,800,2],look:[0,1800,60]},edgeEast:{eye:[1800,0,2],look:[4000,0,40]},landing40:{eye:[600,-250,40],look:[0,1500,100]}};
setTimeout(()=>{console.error('review-gpu-ab: no result after 15 minutes');process.exit(3);},900000).unref();
(async()=>{
 const browser=await chromium.launch({headless:false,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[]}));
 await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html');
 await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
 const ok=await page.evaluate(()=>{
  const a=document.getElementById('adaptive');if(a)a.checked=false;
  window.reset_=[];
  const gl=tumbler.renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');if(!ext)return false;
  window.gpu_=ms=>new Promise(res=>{const open=[],times=[];let q=null,over=false;const end=performance.now()+ms;
   // If frames stop (the window stopped presenting), give up after the window plus 5 s: a missing reading, not a hang.
   const done=v=>{if(!over){over=true;res(v);}};setTimeout(()=>done(NaN),ms+5000);
   const poll=()=>{while(open.length&&gl.getQueryParameter(open[0],gl.QUERY_RESULT_AVAILABLE)){const r=open.shift();if(!gl.getParameter(ext.GPU_DISJOINT_EXT))times.push(gl.getQueryParameter(r,gl.QUERY_RESULT)/1e6);gl.deleteQuery(r);}};
   const tick=now=>{if(over)return;if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);open.push(q);q=null;}poll();
    if(now<end){q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);requestAnimationFrame(tick);}
    else{
     // Results can stop arriving (a hidden window stops presenting): wait 3 s at most, then use what came back.
     const until=performance.now()+3000;
     const fin=()=>{poll();if(open.length&&performance.now()<until)return setTimeout(fin,20);times.sort((a,b)=>a-b);done(times.length?times[times.length>>1]:NaN);};fin();}};
   requestAnimationFrame(tick);});
  return true;});
 if(!ok){console.error('EXT_disjoint_timer_query_webgl2 is not available');await browser.close();process.exit(2);}
 await page.waitForTimeout(8000);
 await page.evaluate(()=>{const t=tumbler;t.navigation.select('orbit');t.navigation.update=()=>{};t.controls.enabled=false;t.setLight?.('golden');});
 const out={};
 for(const [name,p] of Object.entries(poses)){
  await page.evaluate(p=>{const t=tumbler,g=(e,n)=>t.ground.height(e,n)??0;t.camera.position.set(p.eye[0],g(p.eye[0],p.eye[1])+p.eye[2],-p.eye[1]);t.controls.target.set(p.look[0],g(p.look[0],p.look[1])+p.look[2],-p.look[1]);t.camera.lookAt(t.controls.target);t.camera.updateMatrixWorld();},p);
  await page.waitForTimeout(3000);out[name]={};
  for(let r=0;r<rounds;r++)for(const [v,src] of Object.entries(variants)){
   await page.evaluate(src=>{for(const f of window.reset_.splice(0))f();(0,eval)(src);},src);
   await page.waitForTimeout(600);
   (out[name][v]??=[]).push(await page.evaluate(ms=>gpu_(ms),win));
  }
  await page.evaluate(()=>{for(const f of window.reset_.splice(0))f();});
 }
 const med=a=>{a=a.filter(Number.isFinite).sort((x,y)=>x-y);return a.length?a[a.length>>1]:NaN;};
 for(const [pose,vs] of Object.entries(out)){const base=med(vs[Object.keys(vs)[0]]);console.log(pose,Object.entries(vs).map(([v,a])=>`${v} ${med(a).toFixed(2)}ms (${((med(a)/base-1)*100).toFixed(0)}%) n=${a.filter(Number.isFinite).length}/${a.length}`).join(' | '));}
 if(errors.length)console.log('errors',errors.slice(0,3));
 await Promise.race([browser.close(),new Promise(r=>setTimeout(r,4000))]);process.exit(errors.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
