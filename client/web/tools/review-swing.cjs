/** The rope lines as a player meets them: real W and Space presses, no puppet input. ROPE_LINES=0,1 picks lines (default all). Same environment
 * as puppet.cjs. CLIP=1 also joins the player's view into swing-<line>.mp4 (ffmpeg), with the rope's own sounds under it at the level the game plays them (nothing else of the soundscape). Writes output/puppet/natural/swing-*.jpg (the player's view and a side view) and swing.json; exits 1 unless every line is crossed. */
const fs=require('fs'),{execFileSync}=require('child_process'),{chromium}=require('playwright'),out='output/puppet/natural';
(async()=>{
  fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu']});
  const page=await browser.newPage({viewport:{width:960,height:600}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html');
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
  const lines=await page.evaluate(()=>{const m=new Map();for(const r of tumbler.ropeSwings.ropes){const k=r.id.split('.')[0];if(!m.has(k))m.set(k,[]);m.get(k).push(r);}return [...m.entries()];}),report=[];
  // Rope sounds, for a clip: none on a version from before they were made.
  if(process.env.CLIP)await page.evaluate(async()=>{const m=await import('./src3d/rope-swings.js');window.makeCues=m.createRopeCues??(()=>()=>[]);});
  console.log('lines',lines.length,'ropes',lines.map(l=>l[1].length).join(' '));
  for(const [id,ropes] of process.env.ROPE_LINES?process.env.ROPE_LINES.split(',').map(k=>lines.find(l=>l[0]===k)):lines){
    const a=ropes[0],b=ropes[1],h=a.run?Math.atan2(a.run[1],a.run[0]):Math.atan2(b.y-a.y,b.x-a.x);
    await page.evaluate(({a,h,shots,last,clip})=>{const t=tumbler,d=[Math.cos(h),Math.sin(h)],canvas=document.querySelector('canvas'),side=t.camera.clone(),pk=window.pk={held:[],shots:[],ground:0,near:99,n:0};
      // Arriving steps aside of anything in the way: take the run-up that stays on the line.
      for(const back of [9,8,10,7,11,12,6,9]){t.arriveAt({arrive_xy_m:[a.x-d[0]*back,a.y-d[1]*back],facing_deg:Math.atan2(d[0],d[1])*180/Math.PI},{passesTime:false});const s=t.navigation.state;if(Math.hypot(s.x-a.x+d[0]*back,s.y-a.y+d[1]*back)<.5)break;}
      // Both paws to the rope: the farthest either was from it, once he has had time to take hold.
      const paw=t.camera.position.clone(),grip=s=>{for(const n of ['forearm.L','forearm.R']){let bone=null,near=3;t.scene.traverse(o=>{if(o.name!==n&&o.name!==n.replace('.',''))return;o.getWorldPosition(paw);const l=Math.hypot(paw.x-s.x,paw.y-s.z-1,paw.z+s.y);if(l<near){near=l;bone=o;}});
        if(!bone)continue;bone.localToWorld(paw.set(0,.2,0));const k=s.ropeDir,v=[paw.x-s.hand[0],-paw.z-s.hand[1],paw.y-s.hand[2]],m=v[0]*k[0]+v[1]*k[1]+v[2]*k[2];pk.grip=Math.max(pk.grip??0,Math.hypot(v[0]-k[0]*m,v[1]-k[1]*m,v[2]-k[2]*m));}};
      t.navigation.puppet=s=>{pk.s=s;const e=t.camera.position;
        if(clip&&!pk.over&&(pk.going||=s.speed>1)){const at=performance.now()/1000;queueMicrotask(()=>(pk.film??=[]).push([at,canvas.toDataURL('image/jpeg',.85)]));for(const n of (pk.cues??=window.makeCues())(s))(pk.heard??=[]).push([at,n]);}
        if(s.mode==='swing'){if(pk.held.at(-1)!==s.rope.id)pk.held.push(s.rope.id);pk.near=Math.min(pk.near,Math.hypot(e.x-s.x,e.y-s.z-1,e.z+s.y));
          queueMicrotask(()=>{const q=t.navigation.state;if(q?.mode==='swing'&&!q.fly&&q.swingTime>.15)grip(q);});
          if(pk.n++%7===3&&shots&&pk.shots.length<10)queueMicrotask(()=>{const chase=canvas.toDataURL('image/jpeg',.85),f=s.heading;side.copy(t.camera);side.position.set(s.x+Math.sin(f)*3.2,s.z+1.2,-(s.y-Math.cos(f)*3.2));side.lookAt(s.x,s.z+1.2,-s.y);side.updateMatrixWorld();t.renderer.render(t.scene,side);pk.shots.push([chase,canvas.toDataURL('image/jpeg',.85)]);});}
        else if(pk.held.length&&s.grounded){pk.ground++;pk.land=pk.held.at(-1)===last;}
        return null;};},{a,h,shots:!process.env.NOSHOTS&&(id<'3'||id==='g'),last:ropes.at(-1).id,clip:!!process.env.CLIP});
    await page.waitForTimeout(1200);
    // Steers as a player does, with W, A, S and D: the eight ways they give from where the camera looked when they last changed.
    let down=[],basis=0;const KEYS=[['KeyW'],['KeyW','KeyA'],['KeyA'],['KeyA','KeyS'],['KeyS'],['KeyS','KeyD'],['KeyD'],['KeyD','KeyW']],wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
    const steer=async to=>{const {at,eye}=await page.evaluate(()=>{const e=tumbler.camera.matrixWorld.elements;return {at:[pk.s.x,pk.s.y],eye:Math.atan2(e[10],-e[8])};}),want=Math.atan2(to.y-at[1],to.x-at[0]),now=KEYS.findIndex(k=>k.length===down.length&&k.every(q=>down.includes(q)));
      if(now>=0&&Math.abs(wrap(want-basis-now*Math.PI/4))<.4)return;const next=KEYS[(Math.round(wrap(want-eye)/(Math.PI/4))+8)%8];
      for(const k of next)if(!down.includes(k))await page.keyboard.down(k);for(const k of down)if(!next.includes(k))await page.keyboard.up(k);down=next;basis=eye;};
    await steer(a);for(let i=0;i<60&&await page.evaluate(a=>Math.hypot(pk.s.x-a.x,pk.s.y-a.y)>(a.run?6:4.5),a);i++)await steer(a);
    const go=(f,arg,ms=5000)=>page.waitForFunction(f,arg,{timeout:ms,polling:'raf'}).then(()=>true,()=>false),tap=async()=>{await page.keyboard.down('Space');await page.waitForTimeout(130);await page.keyboard.up('Space');};
    if(await go(a=>pk.s&&Math.hypot(pk.s.x-a.x,pk.s.y-a.y)<(a.run?4.6:3.7),a))await tap();
    for(let i=0;i<ropes.length;i++){
      if(!await go(id=>pk.s.mode==='swing'&&!pk.s.fly&&pk.s.rope.id===id,ropes[i].id,3500))break;
      const n=ropes[i+1]??(a.run?{x:ropes[i].x+a.run[0]*12,y:ropes[i].y+a.run[1]*12}:(p=>({x:ropes[i].x*2-p.x,y:ropes[i].y*2-p.y}))(ropes[i-1]));
      // Point the stick at the next rope, and let go on the way up.
      await page.evaluate(({r,n})=>{pk.aim=Math.atan2(n.y-r.y,n.x-r.x);},{r:ropes[i],n});await steer(n);
      const ready=await go(()=>{const s=pk.s;return s.mode!=='swing'||!s.fly&&s.handV[2]>.5&&(s.handV[0]*Math.cos(pk.aim)+s.handV[1]*Math.sin(pk.aim))>1.5;},null,6000);const was=await page.evaluate(()=>({mode:pk.s.mode,v:pk.s.handV?.map(v=>+v.toFixed(1)),aim:+pk.aim.toFixed(2)}));await tap();
      if(i<ropes.length-1&&!await page.evaluate(id=>pk.held.includes(id)||pk.s.fly?.rope.id===id||tumbler.navigation.state?.fly?.rope.id===id,ropes[i+1].id))console.log('  no flight from',ropes[i].id,JSON.stringify({ready,down,...was,...await page.evaluate(()=>({now:pk.s.mode??'air'}))}));
    }
    await go(()=>pk.s.mode!=='swing'&&pk.s.grounded,null,4000);
    // Over the gorge, the far side is the point: where he came down, against the last rope and the rim he left.
    const end=await page.evaluate(({l,a,h})=>({past:+((pk.s.x-l.x)*Math.cos(h)+(pk.s.y-l.y)*Math.sin(h)).toFixed(1),z:+(pk.s.z-tumbler.ground.height(a.x-Math.cos(h)*6,a.y-Math.sin(h)*6)).toFixed(1),feet:pk.s.balance?.phase}),{l:ropes.at(-1),a,h});for(const k of down)await page.keyboard.up(k);
    if(process.env.CLIP){await page.waitForTimeout(500);const film=await page.evaluate(()=>{pk.over=true;return pk.film;}),dir=`${out}/swing-${id}.frames`;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir);let list='';
      film.forEach(([t,u],i)=>{fs.writeFileSync(`${dir}/${i}.jpg`,Buffer.from(u.split(',')[1],'base64'));list+=`file '${i}.jpg'\nduration ${((film[i+1]?.[0]??t+.3)-t).toFixed(4)}\n`;});fs.writeFileSync(`${dir}/list.txt`,list);
      execFileSync('ffmpeg',['-y','-loglevel','error','-f','concat','-i',`${dir}/list.txt`,'-vf','fps=30,format=yuv420p','-c:v','libx264','-crf','28','-movflags','+faststart',`${dir}/silent.mp4`]);
      const heard=await page.evaluate(()=>pk.heard??[]),names=[...new Set(heard.map(h=>h[1]))],clip=`${out}/swing-${id}.mp4`;
      for(const n of names){const pcm=await page.evaluate(async n=>{const {createCuePlayer}=await import('./src3d/audio.js'),c=new OfflineAudioContext(1,44100,44100);createCuePlayer(c)(n);return [...(await c.startRendering()).getChannelData(0)];},n);fs.writeFileSync(`${dir}/${n}.f32`,Buffer.from(new Float32Array(pcm).buffer));}
      if(heard.length)execFileSync('ffmpeg',['-y','-loglevel','error','-i',`${dir}/silent.mp4`,...heard.flatMap(h=>['-f','f32le','-ar','44100','-ac','1','-i',`${dir}/${h[1]}.f32`]),'-filter_complex',heard.map((h,i)=>`[${i+1}]adelay=${Math.round((h[0]-film[0][0])*1000)}[s${i}];`).join('')+heard.map((h,i)=>`[s${i}]`).join('')+`amix=inputs=${heard.length}:normalize=0,apad[a]`,'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-shortest','-movflags','+faststart',clip]);
      else fs.copyFileSync(`${dir}/silent.mp4`,clip);
      console.log('sounds',heard.map(h=>`${h[1]} ${(h[0]-film[0][0]).toFixed(1)}s`).join(', ')||'none');fs.rmSync(dir,{recursive:true});
      console.log('clip',id,film.length,'frames',(film.at(-1)[0]-film[0][0]).toFixed(1)+' s');}
    const r=await page.evaluate(()=>({held:pk.held,camera:+pk.near.toFixed(1),grip:+(pk.grip??9).toFixed(2),shots:pk.shots}));
    r.shots.forEach(([c,s],i)=>{for(const [v,u] of [['chase',c],['side',s]])fs.writeFileSync(`${out}/swing-${id}-${i}-${v}.jpg`,Buffer.from(u.split(',')[1],'base64'));});delete r.shots;
    report.push({id,at:[Math.round(a.x),Math.round(a.y)],ropes:ropes.length,...r});console.log(id,`${new Set(r.held).size}/${ropes.length}`,'camera nearest',r.camera,'paws off the rope by at most',r.grip,JSON.stringify(r.held),a.run?'landed '+JSON.stringify(end):'');
  }
  fs.writeFileSync(`${out}/swing.json`,JSON.stringify({report,errors},null,1));console.log('errors',errors);
  await Promise.race([browser.close(),new Promise(q=>setTimeout(q,4000))]);process.exit(report.every(r=>new Set(r.held).size===r.ropes&&r.grip<.15)&&!errors.length?0:1);
})().catch(e=>{console.error(e.message);process.exit(1);});
