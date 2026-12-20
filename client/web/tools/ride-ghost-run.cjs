/* Dev rider: race the Ghost Run in the running game with real key presses, and photograph it.
 *
 *   NODE_PATH=<playwright> TUMBLER_REVIEW_URL=http://127.0.0.1:8170 node client/web/tools/ride-ghost-run.cjs <out-dir>
 *     SECONDS=60   real seconds to ride for      FROM=1180  start this far along (metres), the ghost close behind
 *     ANSWER=1     brake for the shove and hop the sword, as a good player would
 *     QUERY=?ui=player   the page's query
 * Prints the race's own log. Exit 0 if the game raised no error. W, S, A, D, Space and E only: nothing is steered for it.
 */
const {chromium}=require('playwright'),fs=require('fs');
const out=process.argv[2],{SECONDS='60',FROM='0',ANSWER,QUERY='?view=tumble-hill'}=process.env;fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu']});
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const quit=async code=>{await Promise.race([browser.close(),new Promise(r=>setTimeout(r,5000))]);process.exit(code);};
  page.on('pageerror',e=>{console.log('PAGE ERROR',e.stack?.slice(0,600));quit(1);});
  page.on('console',m=>{const t=m.text();if(/World data changed/.test(t)){console.log(t.slice(0,200));quit(1);}if(/ghost_race/.test(t))console.log(t.replace(/.*?"event"/,'{"event"').replace(/"session_id".*?"pid":0,?/,'').slice(0,160));});
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8046')+'/client/web/scene.html'+QUERY);
  await page.waitForFunction(()=>window.tumbler?.ghostRace&&document.body.classList.contains('ready'),null,{timeout:240000});
  const shot=name=>page.screenshot({path:`${out}/${name}.jpg`,type:'jpeg',quality:80});
  await page.evaluate(()=>{const a=tumbler.raceCourse.line.at(6,-.8);tumbler.navigation.placeOnFoot(a.x,a.y,a.heading);});
  await page.waitForFunction(()=>/ghost/.test(document.querySelector('.race-prompt:not([hidden])')?.textContent??''),null,{timeout:30000});
  await shot('00-pad');await page.mouse.click(640,300);await page.keyboard.press('KeyE');
  const held=new Set(),hold=async(k,on)=>{if(on===held.has(k))return;on?held.add(k):held.delete(k);await page.keyboard[on?'down':'up'](k);};
  const began=Date.now();let n=1,seen='',hopped=0,next=0,jumped=!+FROM;
  while(Date.now()-began<SECONDS*1000){
    const q=await page.evaluate(()=>{
      const r=tumbler.ghostRace.state,s=tumbler.navigation.state;if(!r)return null;
      const L=tumbler.raceCourse.line,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),v=Math.hypot(s.vx??0,s.vy??0),a=L.at(r.player.s+3+v*.55,-.5);
      let bend=0;for(let k=2;k<22;k+=4)bend=Math.max(bend,Math.abs(wrap(L.at(r.player.s+k+5).heading-L.at(r.player.s+k).heading))/5);
      return {phase:r.phase,s:r.player.s,t:r.t,v,off:wrap(Math.atan2(a.y-s.y,a.x-s.x)-s.heading),max:Math.min(13,Math.sqrt(7/Math.max(bend,.001))),mode:r.ghost.mode,act:r.ghost.act?.kind,move:r.ghost.act?.phase,at:r.ghost.act?.t,down:!!s.tumble};});
    if(!q||q.phase==='done')break;
    if(!jumped&&q.phase==='racing'){jumped=true;await page.evaluate(f=>{const a=tumbler.raceCourse.line.at(f),r=tumbler.ghostRace.state;tumbler.navigation.placeOnUnicycle(a.x,a.y,a.heading);r.player.s=f;r.ghost.clock=f/10.45;},+FROM);}
    const brake=ANSWER&&q.act==='shove'&&q.move==='windup';
    await hold('KeyW',q.phase==='racing'&&q.v<q.max&&!brake);await hold('KeyS',q.v>q.max+1||!!brake);await hold('KeyA',q.off>.06);await hold('KeyD',q.off<-.06);
    if(ANSWER&&q.act==='spokes'&&q.move==='windup'&&q.at>.6&&Date.now()-hopped>900){hopped=Date.now();await page.keyboard.press('Space');}
    const key=[q.phase,q.mode,q.act,q.move&&q.move+(q.move==='windup'&&q.at>.35?'2':''),q.down?'down':''].filter(Boolean).join('-');
    if(key!==seen||Date.now()>next){next=Date.now()+5000;await shot(`${String(n++).padStart(2,'0')}-${key}-${Math.round(q.s)}m`);}seen=key;
    await page.waitForTimeout(16);
  }
  for(const k of [...held])await hold(k,false);console.log('drawn',JSON.stringify(await page.evaluate(()=>{let on=0,all=0;tumbler.scene.traverse(n=>{if(n.name==='ghost_rider')n.traverse(m=>{if(m.isMesh){all++;on+=m.name?1:0;}});});return {ghost_meshes:on,course_bales:tumbler.raceCourse.course.bales.length,frame:tumbler.renderer?.info?.render??null};})));await quit(0);
})().catch(e=>{console.error(e.message);process.exit(1);});
