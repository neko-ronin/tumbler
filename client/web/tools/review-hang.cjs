/** Hanging in the running game: jumps at tall boulders and outcrop blocks whose lip is over mantle height until his hands
 * catch, then shimmies both ways and pulls up. Same environment as puppet.cjs.
 * Writes output/puppet/natural/hang-*.png and hang.json; exits 1 unless he caught, moved along the lip and stood on top. */
const fs=require('fs'),{chromium}=require('playwright'),out='output/puppet/natural';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu']});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html');
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
  const spots=await page.evaluate(async()=>{
    const t=tumbler,{style}=await import('./src3d/style.js'),c=style.cover.value.userData.stoneSites,H=(x,y)=>t.ground.height(x,y),found=[];
    for(const [sx,sy] of [...c.outcrops,...c.sites,...c.taluses])for(let k=0;k<24;k++){
      const a=k*Math.PI/12,dx=Math.cos(a),dy=Math.sin(a);
      for(let d=14;d>0;d-=.3){const x=sx+dx*d,y=sy+dy*d,g=H(x,y),z=t.hitTest.floor(x,y,g+12,g);
        if(z==null||z<g+.5)continue;
        const fx=x+dx*2.6,fy=y+dy*2.6,fg=H(fx,fy),clear=(t.hitTest.floor(fx,fy,fg+12,fg)??fg)<fg+.2,in_=t.hitTest.floor(x-dx*.6,y-dy*.6,g+12,g)??g;
        if(clear&&in_-fg>3.2&&in_-fg<4.6&&Math.abs(fg-g)<1)found.push([fx,fy,x-dx*.6,y-dy*.6,in_-fg]);break;}
    }
    return found;});
  console.error('candidate lips',spots.length);
  await page.evaluate(spots=>{const t=tumbler;
    const pk=window.pk={i:-1,clock:0,last:performance.now(),since:0,done:false,shot:null,steps:{},tries:[],stage:'next',seen:{}};
    const at=s=>[s.wallPhase??s.mode??'walk',+s.x.toFixed(2),+s.y.toFixed(2),+s.z.toFixed(2)];let dir,x0,y0;
    t.navigation.puppet=s=>{
      const now=performance.now();pk.clock+=Math.min(.05,(now-pk.last)/1000);pk.last=now;if(pk.done)return null;const age=pk.clock-pk.since,to=n=>{pk.stage=n;pk.since=pk.clock;};
      if(pk.stage==='next'){if(++pk.i>=Math.min(40,spots.length)){pk.done=true;return null;}const [a,b,c,d]=spots[pk.i],l=Math.hypot(c-a,d-b);dir=[(c-a)/l,(d-b)/l];x0=a;y0=b;pk.seen={};
        to('settle');setTimeout(()=>t.arriveAt({arrive_xy_m:[a,b],facing_deg:Math.atan2(dir[0],dir[1])*180/Math.PI},{passesTime:false}));return null;}
      const go={x:dir[0],y:dir[1]};pk.seen[s.wallPhase??s.mode??'walk']=1;
      if(pk.stage==='settle'){if(age>.6)to('jump');return null;}
      if(pk.stage==='jump'){if(s.wallPhase==='hang'){pk.steps={spot:spots[pk.i],caught:at(s)};to('hang');return {...go,stick:[0,0]};}
        if(age>2.2){pk.tries.push([+spots[pk.i][4].toFixed(1),...at(s),Object.keys(pk.seen).join('+')]);to('next');}return {...go,stick:[0,1],jump:age>.05&&age<.6};}
      if(pk.stage==='hang'){if(age>.7&&!pk.steps.pic){pk.steps.pic=1;pk.steps.hung=at(s);pk.shot='still';}if(age>1.2)to('right');return {...go,stick:[0,0]};}
      if(pk.stage==='right'){if(age>1.2){pk.steps.right=at(s);pk.shot='shimmy';to('left');}return {...go,stick:[1,0]};}
      if(pk.stage==='left'){if(age>2.2){pk.steps.left=at(s);to('up');}return {...go,stick:[-1,0]};}
      if(pk.stage==='up'){if(s.grounded&&age>.2){pk.steps.up=at(s);pk.shot='top';pk.done=true;}if(age>3){pk.steps.up=at(s);pk.done=true;}return {...go,stick:[0,1]};}
    };
    t.arriveAt({arrive_xy_m:spots[0].slice(0,2),facing_deg:0},{passesTime:false});},spots);  // the puppet only runs once he is on foot
  for(const t=Date.now();Date.now()-t<200000;){const {shot,done}=await page.evaluate(()=>{const r={shot:pk.shot,done:pk.done};pk.shot=null;return r;});
    if(shot)await page.screenshot({path:`${out}/hang-${shot}.png`});else if(done)break;await page.waitForTimeout(20);}
  const r=await page.evaluate(()=>({steps:pk.steps,tries:pk.tries}));r.errors=errors;fs.writeFileSync(`${out}/hang.json`,JSON.stringify(r));console.log(JSON.stringify(r));
  const s=r.steps,far=(a,b)=>a&&b?Math.hypot(a[1]-b[1],a[2]-b[2]):0,ok=s.hung?.[0]==='hang'&&Math.max(far(s.hung,s.right),far(s.right,s.left))>.4&&s.up?.[0]==='walk'&&s.up[3]>s.hung[3]+1&&!errors.length;
  await Promise.race([browser.close(),new Promise(q=>setTimeout(q,5000))]);process.exit(ok?0:1);
})();
