/** Plays a linked route (climb-routes.js LINKED_ROUTES) from the foot of its climb to its end with real key presses: W, A, S, D and Space, no
 * puppet input. Same environment as puppet.cjs. ROUTE picks one by name (default all); FROM=top starts above the climb, FROM=<n> at the way's nth point. Writes
 * output/puppet/natural/route-<name>-*.jpg (the player's view every few seconds) and route.json; exits 1 unless each is finished on his feet. */
const fs=require('fs'),{chromium}=require('playwright'),out='output/puppet/natural';
(async()=>{
  fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu']});
  const page=await browser.newPage({viewport:{width:960,height:600}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html');
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
  const routes=await page.evaluate(async()=>(await import('./src3d/climb-routes.js')).LINKED_ROUTES),report=[];
  const ropes=await page.evaluate(()=>tumbler.ropeSwings.ropes.filter(r=>r.id.startsWith('g.')));
  for(const route of routes.filter(r=>!process.env.ROUTE||r.name===process.env.ROUTE)){
    const top=route.way[0],key=route.name.replace(/ /g,'-');const skip=process.env.FROM==='top'?0:+(process.env.FROM??-1);let from=skip<0?route.climb:route.way[skip],to=skip<0?top:route.way[skip+1]==='ropes'?[ropes[3].x,ropes[3].y]:route.way[skip+1];
    await page.evaluate(({from,to})=>{const t=tumbler;t.arriveAt({arrive_xy_m:from,facing_deg:Math.atan2(to[0]-from[0],to[1]-from[1])*180/Math.PI},{passesTime:false});
      const pk=window.pk={moves:{},gaps:[],clock:0,lastMove:0,falls:0,shots:[],slow:0,last:null};
      t.navigation.puppet=s=>{const now=performance.now(),dt=Math.min(.05,(now-(pk.last??now))/1000);pk.last=now;pk.clock+=dt;pk.s=s;
        const m=s.mode==='swing'?(s.fly?'fly':'swing'):s.wallPhase==='vault'?(s.vaultOn?'mount':s.vaultAt?'vault':'runoff'):s.mode==='wall'?s.wallPhase:s.mode&&s.mode!=='ground'?s.mode:s.grounded?'':'jump';
        if(m&&m!==pk.was){pk.moves[m]=(pk.moves[m]??0)+1;if(pk.clock-pk.lastMove>3)pk.gaps.push(+(pk.clock-pk.lastMove).toFixed(1));}if(m)pk.lastMove=pk.clock;pk.was=m;
        const down=['trip','tumble'].includes(s.balance?.phase);if(down&&!pk.down){pk.falls++;(pk.fallAt??=[]).push([Math.round(s.x),Math.round(s.y)]);}pk.down=down;
        pk.slow=(s.speed??0)<1&&(!s.mode||s.mode==='ground')?pk.slow+dt:0;
        if(pk.clock>(pk.next??0)&&pk.shots.length<40){pk.next=pk.clock+3;queueMicrotask(()=>pk.shots.push(document.querySelector('canvas').toDataURL('image/jpeg',.8)));}
        return null;};},{from,to});
    await page.waitForTimeout(1200);
    let down=[],basis=0;const KEYS=[['KeyW'],['KeyW','KeyA'],['KeyA'],['KeyA','KeyS'],['KeyS'],['KeyS','KeyD'],['KeyD'],['KeyD','KeyW']],wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
    const look=()=>page.evaluate(()=>{const e=tumbler.camera.matrixWorld.elements,s=pk.s;return {x:s.x,y:s.y,z:s.z,mode:s.mode==='ground'?'':s.mode??'',grounded:s.grounded,phase:s.wallPhase,speed:s.speed??0,slow:pk.slow,fly:!!s.fly,on:(s.wallShape??tumbler.ground.hitTest?.contact?.([s.x,s.y,s.z],.6)?.shape)?.id??'',rope:s.rope?.id,vz:s.handV?.[2],v:s.handV,eye:Math.atan2(e[10],-e[8]),feet:s.balance?.phase,clock:pk.clock,ground:tumbler.ground.height(s.x,s.y)};});
    const hold=async next=>{for(const k of next)if(!down.includes(k))await page.keyboard.down(k);for(const k of down)if(!next.includes(k))await page.keyboard.up(k);down=next;};
    // The mouse, for a run that has to be straight: drags the view round to the point (navigation.js turns .003 a pixel), and W goes there.
    const face=async(s,[x,y])=>{const px=Math.max(-300,Math.min(300,-wrap(Math.atan2(y-s.y,x-s.x)-s.eye)/.003));await hold(['KeyW']);if(Math.abs(px)<12)return;
      await page.mouse.move(480,300);await page.mouse.down();await page.mouse.move(480+px,300,{steps:3});await page.mouse.up();};
    const steer=async(s,[x,y])=>{const want=Math.atan2(y-s.y,x-s.x),now=KEYS.findIndex(k=>k.length===down.length&&k.every(q=>down.includes(q)));if(now>=0&&Math.abs(wrap(want-basis-now*Math.PI/4))<.4)return;
      await hold(KEYS[(Math.round(wrap(want-s.eye)/(Math.PI/4))+8)%8]);basis=s.eye;};
    const tap=async(ms=110)=>{await page.keyboard.down('Space');await page.waitForTimeout(ms);await page.keyboard.up('Space');};
    let stuck=null,s=await look();
    if(from===route.climb){ // up the face: at it, take hold, then up, springing from hold to hold
      let best=s.z,at=s.clock;const base=s.z,crest=await page.evaluate(p=>tumbler.ground.height(...p),top);
      for(;;){s=await look();if(s.grounded&&!s.mode&&s.z>crest-3&&Math.hypot(s.x-top[0],s.y-top[1])<14)break;if(s.z>best+.4){best=s.z;at=s.clock;}if(s.clock-at>25){stuck=`climb at ${(s.z-base).toFixed(0)} m, ${s.mode} ${s.phase}`;break;}
        if(!s.mode||s.mode==='ground')await steer(s,top);else await hold(['KeyW']);
        await tap();await page.waitForTimeout(350);}
      console.log(route.name,'climb',stuck??`done in ${s.clock.toFixed(0)} s, ${(s.z-base).toFixed(0)} m up`);}
    const start=s.clock;
    for(const w of stuck?[]:route.way.slice(skip+1)){
      if(w==='ropes'){ // from whichever rim he is on
        const line=Math.hypot(s.x-ropes[0].x,s.y-ropes[0].y)<Math.hypot(s.x-ropes[3].x,s.y-ropes[3].y)?ropes:[...ropes].reverse(),on=Math.sign(line[3].x-line[0].x);let pressed=false,at=s.clock;const trace=[];
        for(;;){await face(s,[line[0].x,line[0].y]);await page.waitForTimeout(150);s=await look();if(Math.hypot(s.x-line[0].x,s.y-line[0].y)<8||s.clock-at>15)break;} // he keeps looking at it as he runs; the camera eases, so let it arrive before correcting again
        await page.waitForFunction(p=>Math.hypot(pk.s.x-p.x,pk.s.y-p.y)<4.8,{x:line[0].x,y:line[0].y},{polling:'raf',timeout:15000}).then(()=>pressed=true,()=>{});if(pressed)await tap();
        for(;;){s=await look();trace.push(`${s.x.toFixed(1)},${s.y.toFixed(1)},${s.z.toFixed(1)} ${s.mode||(s.grounded?'foot':'air')}`);if(s.mode==='swing')break;if(!pressed||s.clock-at>12||s.ground<190){stuck='first rope';console.log('   approach',line[0].x.toFixed(1),line[0].y.toFixed(1),trace.join(' | ').slice(0,900));break;}}
        for(let i=0;i<4&&!stuck;i++){const after=route.way[route.way.indexOf('ropes')+1],n=line[i+1]??{x:after[0],y:after[1]},aim=Math.atan2(n.y-line[i].y,n.x-line[i].x);at=s.clock;
          for(;;){s=await look();if(s.mode==='swing'&&!s.fly&&s.rope===line[i].id){await steer(s,[n.x,n.y]);if(s.vz>.5&&s.v[0]*Math.cos(aim)+s.v[1]*Math.sin(aim)>1.5){await tap();break;}}else if(s.mode!=='swing'&&s.grounded){stuck='fell from rope '+line[i].id;break;}if(s.clock-at>9){stuck='on rope '+line[i].id;break;}}}
        const down2=[];for(at=s.clock;!stuck;){s=await look();down2.push(`${s.x.toFixed(1)},${s.y.toFixed(1)},${s.z.toFixed(1)} over ${(s.z-s.ground).toFixed(1)} ${s.mode} ${s.phase??''}${s.grounded?' down':''} ${s.on??''}`);if(s.grounded&&(!s.mode||s.mode==='ground'))break;if(s.mode==='wall'){await hold([s.clock-at<3?'KeyW':'KeyS']);await tap();await page.waitForTimeout(200);}if(s.clock-at>8){stuck=`landing (${s.mode} ${s.phase??''})`;console.log('   landing',down2.join(' | '));break;}}
        console.log('  ropes',stuck??'crossed');if(stuck)break;continue;}
      const t0=s.clock;let taps=0,tries=0,aside=0,side=1;
      for(;;){s=await look();if(Math.hypot(s.x-w[0],s.y-w[1])<3.5&&s.z-s.ground<6)break;if(s.clock-t0>30){stuck=`on the way to ${w} at ${s.x.toFixed(0)},${s.y.toFixed(0)} (${s.mode||'foot'})`;break;}
        // As a player would: from the top of a stone, leap for the next; held up by one three times over, step round it.
        if(aside>s.clock){const a=Math.atan2(w[1]-s.y,w[0]-s.x)+side*1.6;await steer(s,[s.x+Math.cos(a)*9,s.y+Math.sin(a)*9]);await page.waitForTimeout(60);continue;}
        if(s.speed>4)tries=0;if(tries>=3){tries=0;aside=s.clock+.9;side=-side;continue;}
        await steer(s,w);if(s.grounded&&!s.mode&&s.z-s.ground>.7&&s.speed>3){await tap(160);continue;}
        if(s.slow>.4||['face','hang'].includes(s.phase)&&s.mode==='wall'||['climb','branch'].includes(s.mode)){await tap();taps++;tries++;await page.waitForTimeout(200);}}
      console.log(`  to ${w}: ${stuck??'there'} in ${(s.clock-t0).toFixed(1)} s${taps?`, ${taps} jumps to get past something`:''}`);if(stuck)break;}
    await hold([]);await page.waitForTimeout(400);
    const r=await page.evaluate(()=>({moves:pk.moves,gaps:pk.gaps,falls:pk.fallAt??[],feet:pk.s.balance?.phase,shots:pk.shots}));
    r.shots.forEach((u,i)=>fs.writeFileSync(`${out}/route-${key}-${String(i).padStart(2,'0')}.jpg`,Buffer.from(u.split(',')[1],'base64')));delete r.shots;
    report.push({route:route.name,stuck,...r});console.log(route.name,stuck?'STOPPED: '+stuck:`finished, ${(s.clock-start).toFixed(0)} s on the way`,JSON.stringify(r));
  }
  fs.writeFileSync(`${out}/route.json`,JSON.stringify({report,errors},null,1));console.log('errors',errors);
  await Promise.race([browser.close(),new Promise(q=>setTimeout(q,4000))]);process.exit(report.every(r=>!r.stuck)&&!errors.length?0:1);
})().catch(e=>{console.error(e.message);process.exit(1);});
