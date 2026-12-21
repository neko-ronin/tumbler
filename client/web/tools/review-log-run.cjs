/** Running along the world's own fallen trunks. First by the exact rules (no drawing, so a busy computer changes nothing): every trunk, both
 * ways, held up to 10 degrees off its line. Then real W presses: up on to a trunk from its broken end and along its back. Same environment
 * as puppet.cjs. KEYS=<n> trunks by key (default 4). Exits 1 unless the key runs all get along theirs and nothing threw. */
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu']});
  const page=await browser.newPage({viewport:{width:960,height:600}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html',{timeout:300000});
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:600000});
  const r=await page.evaluate(async()=>{
    const {stepMoves}=await import('/shared/activities/moves.js'),cfg=(await (await fetch('/shared/characters/player.json')).json()).walk,t=tumbler,g=(x,y)=>t.ground.height(x,y);
    const world={height:g,floorHeight:g,hitTest:t.hitTest,waterAt:()=>null,ropes:t.ropeSwings.near},out=[],logs=[];
    const {style}=await import('/client/web/src3d/style.js'),data=style.cover.value.userData.stoneSites;
    for(const [x,y,z,yaw,s] of data.deadfallLogs){
      const a=yaw*Math.PI/180,log={at:[x,y],yaw,s,runs:[]},ax=x+Math.cos(a)*6*s,ay=y+Math.sin(a)*6*s;
      if(t.hitTest.contact([ax,ay,t.hitTest.floor(ax,ay,z+9,g(ax,ay))??z],.35)?.shape.leaning)continue;logs.push(log);  // the gorge's rope trees are not for running along
      for(const dir of [1,-1])for(const aim of [-10,0,10])for(const pace of [1,0]){
        const d0=dir>0?4*s:20*s,h=a+(dir<0?Math.PI:0)+aim*Math.PI/180,px=x+Math.cos(a)*d0,py=y+Math.sin(a)*d0,top=t.hitTest.floor(px,py,z+6,g(px,py));
        let p={x:px,y:py,z:top,heading:h,speed:0,vx:0,vy:0,grounded:true,jumpPhase:'grounded',deck:true},d=d0,why='time';
        for(let i=0;i<60*8;i++){p=stepMoves(p,{x:Math.cos(h),y:Math.sin(h),stick:[0,1],run:false,run_amount:pace},1/60,cfg,world);d=(p.x-x)*Math.cos(a)+(p.y-y)*Math.sin(a);
          if((dir>0?20*s-d:d-4*s)<=0){why='end';break;}if(p.mode||!p.deck||!p.grounded){why=p.wallPhase??p.mode??'off';break;}}
        log.runs.push({dir,aim,pace,why,along:+Math.abs(d-d0).toFixed(1),at:+d.toFixed(1)});}}
    return {logs};});
  const all=r.logs.flatMap(l=>l.runs.map(q=>({...q,log:l.at.map(Math.round).join(',')})));
  console.log('exact rules:',all.filter(q=>q.why==='end').length,'of',all.length,'runs along',r.logs.length,'trunks');
  for(const q of all.filter(q=>q.why!=='end'))console.log('  ',q.log,q.pace?'run':'walk',q.dir>0?'to the top':'to the root','aim',q.aim,q.why,'after',q.along,'m, at',q.at);
  let ok=true;const n=+(process.env.KEYS??4);
  for(const l of r.logs.slice(0,n))for(const aim of [0,6]){
    // A tree standing in front of the broken end is the approach's fault, not the trunk's.
    if(await page.evaluate(([l,aim])=>{const t=tumbler,a=l.yaw*Math.PI/180,h=a+Math.PI+aim*Math.PI/180,tip=22*l.s,x=l.at[0]+Math.cos(a)*tip,y=l.at[1]+Math.sin(a)*tip,g=t.ground.height(x,y)+1.2;
      return !!t.hitTest([x-Math.cos(h)*9,y-Math.sin(h)*9,g],[x-Math.cos(h)*2.5,y-Math.sin(h)*2.5,g],.5);},[l,aim])){console.log('keys',l.at.map(Math.round).join(','),'aim',aim,'SKIPPED: something stands before its end');continue;}
    await page.evaluate(([l,aim])=>{const t=tumbler,a=l.yaw*Math.PI/180,ux=Math.cos(a),uy=Math.sin(a),h=a+Math.PI+aim*Math.PI/180,tip=22*l.s,x=l.at[0]+ux*tip-Math.cos(h)*9,y=l.at[1]+uy*tip-Math.sin(h)*9;
      t.arriveAt({arrive_xy_m:[x,y],facing_deg:Math.atan2(Math.cos(h),Math.sin(h))*180/Math.PI},{passesTime:false});
      const pk=window.pk={lo:99,hi:-99,top:0,still:0,moves:[]};
      t.navigation.puppet=s=>{const d=(s.x-l.at[0])*ux+(s.y-l.at[1])*uy;pk.still=s.grounded&&(s.speed??0)<.05?pk.still+1:0;if(s.wallPhase==='vault'&&pk.was!=='vault')pk.moves.push(s.vaultOn?'onto':s.vaultAt?'over':'off');pk.was=s.wallPhase;
        if(s.deck&&s.grounded){pk.lo=Math.min(pk.lo,d);pk.hi=Math.max(pk.hi,d);pk.top=Math.max(pk.top,s.speed);}pk.d=d;return null;};},[l,aim]);
    await page.waitForFunction(()=>pk.still>50,null,{timeout:20000});await page.keyboard.down('KeyW');
    await page.waitForFunction(s=>pk.lo<5*s,l.s,{timeout:9000}).catch(()=>{});await page.keyboard.up('KeyW');
    const q=await page.evaluate(()=>({along:+Math.max(0,pk.hi-pk.lo).toFixed(1),pace:+pk.top.toFixed(1),moves:pk.moves.join(' '),ended:+pk.d.toFixed(1)}));const good=q.along>11*l.s;ok&&=good;
    console.log('keys',l.at.map(Math.round).join(','),'aim',aim,good?'along it':'LOST IT',JSON.stringify(q));}
  console.log(ok&&!errors.length?'PASS':'FAIL','errors',errors);await Promise.race([browser.close(),new Promise(q=>setTimeout(q,4000))]);process.exit(ok&&!errors.length?0:1);
})().catch(e=>{console.error(e.message);process.exit(1);});
