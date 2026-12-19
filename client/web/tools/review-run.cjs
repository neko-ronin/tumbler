/** Runs the lines of stones in the running game (climb-routes.js boulderRun): up onto the first rock, then rock to rock to
 * the outcrop; then wades a rill. Same environment as puppet.cjs. RUNS=0,1 picks lines (default all).
 * Writes output/puppet/natural/run-*.png and run.json; exits 1 unless every line is run to its last stone, dry-footed. */
const fs=require('fs'),{chromium}=require('playwright'),out='output/puppet/natural';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu']});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html');
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
  const count=await page.evaluate(async()=>{const {style}=await import('./src3d/style.js');window.S=style.cover.value.userData.stoneSites;return S.runs.length;}),report=[];
  const drain=async(ms)=>{for(const t=Date.now();Date.now()-t<ms;){const {shot,done}=await page.evaluate(()=>{const r={shot:pk.shot,done:pk.done};pk.shot=null;return r;});if(shot)await page.screenshot({path:`${out}/${shot}.png`});else if(done)break;await page.waitForTimeout(15);}};
  for(const i of (process.env.RUNS?process.env.RUNS.split(',').map(Number):[...Array(count).keys()])){
    await page.evaluate(i=>{const t=tumbler,stones=S.runs[i].map(([x,y,z,s])=>({x,y,top:t.hitTest.floor(x,y,z+s*1.6,z-1)??z})),a=stones[0],b=stones[1],d=Math.hypot(b.x-a.x,b.y-a.y),ux=(b.x-a.x)/d,uy=(b.y-a.y)/d;
      const pk=window.pk={done:false,shot:null,at:-1,bounds:0,ground:0,clock:0,last:performance.now(),was:null,press:0,log:[]};
      t.arriveAt({arrive_xy_m:[a.x-ux*4,a.y-uy*4],facing_deg:Math.atan2(ux,uy)*180/Math.PI},{passesTime:false});
      t.navigation.puppet=s=>{const now=performance.now();pk.clock+=Math.min(.05,(now-pk.last)/1000);pk.last=now;if(pk.done)return null;
        if(pk.was!=='bound'&&s.wallPhase==='bound'){pk.bounds++;}if(s.wallPhase==='bound'&&s.jumpProgress>.45&&!pk['p'+pk.bounds]){pk['p'+pk.bounds]=1;if(pk.bounds===3)pk.shot='run-'+i;}pk.was=s.wallPhase;
        for(let k=pk.at+1;k<stones.length;k++)if(s.grounded&&!s.mode&&Math.hypot(s.x-stones[k].x,s.y-stones[k].y)<1.3&&s.z>stones[k].top-.35){pk.at=k;break;}
        if(pk.at>=0&&s.grounded&&!s.mode&&s.z<t.ground.height(s.x,s.y)+.3)pk.ground++;
        if(pk.at===stones.length-1||pk.clock>30){pk.done=true;return null;}
        const n=stones[pk.at+1],m=Math.hypot(n.x-s.x,n.y-s.y)||1,go={x:(n.x-s.x)/m,y:(n.y-s.y)/m};
        // A press a moment after each landing, as a player's thumb would; the first rock is jumped at from the grass.
        const onRock=s.grounded&&!s.mode&&s.z>t.ground.height(s.x,s.y)+.6;pk.press=onRock||pk.at<0&&m<3.2?(pk.press+1)%30:0;return {...go,jump:pk.press>3&&pk.press<20};};},i);
    await drain(60000);const r=await page.evaluate(()=>({reached:pk.at,bounds:pk.bounds,onGround:pk.ground,seconds:+pk.clock.toFixed(1)}));report.push({line:i,...r});
  }
  // Wading: along the rill by (1520, 528), counting what his paws do to the water.
  await page.evaluate(()=>{const t=tumbler,l=S.rills.find(l=>Math.hypot(l[0][0]-1520,l[0][1]-528)<5),pk=window.pk={done:false,shot:null,i:3,clock:0,last:performance.now(),wet:0,entries:0,foam:0};
    t.arriveAt({arrive_xy_m:[l[2][0],l[2][1]],facing_deg:0},{passesTime:false});
    t.navigation.puppet=s=>{const now=performance.now();pk.clock+=Math.min(.05,(now-pk.last)/1000);pk.last=now;if(pk.done)return null;for(const c of t.waterContacts.contacts){if(c.phase==='trace')pk.wet++;if(c.phase==='entry')pk.entries++;}
      const q=l[pk.i];if(!q||pk.clock>25){pk.done=true;return null;}if(Math.hypot(q[0]-s.x,q[1]-s.y)<1){pk.i++;if(pk.i===7)pk.shot='run-wade';}const m=Math.hypot(q[0]-s.x,q[1]-s.y)||1;return {x:(q[0]-s.x)/m,y:(q[1]-s.y)/m};};});
  await drain(60000);const wade=await page.evaluate(()=>({traces:pk.wet,entries:pk.entries,seconds:+pk.clock.toFixed(1)}));
  fs.writeFileSync(`${out}/run.json`,JSON.stringify({report,wade,errors}));console.log(JSON.stringify({report,wade,errors}));
  await Promise.race([browser.close(),new Promise(q=>setTimeout(q,5000))]);process.exit(report.every(r=>r.reached===6&&!r.onGround)&&wade.entries>5&&!errors.length?0:1);
})();
