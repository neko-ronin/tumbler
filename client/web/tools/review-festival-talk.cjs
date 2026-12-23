// Who is speaking at the festival, close up: opens the festival's saved game, waits for its guests to talk and
// photographs three moments of each line.  node client/web/tools/review-festival-talk.cjs <out> [lines]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const out=path.resolve(process.argv[2]||'output/festival-talk'),want=+(process.argv[3]||4);fs.mkdirSync(out,{recursive:true});
setTimeout(()=>{console.error('deadline');process.exit(3);},8*60e3).unref();
(async()=>{
  const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--use-angle=metal','--enable-gpu']}),report={errors:[],lines:[]};
  try{
    const page=await b.newPage({viewport:{width:960,height:600}});page.on('pageerror',e=>report.errors.push(e.message));
    await page.addInitScript(s=>{Object.defineProperty(navigator,'webdriver',{get:()=>false});localStorage.setItem('tumbler.ui-mode','player');localStorage.setItem('tumbler.save',s);},
      fs.readFileSync(path.resolve(__dirname,'../../../docs/reviews/festival-arena-2026-12-20/reel/save.json'),'utf8'));
    await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8171')+'/client/web/scene.html');
    await page.waitForFunction(()=>window.tumbler?.startup.rendered,null,{timeout:200000});await page.click('#loading-begin');
    await page.waitForFunction(()=>tumbler.arena?.intro,null,{timeout:90000});await page.keyboard.press('Space');
    await page.waitForFunction(()=>!tumbler.arena.intro&&!tumbler.arena.busy,null,{timeout:30000});
    await page.addStyleTag({content:'body *:not(#canvas):not(:has(#canvas)){visibility:hidden!important}'});
    await page.evaluate(()=>{const cp=tumbler.cloudPass,draw=cp.render.bind(cp),cam=tumbler.camera;window.who=null;
      window.speaker=()=>{const w=tumbler.folkLayer.api.world,seen=window.seen??=new Set();for(const c of w.cats){const s=c.said;if(s&&w.time-s.at<.25&&!seen.has(c.id+s.text)){seen.add(c.id+s.text);return {id:c.id,text:s.text,at:s.at,lead:s.lead,now:w.time};}}return null;};
      cp.render=(...a)=>{const c=who&&tumbler.folkLayer.api.world.cats.find(c=>c.id===who);if(c){const s=c.body.state;cam.position.set(s.x+Math.cos(c.body.facing+(c.body.headYaw??0)+.12)*1.25,s.z+1.4,-(s.y+Math.sin(c.body.facing+.12)*1.25));cam.lookAt(s.x,s.z+1.2,-s.y);cam.updateMatrixWorld();}return draw(...a);};});
    for(let n=0,t=0;n<want&&t<4000;t++){const s=await page.evaluate(()=>{const s=speaker();if(s){who=s.id;const c=tumbler.folkLayer.api.world.cats.find(c=>c.id===who),q=c.body.state,a=c.body.facing-.9;tumbler.navigation.placeOnFoot(q.x+2.2*Math.cos(a),q.y+2.2*Math.sin(a),a+Math.PI);}return s;});if(!s){await page.waitForTimeout(40);continue;}
      report.lines.push(s);for(let k=0;k<6;k++){await page.waitForTimeout(60);await page.screenshot({path:path.join(out,`talk-${n}-${k}.png`)});}n++;}
  }catch(e){report.errors.push(String(e).slice(0,400));}
  console.log(JSON.stringify(report));b.close();setTimeout(()=>process.exit(0),800);
})();
