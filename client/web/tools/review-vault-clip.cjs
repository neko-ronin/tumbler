/** Clips of him running at the landscape's rocks and logs, from the player's camera (same environment as puppet.cjs).
 * CLIPS is JSON [{name, at:[x,y], dir:[dx,dy], from, to}] in metres along dir; OLD_REV=<commit> serves that commit's wall.js (the "before").
 * Frames are drawn at the page's own pace and stamped with game time; ffmpeg joins them. Writes OUT/<name>.mp4 and <name>.jpg. */
const fs=require('fs'),{execFileSync}=require('child_process'),{chromium}=require('playwright'),out=process.env.OUT||'output/puppet/natural/clips';
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu']});
  const page=await browser.newPage({viewport:{width:960,height:600}});
  if(process.env.OLD_REV){const body=execFileSync('git',['show',process.env.OLD_REV+':shared/activities/wall.js']);await page.route('**/shared/activities/wall.js*',r=>r.fulfill({body,contentType:'text/javascript'}));}
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html');
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
  for(const c of JSON.parse(process.env.CLIPS)){
    await page.evaluate(c=>{const t=tumbler,[dx,dy]=c.dir,pk=window.pk={done:false,clock:0,last:performance.now(),settle:2.5,frames:[]},canvas=document.querySelector('canvas');
      t.arriveAt({arrive_xy_m:[c.at[0]+dx*c.from,c.at[1]+dy*c.from],facing_deg:Math.atan2(dx,dy)*180/Math.PI},{passesTime:false});
      t.navigation.puppet=s=>{const now=performance.now(),dt=Math.min(.05,(now-pk.last)/1000);pk.last=now;if(pk.done)return null;
        if((pk.settle-=dt)>0)return {x:0,y:0};pk.clock+=dt;
        const at=pk.clock,e=t.camera.position;pk.near=Math.min(pk.near??99,Math.hypot(e.x-s.x,e.y-s.z-1,e.z+s.y));queueMicrotask(()=>pk.frames.push([at,canvas.toDataURL('image/jpeg',.9)]));
        const along=(s.x-c.at[0])*dx+(s.y-c.at[1])*dy;if(along>c.to||pk.clock>(c.max??5)){pk.done=true;return null;}return {x:dx,y:dy,run:true};};},c);
    await page.waitForFunction(()=>pk.done,null,{timeout:120000});
    const frames=await page.evaluate(()=>pk.frames),dir=`${out}/${c.name}.frames`;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir);
    let list='';frames.forEach(([t,u],i)=>{fs.writeFileSync(`${dir}/${i}.jpg`,Buffer.from(u.split(',')[1],'base64'));list+=`file '${i}.jpg'\nduration ${((frames[i+1]?.[0]??t+.4)-t).toFixed(4)}\n`;});
    fs.writeFileSync(`${dir}/list.txt`,list);
    execFileSync('ffmpeg',['-y','-loglevel','error','-f','concat','-i',`${dir}/list.txt`,'-vf','fps=30,format=yuv420p','-c:v','libx264','-crf','30','-movflags','+faststart',`${out}/${c.name}.mp4`]);
    fs.copyFileSync(`${dir}/${frames.length>>1}.jpg`,`${out}/${c.name}.jpg`);fs.rmSync(dir,{recursive:true});
    console.log(c.name,'camera nearest',(await page.evaluate(()=>pk.near)).toFixed(2)+' m',frames.length,'frames',frames.at(-1)[0].toFixed(2)+' s',fs.statSync(`${out}/${c.name}.mp4`).size);
  }
  await Promise.race([browser.close(),new Promise(q=>setTimeout(q,5000))]);process.exit(0);
})();
