/** Free-running over the landscape's own rocks and logs in the running game (wall.js vault): runs him at each with the stick
 * held and never a jump press. Same environment as puppet.cjs. N=12 obstacles of each kind (default).
 * Writes output/puppet/natural/vault-*.jpg (chase view, and a side view of the same frame) and vault.json. */
const fs=require('fs'),{chromium}=require('playwright'),out='output/puppet/natural';
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu']});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html');
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
  const targets=await page.evaluate(async N=>{
    const {style}=await import('./src3d/style.js');window.S=style.cover.value.userData.stoneSites;const t=tumbler,g=(x,y)=>t.ground.height(x,y);
    const all=S.solids,pick=[];
    const want={boulder:N,log:N};
    for(const o of all){if(!want[o.kind])continue;const w=(o.yaw_deg??0)*Math.PI/180,far=o.kind==='log'?7:0,x=o.at[0]+Math.cos(w)*far,y=o.at[1]+Math.sin(w)*far;  // a log's trunk, past its root plate
     
      // A clear, gentle run at it: 12 m in and 9 m out, along whichever of eight lines is free.
      for(let k=0;k<8;k++){const a=k*Math.PI/4+.2,d=[Math.cos(a),Math.sin(a)],z=g(x,y);let ok=true,top=-9;
        for(let m=-12;m<=10&&ok;m+=.5){const px=x+d[0]*m,py=y+d[1]*m,h=g(px,py);if(!Number.isFinite(h)||Math.abs(h-z)>Math.abs(m)*.3+.4)ok=false;
          const f=t.hitTest.floor(px,py,h+6,h)??h;if(Math.abs(m)<3)top=Math.max(top,f-h);else if(f-h>.3||t.hitTest([px,py,h+1],[px,py,h+1.4],.5))ok=false;}
        if(ok&&top>.75&&top<2.5){pick.push({kind:o.kind,at:[x,y],dir:d,top:+top.toFixed(2)});want[o.kind]--;break;}}
      if(!want.boulder&&!want.log)break;}
    return pick;},+(process.env.N||12));
  const report=[];
  for(const [i,o] of targets.entries()){
    await page.evaluate(o=>{const t=tumbler,[dx,dy]=o.dir,pk=window.pk={done:false,clock:0,last:performance.now(),min:99,vaults:0,ats:[],shots:[],ran:0};
      t.arriveAt({arrive_xy_m:[o.at[0]-dx*11,o.at[1]-dy*11],facing_deg:Math.atan2(dx,dy)*180/Math.PI},{passesTime:false});
      const side=t.camera.clone();
      t.navigation.puppet=s=>{const now=performance.now();pk.clock+=Math.min(.05,(now-pk.last)/1000);pk.last=now;if(pk.done)return null;
        const along=(s.x-o.at[0])*dx+(s.y-o.at[1])*dy;if(along>-6){pk.min=Math.min(pk.min,s.speed);if(s.speed<.5&&!pk.halt){const h=t.ground.height(s.x,s.y),f=[];for(let m=0;m<=4;m+=.4)f.push(+((t.hitTest.floor(s.x+dx*m,s.y+dy*m,s.z+3,-99)??h)-s.z).toFixed(2));pk.halt={along:+along.toFixed(2),over:+(s.z-h).toFixed(2),phase:s.wallPhase??s.jumpPhase,balance:s.balance?.phase,ahead:f};}}
        if(s.wallPhase==='vault'){if(pk.was!=='vault'){pk.vaults++;pk.ats.push({k:pk.vaults,on:!!s.vaultOn,plant:!!s.vaultAt});pk.next=.12;}
          if(s.jumpProgress>=pk.next&&pk.shots.length<8){pk.next+=.25;const k=s.jumpProgress.toFixed(2),n=pk.vaults,c=document.querySelector('canvas');
            queueMicrotask(()=>{const chase=c.toDataURL('image/jpeg',.85);side.copy(t.camera);side.position.set(s.x-dy*3.6-dx*.6,s.z+1.5,-(s.y+dx*3.6-dy*.6));side.lookAt(s.x+dx*.4,s.z+.8,-(s.y+dy*.4));side.updateMatrixWorld();
              t.renderer.render(t.scene,side);pk.shots.push({n,k,chase,side:c.toDataURL('image/jpeg',.85)});});}}
        pk.was=s.wallPhase;
        if(along>7||pk.clock>9){pk.done=true;pk.along=along;return null;}return {x:dx,y:dy,run:true};};},o);
    await page.waitForFunction(()=>pk.done,null,{timeout:60000});
    const r=await page.evaluate(()=>({passed:pk.along>7,seconds:+pk.clock.toFixed(2),slowest:+pk.min.toFixed(1),halt:pk.halt,moves:pk.ats,shots:pk.shots}));
    for(const s of r.shots)for(const v of ['chase','side'])fs.writeFileSync(`${out}/vault-${i}-${s.n}-${s.k}-${v}.jpg`,Buffer.from(s[v].split(',')[1],'base64'));
    delete r.shots;report.push({...o,...r});console.log(i,o.kind,o.top,r.passed?'over':'STOPPED',r.slowest,r.moves.map(m=>m.on?'onto':m.plant?'over':'off').join(' '),r.halt?JSON.stringify(r.halt):'');
  }
  fs.writeFileSync(`${out}/vault.json`,JSON.stringify({report,errors},null,1));console.log('errors',errors);
  await Promise.race([browser.close(),new Promise(q=>setTimeout(q,5000))]);process.exit(report.length&&!errors.length?0:1);
})();
