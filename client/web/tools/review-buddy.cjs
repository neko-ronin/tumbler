/** Kuri beside Ronin in the real game, by real key presses: stands, walks, runs, is left behind and swims, then goes home with him, where a beat of his story plays and is still remembered after a reload. Same environment as puppet.cjs.
 * NODE_PATH=<existing node_modules> node client/web/tools/review-buddy.cjs [out-dir]
 * AT=x,y,facing picks the ground, WATER=x,y,facing a bank with water ahead. Exits 1 if he loses Ronin, or anything threw. */
const {chromium}=require('playwright'),fs=require('node:fs');
const out=process.argv[2]||'output/playwright/buddy';fs.mkdirSync(out,{recursive:true});
const at=(process.env.AT||'0,-1024,0').split(',').map(Number),water=process.env.WATER?.split(',').map(Number);
const deadline=setTimeout(()=>{console.error('deadline');process.exit(2);},540000);
(async()=>{
  const browser=await chromium.launch({headless:!process.env.HEADED,executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600));});
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html',{timeout:300000});
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:400000});
  await page.evaluate(()=>{const s=document.createElement('style');s.textContent='#version,#fps-readout{display:none!important}';document.head.appendChild(s);
    window.watch={rows:[],go:false};let last=performance.now();
    (function tick(now){const t=tumbler,b=t.buddy.buddy,p=t.navigation.state;if(watch.go&&p&&b.state)watch.rows.push([now-last,Math.hypot(p.x-b.state.x,p.y-b.state.y),p.speed??0,b.state.speed,b.act.clip,t.buddy.object.visible,b.state.z-(t.ground.height(b.state.x,b.state.y)??b.state.z),b.moved]);last=now;requestAnimationFrame(tick);})(last);});
  const place=a=>page.evaluate(([x,y,f])=>tumbler.arriveAt({arrive_xy_m:[x,y],facing_deg:f},{passesTime:false}),a),wait=ms=>page.waitForTimeout(ms);
  const shot=async n=>{await page.screenshot({path:`${out}/${n}.png`,timeout:60000});};
  const during=async(name,keys,ms,shots=[])=>{
    await page.evaluate(()=>{watch.rows=[];watch.go=true;});for(const k of keys)await page.keyboard.down(k);
    let t=0;for(const s of shots){await wait(s-t);t=s;await shot(`${name}-${s}`);}await wait(Math.max(0,ms-t));for(const k of keys)await page.keyboard.up(k);
    const r=await page.evaluate(()=>{watch.go=false;const r=watch.rows,g=r.map(q=>q[1]),ms=r.map(q=>q[0]).sort((a,b)=>a-b),clips={};for(const q of r)clips[q[4]]=(clips[q[4]]??0)+1;
      return {frames:r.length,ms50:+ms[ms.length>>1]?.toFixed(1),gapMax:+Math.max(...g).toFixed(1),gapEnd:+g.at(-1)?.toFixed(1),ronin:+Math.max(...r.map(q=>q[2])).toFixed(1),kuri:+Math.max(...r.map(q=>q[3])).toFixed(1),drawn:+(r.filter(q=>q[5]).length/r.length).toFixed(2),arrivals:r.filter(q=>q[7]).length,clips,said:tumbler.buddy.buddy.said?.text??null};});
    console.log(name,JSON.stringify(r));return r;};
  let ok=true;await place(at);
  await during('meet',[],9000,[5000,9000]);
  const walk=await during('walk',['KeyW'],7000,[3500,6500]);ok&&=walk.gapEnd<8;
  await during('stop',[],4500,[4500]);
  const run=await during('run',['ShiftLeft','KeyW'],8000,[3000,7000]);ok&&=run.gapEnd<12;
  await during('rest',[],5000,[5000]);
  const turn=await page.evaluate(()=>{const t=tumbler,b=t.buddy.buddy.state,p=t.navigation.state;return [p.x,p.y,b.x,b.y];});console.log('end',turn.map(v=>+v.toFixed(1)).join(' '));
  if(water){await place(water);await during('bank',[],5000,[5000]);const w=await during('swim',['KeyW'],12000,[6000,12000]);ok&&=w.gapEnd<14;await during('float',[],4000,[4000]);}
  // Home: the homestead they share. The story there must play, and a reload must not play it again.
  const home=await page.evaluate(()=>tumbler.buddy.buddy.config.home.xy_m);await place([home[0]+Number(process.env.HOME_DX||0),home[1]+Number(process.env.HOME_DY||-13),process.env.HOME_FACING||90]);
  const beat=await page.waitForFunction(()=>{const b=tumbler.buddy.buddy;return b.beat?.beat.id==='our_door'&&b.said?.text;},null,{timeout:120000}).then(h=>h.jsonValue(),()=>null);
  await wait(1200);await shot('home');await page.waitForFunction(()=>tumbler.buddy.buddy.mind.memory.first.story_our_door!==undefined,null,{timeout:30000}).catch(()=>{});
  const mind=await page.evaluate(async()=>{const {observe}=await import('../../../shared/npc/buddy.js').catch(()=>import('/shared/npc/buddy.js'));return observe(tumbler.buddy.buddy);});console.log('home',beat,JSON.stringify({needs:mind.needs,mood:mind.mood,facts:mind.facts,told:mind.told,situation:mind.situation}));
  await page.reload({timeout:300000});await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:400000});
  const kept=await page.evaluate(()=>Object.keys(tumbler.buddy.buddy.mind.memory.first));console.log('after reload',kept.join(' '));ok&&=!!beat&&kept.includes('story_our_door');
  console.log(ok&&!errors.length?'PASS':'FAIL','errors',errors);clearTimeout(deadline);
  await Promise.race([browser.close(),new Promise(q=>setTimeout(q,4000))]);process.exit(ok&&!errors.length?0:1);
})().catch(e=>{console.error(e.message);process.exit(1);});
