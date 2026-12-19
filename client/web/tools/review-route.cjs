/** Climbs a climbing route in the running game: walks to its foot and leaps from hold to hold to the top, steering at the
 * next hold as a player would. Same environment as puppet.cjs. ROUTE=<index by height, default the lowest>.
 * Writes output/puppet/natural/route-*.png and route.json; exits 1 unless he stands on the top. */
const fs=require('fs'),{chromium}=require('playwright'),out='output/puppet/natural';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu']});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html');
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
  const route=await page.evaluate(async pick=>{
    const t=tumbler,{style}=await import('./src3d/style.js'),routes=style.cover.value.userData.stoneSites.routes,r=routes[pick??routes.length-1],holds=r.holds.map(([x,y,z])=>({x,y,z})),H=(x,y)=>t.ground.height(x,y);
    const dx=holds[0].x-r.foot[0],dy=holds[0].y-r.foot[1],l=Math.hypot(dx,dy)||1,start=[r.foot[0]-dx/l*4,r.foot[1]-dy/l*4];
    const pk=window.pk={done:false,ok:false,clock:0,last:performance.now(),leaps:0,onHold:0,shots:[],next:.15,log:[],was:null,topAt:null};
    t.arriveAt({arrive_xy_m:start,facing_deg:Math.atan2(dx,dy)*180/Math.PI},{passesTime:false});
    const topZ=H(...r.top);
    t.navigation.puppet=s=>{
      const now=performance.now();pk.clock+=Math.min(.05,(now-pk.last)/1000);pk.last=now;if(pk.done)return null;
      if(Math.random()<.2)pk.log.push([+pk.clock.toFixed(1),s.wallPhase??s.mode??'walk',+s.x.toFixed(1),+s.y.toFixed(1),+s.z.toFixed(1)]);
      if(pk.was==='leap'&&s.wallPhase==='face'){pk.leaps++;if(holds.some(h=>Math.hypot(h.x-s.x,h.y-s.y,h.z-s.z-1.26)<1.2))pk.onHold++;}pk.was=s.wallPhase;
      const k=(s.z-holds[0].z)/(topZ-holds[0].z);if(k>pk.next&&s.mode==='wall'){pk.shots.push(Math.round(pk.next*100));pk.next+=.35;}
      if(s.grounded&&!s.mode&&s.z>topZ-2.5){pk.ok=true;pk.done=true;pk.shots.push('top');return null;}
      if(pk.clock>90){pk.done=true;return null;}
      const hands=s.z+1.26,next=holds.filter(h=>h.z>hands+.9).sort((a,b)=>a.z-b.z)[0]??{x:r.top[0],y:r.top[1],z:topZ+2};
      if(s.mode!=='wall'){const g=s.z<holds[0].z+1?holds[0]:{x:r.top[0],y:r.top[1]},m=Math.hypot(g.x-s.x,g.y-s.y)||1;return {x:(g.x-s.x)/m,y:(g.y-s.y)/m};}
      const n=s.wallN,side=(next.x-s.x)*-n[1]+(next.y-s.y)*n[0],up=next.z-hands,m=Math.hypot(side,up)||1;
      return {x:-n[0],y:-n[1],stick:[side/m,up/m],jump:s.wallPhase==='face'&&!s.jumpHeld&&hands<holds.at(-1).z-.5};
    };
    return {rise:r.rise,holds:holds.length,foot:r.foot,top:r.top};},process.env.ROUTE?+process.env.ROUTE:null);
  for(const t=Date.now();Date.now()-t<240000;){const {shot,done}=await page.evaluate(()=>({shot:pk.shots.shift(),done:pk.done}));if(shot)await page.screenshot({path:`${out}/route-${shot}.png`});else if(done)break;await page.waitForTimeout(20);}
  const r=await page.evaluate(()=>({ok:pk.ok,seconds:+pk.clock.toFixed(1),leaps:pk.leaps,onHold:pk.onHold,log:pk.log}));
  fs.writeFileSync(`${out}/route.json`,JSON.stringify({route,errors,...r}));console.log(JSON.stringify({route,errors,ok:r.ok,seconds:r.seconds,leaps:r.leaps,onHold:r.onHold,end:r.log.slice(-3)}));
  await Promise.race([browser.close(),new Promise(q=>setTimeout(q,5000))]);process.exit(r.ok&&!errors.length?0:1);
})();
