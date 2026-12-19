/** Climb moves in the running game: take hold of a face, climb, leap up it, across it both ways, and kick off. Drives the real character through navigation.puppet. Same environment as puppet.cjs.
 *   node client/web/tools/review-parkour.cjs   (FACE=x0,y0,x1,y1 start and a point in the face)
 * Writes output/puppet/natural/parkour-*.png and parkour.json; exits 1 unless every move was seen. */
const fs=require('fs'),{chromium}=require('playwright');
const out='output/puppet/natural',face=(process.env.FACE||'-72,589,-72,604.5').split(',').map(Number);
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu']});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html');
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
  // The whole sequence runs in the page, one decision a frame, so a slow machine changes its length and not its order.
  await page.evaluate(([x0,y0,x1,y1])=>{const t=tumbler,d=Math.hypot(x1-x0,y1-y0),dir=[(x1-x0)/d,(y1-y0)/d];
    const pk=window.pk={log:[],steps:{},shot:null,stage:0,since:0,last:performance.now(),clock:0,done:false};
    t.arriveAt({arrive_xy_m:[x0,y0],facing_deg:Math.atan2(dir[0],dir[1])*180/Math.PI},{passesTime:false});
    const at=s=>[s.wallPhase??s.mode??'walk',+s.x.toFixed(2),+s.y.toFixed(2),+s.z.toFixed(2)];
    // [name, stick, jump]: leave the stage when he holds the face again after a leap (or after 2.5 s of climbing).
    const plan=[['hold',[0,1],false],['climb',[0,1],false],['up',[0,1],true],['side',[1,0],true],['side2',[-1,0],true],['off',[0,0],true]];
    let leapt=false,rest=0;
    t.navigation.puppet=s=>{
      const now=performance.now();pk.clock+=Math.min(.05,(now-pk.last)/1000);pk.last=now;pk.log.push(at(s));
      if(pk.done)return null;
      const [name,stick,jump]=plan[pk.stage],age=pk.clock-pk.since,go={x:dir[0],y:dir[1]},next=()=>{pk.steps[name].to=at(s);pk.since=pk.clock;leapt=false;rest=pk.clock+.4;if(++pk.stage>=plan.length)pk.done=true;};
      const step=pk.steps[name]??={from:at(s)};
      if(pk.clock<rest)return {...go,stick:[0,0]};
      if(age>20){step.timeout=true;pk.done=true;return null;}
      if(name==='hold'){if(s.wallPhase==='face')next();return {...go,stick};}
      if(name==='climb'){if(age>2.9){pk.shot='climb';next();}return {...go,stick};}
      if(name==='off'){if(s.wallPhase!=='face'){pk.shot='off';next();return null;}return {...go,stick,jump:true};}
      if(s.wallPhase==='leap'){if(!leapt){leapt=true;step.leapt=true;}if(s.wallTime>(+{up:.05,side:.2,side2:.36}[name]||.15)&&!step.pic){step.pic=true;pk.shot='leap-'+name;}}
      if(leapt&&s.wallPhase==='face'){next();return {...go,stick:[0,0]};}
      return {...go,stick,jump:!leapt&&age<.7};
    };},face);
  for(const t=Date.now();Date.now()-t<120000;){
    const {shot,done}=await page.evaluate(()=>{const r={shot:pk.shot,done:pk.done};pk.shot=null;return r;});
    if(shot)await page.screenshot({path:`${out}/parkour-${shot}.png`});else if(done)break;await page.waitForTimeout(20);
  }
  const {steps,log}=await page.evaluate(()=>({steps:pk.steps,log:pk.log}));
  fs.writeFileSync(`${out}/parkour.json`,JSON.stringify({steps,errors,log:log.filter((_,i)=>i%6===0)}));
  console.log(JSON.stringify({steps,errors}));
  const ok=['up','side','side2'].every(k=>steps[k]?.leapt&&steps[k].to?.[0]==='face')&&steps.off?.to&&!errors.length;
  await Promise.race([browser.close(),new Promise(r=>setTimeout(r,5000))]);process.exit(ok?0:1);
})();
