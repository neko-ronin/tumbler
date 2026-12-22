/** Matched bark stills from the tree LOD lab: every species, every game LOD, fixed views, golden light.
 * NODE_PATH=<existing node_modules> node client/web/tools/review-bark.cjs <label>
 * TUMBLER_REVIEW_URL selects the server (default 8199); output/playwright/bark/<label>/<species>-<pose>-lod<N>.png
 * Heading 229 faces the golden sun, 49 the shaded side. Zoom is relative to the whole tree's height.
 */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const label=process.argv[2]||'candidate',out=path.resolve('output/playwright/bark',label);fs.mkdirSync(out,{recursive:true});
const species=(process.env.BARK_SPECIES||'giant,redwood,pine,fir,village').split(',');
// BARK_SET=close: a far-to-macro sweep on LOD 0 by metres per pixel at eye height (in game, 1080p at 60 degrees: about
// distance x 0.00107), to judge the close detail fading in. Sun side 229, shade side 49.
const sets={lods:{base:[229,4,14,.04],trunk:[229,6,7,.22],shade:[49,4,14,.04],whole:[32,8,1,.5]},
 close:Object.fromEntries([['m20',.02],['m8',.008],['m4',.004],['m2',.002],['m1',.001],['m05',.0005]].flatMap(([n,mpp])=>[[n,[229,4,0,0,mpp,1.6]],[n+'s',[49,4,0,0,mpp,1.6]]]))};
const poses=sets[process.env.BARK_SET||'lods'],lods=process.env.BARK_SET==='close'?1:4;
(async()=>{
 const browser=await chromium.launch({headless:false,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
 const page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:1}),errors=[],hashes={};
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 // REVIEW_REV=<commit> renders that commit's client/web/src3d through today's server, so "before" needs no file swapping.
 if(process.env.REVIEW_REV)await page.route('**/client/web/src3d/*.js*',route=>{
  const file='client/web/src3d/'+path.basename(new URL(route.request().url()).pathname);
  const old=require('node:child_process').spawnSync('git',['show',process.env.REVIEW_REV+':'+file],{maxBuffer:1<<26});
  if(old.status!==0)throw Error(process.env.REVIEW_REV+' has no '+file);
  return route.fulfill({contentType:'text/javascript',body:old.stdout});});
 for(const kind of species){
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8199')+'/client/web/tree-lab/game-lods.html?species='+kind);
  await page.waitForFunction(()=>window.labReady,null,{timeout:180000});
  for(const [pose,view] of Object.entries(poses)){
   const shots=await page.evaluate(v=>{window.labView(...v);return [...document.querySelectorAll('#comparison canvas')].filter(c=>!c.closest('figure').hidden).map(c=>c.toDataURL('image/png'));},view);shots.length=Math.min(shots.length,lods);
   shots.forEach((url,i)=>{const bytes=Buffer.from(url.split(',')[1],'base64'),name=`${kind}-${pose}-lod${i}.png`;fs.writeFileSync(path.join(out,name),bytes);hashes[name]=crypto.createHash('sha256').update(bytes).digest('hex').slice(0,12);});
  }
  console.log(kind,'done');
 }
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({label,url:process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8199',poses,errors,hashes},null,1));
 console.log(errors.length?errors:'no page errors');await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
