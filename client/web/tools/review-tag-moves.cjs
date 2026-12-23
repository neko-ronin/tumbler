// Tag moves, frozen for review: each scenario stages a tag move between two players on open
// ground, pins the move's clock (move.t) and photographs it side-on at fixed moments, then
// optionally renders a 24 fps clip from frozen frames (deterministic, independent of frame rate).
// One "live" view per scenario lets the clock run, to show the on-screen indicators as played.
//
//   NODE_PATH=<playwright> CHROME_PATH=<chrome> node client/web/tools/review-tag-moves.cjs <out> [scenario ...]
//   env: TUMBLER_REVIEW_URL (default http://127.0.0.1:8193); REVIEW_CLIPS=1 for a 24 fps clip per scenario
//   (<scenario>/clip.mp4, via ffmpeg; frames deleted); REVIEW_REV=<commit> to play that commit's tag code (the
//   rules, moves, presentation and the files they changed) through today's server.
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const out=path.resolve(process.argv[2]||'output/tag-moves');fs.mkdirSync(out,{recursive:true});
const only=new Set(process.argv.slice(3));
const SCENARIOS=[
  {name:'cat-tap-ronin',tagger:'rowan',tagged:'player',kind:'tap',gap:2},
  {name:'ronin-tap-cat',tagger:'player',tagged:'rowan',kind:'tap',gap:2},
  {name:'ronin-pounce-cat',tagger:'player',tagged:'rowan',kind:'pounce',gap:2},
  {name:'cat-pounce-cat',tagger:'rowan',tagged:'kiri',kind:'pounce',gap:2},
  {name:'cat-bump-ronin',tagger:'rowan',tagged:'player',kind:'bump',gap:1.6},
  {name:'cat-tumble-ronin',tagger:'rowan',tagged:'player',kind:'tumble',gap:2},
  {name:'ronin-tumble-cat',tagger:'player',tagged:'rowan',kind:'tumble',gap:2},
  {name:'cat-tumble-cat',tagger:'rowan',tagged:'kiri',kind:'tumble',gap:2},
  {name:'kitten-bite-ronin',tagger:'pip',tagged:'player',kind:'head_bite',gap:2},
  {name:'kitten-bite-cat',tagger:'pip',tagged:'rowan',kind:'head_bite',gap:2},
].filter(s=>!only.size||only.has(s.name));
const MOMENTS=[.04,.14,.24,.34,.44,.54,.64,.74,.84,.96];
const deadline=setTimeout(()=>{console.error('deadline');process.exit(3);},20*60e3);
(async()=>{
  const report={url:null,errors:[],scenarios:{}};
  const browser=await chromium.launch({headless:false,executablePath:process.env.CHROME_PATH});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    if(process.env.REVIEW_REV){
      const repo=path.resolve(__dirname,'../../..'),rev=process.env.REVIEW_REV,git=a=>execFileSync('git',a,{cwd:repo});
      const changed=git(['diff','--name-only',rev,'--','client/web/src3d','shared/npc']).toString().split('\n').filter(Boolean);
      report.rev={rev,files:changed};
      const hashes={};
      for(const file of changed){
        let body;try{body=git(['show',`${rev}:${file}`]);}catch{continue;}
        hashes[file]=require('crypto').createHash('sha256').update(body).digest('hex');
        const type={js:'text/javascript',json:'application/json'}[file.split('.').pop()];
        await page.route(`**/${file}*`,route=>route.fulfill({body,...(type?{contentType:type}:{})}));
      }
      // The manifest vouches for every file it serves: vouch for the old ones instead, and only those.
      await page.route('**/client/web/data/viewer.json*',async route=>{
        const res=await route.fetch(),m=await res.json();
        for(const e of m.fetched??[])if(hashes[e.path])e.sha256=hashes[e.path];
        await route.fulfill({response:res,body:JSON.stringify(m),contentType:'application/json'});
      });
    }
    page.on('pageerror',e=>report.errors.push(e.message));
    report.url=(process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8193')+'/client/web/scene.html?ui=player';
    await page.goto(report.url);
    await page.waitForFunction(()=>document.body.classList.contains('ready'),null,{timeout:240000});
    await page.evaluate(()=>{
      const t=tumbler,w=t.folk.world,nav=t.navigation;
      // Open ground east of Juno's start, the same spot every run.
      const j=w.cats.find(k=>k.id==='juno').body.state;window.site=[j.x+30,j.y-10];
      nav.placeOnFoot(site[0],site[1],0);
      // The camera: fixed, side-on to the move, after the game has placed everything.
      // Pinned at render time: the game aims its camera after navigation, so only the last word holds.
      const render=t.renderer.render.bind(t.renderer);
      t.renderer.render=(scene,cam)=>{const a=window.aim;
        if(a&&cam===t.camera){cam.position.set(...a.eye);cam.lookAt(...a.at);cam.fov=a.fov??40;cam.updateProjectionMatrix();cam.updateMatrixWorld();}
        return render(scene,cam);};
      window.hideHud=on=>{let s=document.getElementById('review-hide');if(!s){s=document.createElement('style');s.id='review-hide';document.head.appendChild(s);}
        s.textContent=on?'.folk-label,.tag-status,.tag-notes,.tag-banner,.tag-flash,.tag-toasts,#help,.help,#controls,[class*=controls]{display:none!important}':'';};
      window.stage=(sc)=>{
        const ground=(x,y)=>t.ride.height(x,y);
        nav.placeOnFoot(site[0],site[1],0);const s=nav.state;  // placeOnFoot may replace the state object
        w.tag=null;
        for(const c of w.cats)if(c.activity==='chase'||c.tuckered){c.plan=[];c.step=null;c.activity=null;c.tuckered=null;}
        const put=(id,x,y,heading)=>{if(id==='player'){s.x=x;s.y=y;s.z=ground(x,y);s.heading=heading;return;}
          const c=w.cats.find(k=>k.id===id);c.controller='agent';c.plan=[];c.activity='chase';c.step={kind:'chase',activity:'chase'};
          c.body.mode='walk';c.body.state={...c.body.state,x,y,z:ground(x,y),heading,speed:0,vx:0,vy:0};};
        // Tagger west, tagged east, `gap` apart: the move runs east, the camera looks north.
        put(sc.tagger,site[0]-sc.gap/2,site[1],0);put(sc.tagged,site[0]+sc.gap/2,site[1],Math.PI);
        // Nobody else in shot: other cats near the site are sent 30 m off.
        for(const c of w.cats)if(![sc.tagger,sc.tagged].includes(c.id)&&Math.hypot(c.body.state.x-site[0],c.body.state.y-site[1])<14){
          c.controller='agent';c.plan=[];c.step=null;c.activity=null;const x=site[0]+30+2*w.cats.indexOf(c)%16,y=site[1]+20;c.body.state={...c.body.state,x,y,z:ground(x,y)};}
        // Between cats, he waits out of shot (not south: that is the lake, and its underwater blur).
        if(sc.tagger!=='player'&&sc.tagged!=='player')put('player',site[0]+28,site[1]-4,Math.PI/2);  // east, out of shot and dry
        const first=sc.tagger==='player'?sc.tagged:sc.tagger;
        t.folk.tag.start(w,w.cats.find(k=>k.id===first));
        const g=w.tag;g.nextJoin=1e12;g.until=w.time+6*60+25;g.count=null;
        for(const id of [sc.tagger,sc.tagged])if(id!=='player'&&!g.cats.includes(id))g.cats.push(id);
        g.it=sc.tagger;
        // The tumble carries the pair ~2.6 m east of the tagged one: framed on its whole run.
        const mid=[site[0]+(sc.kind==='tumble'?1.5:0),site[1]],z=ground(...mid);
        const back=sc.kind==='tumble'?8.5:5.5;
        window.aim={eye:[mid[0],z+2.2,-(mid[1]-back)],at:[mid[0],z+.6,-mid[1]],fov:40};
      };
      window.go=(sc)=>{
        // The game can end by its own rules while the scene settles: note why, and stage it again.
        if(!w.tag){(window.ended??=[]).push([sc.name,w.tagLast?.feed?.at(-1)]);stage(sc);}
        t.folk.tag.startMove(w,sc.tagger,sc.tagged,sc.kind);const m=w.tag.move;window.moveT=0;
        Object.defineProperty(m,'t',{get:()=>window.moveT,set(){} ,configurable:true});return m.seconds;};
      window.release=()=>{const m=w.tag?.move;if(m)window.moveT=m.seconds+.01;};
    });
    await page.waitForTimeout(2500);
    // His real size, for the moves' table (client/web/src3d/folk.js moveInfo): hips and the top of the head.
    report.ronin=await page.evaluate(()=>{const t=tumbler,o=t.character.object,V=t.camera.position.constructor,at=n=>{let b=null;o.traverse(k=>{if(!b&&k.isBone&&k.name===n)b=k;});return b?b.getWorldPosition(new V()).y:null;};
      const g=t.ride.height(t.navigation.state.x,t.navigation.state.y);return {hips:+(at('hips')-g).toFixed(3),head:+(at('head')-g).toFixed(3),ground:g};});
    for(const sc of SCENARIOS){
      const dir=path.join(out,sc.name);fs.mkdirSync(dir,{recursive:true});
      await page.evaluate(sc=>{hideHud(true);stage(sc);},sc);await page.waitForTimeout(1200);
      const seconds=await page.evaluate(sc=>go(sc),sc);
      for(const u of MOMENTS){
        await page.evaluate(v=>{window.moveT=v;},u*seconds);await page.waitForTimeout(220);
        await page.screenshot({path:`${dir}/u${String(Math.round(u*100)).padStart(2,'0')}.jpg`,type:'jpeg',quality:88,clip:{x:240,y:120,width:800,height:560}});
      }
      if(process.env.REVIEW_CLIPS){
        const n=Math.ceil(seconds*24)+12;
        for(let i=0;i<n;i++){await page.evaluate(v=>{window.moveT=v;},Math.min(seconds-.001,i/24));await page.waitForTimeout(90);
          await page.screenshot({path:`${dir}/f${String(i).padStart(3,'0')}.jpg`,type:'jpeg',quality:85,clip:{x:240,y:120,width:800,height:560}});}
        execFileSync('ffmpeg',['-y','-loglevel','error','-framerate','24','-i',`${dir}/f%03d.jpg`,'-c:v','libx264','-pix_fmt','yuv420p','-crf','23','-movflags','+faststart',`${dir}/clip.mp4`]);
        for(const f of fs.readdirSync(dir))if(/^f\d+\.jpg$/.test(f))fs.unlinkSync(path.join(dir,f));
      }
      // Played live, HUD on: the indicators as the player sees them, 0.35 s and 1.2 s after the tag.
      await page.evaluate(()=>{release();});await page.waitForTimeout(1500);
      await page.evaluate(sc=>{hideHud(false);stage(sc);},sc);await page.waitForTimeout(1200);
      await page.evaluate(sc=>{go(sc);Object.defineProperty(tumbler.folk.world.tag.move,'t',{value:0,writable:true,configurable:true});},sc);
      await page.waitForTimeout(350);await page.screenshot({path:`${dir}/live-0.35.jpg`,type:'jpeg',quality:88});
      await page.waitForTimeout(850);await page.screenshot({path:`${dir}/live-1.2.jpg`,type:'jpeg',quality:88});
      await page.waitForTimeout(Math.max(0,seconds*1000-1000)+800);
      report.scenarios[sc.name]={seconds,moments:MOMENTS};
    }
    report.ended=await page.evaluate(()=>window.ended??[]);
  }catch(e){report.errors.push(String(e.stack||e));}
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1));
  console.log(JSON.stringify({errors:report.errors,scenarios:Object.keys(report.scenarios)}));
  clearTimeout(deadline);await Promise.race([browser.close(),new Promise(r=>setTimeout(r,8000))]);process.exit(report.errors.length?1:0);
})();
