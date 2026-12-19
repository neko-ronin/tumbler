/** The free-running rule as a player meets it: real W key presses at a boulder and a log, no puppet (a puppet sets input fields a
 * player's keys do not). Same environment as puppet.cjs. Exits 1 unless he goes over both. */
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu']});
  const page=await browser.newPage({viewport:{width:960,height:600}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html');
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
  let ok=true;
  for(const c of [{name:'boulder',at:[-186.06,625.79],dir:[-.1987,.98]},{name:'log',at:[1465.03,1696.7],dir:[.5525,.8335]}]){
    await page.evaluate(c=>{const t=tumbler,[dx,dy]=c.dir;t.arriveAt({arrive_xy_m:[c.at[0]-dx*11,c.at[1]-dy*11],facing_deg:Math.atan2(dx,dy)*180/Math.PI},{passesTime:false});
      const pk=window.pk={moves:0,top:0,far:-99};
      // Watches only: returning null leaves the player's own input in charge.
      t.navigation.puppet=s=>{if(s.wallPhase==='vault'&&pk.was!=='vault')pk.moves++;pk.was=s.wallPhase;pk.top=Math.max(pk.top,s.speed);pk.far=Math.max(pk.far,(s.x-c.at[0])*dx+(s.y-c.at[1])*dy);return null;};},c);
    await page.waitForTimeout(1500);await page.keyboard.down('KeyW');
    await page.waitForFunction(()=>pk.far>5,null,{timeout:6000}).catch(()=>{});await page.keyboard.up('KeyW');
    const r=await page.evaluate(()=>({moves:pk.moves,topSpeed:+pk.top.toFixed(1),past:+pk.far.toFixed(1)}));ok&&=r.moves>0&&r.past>3;console.log(c.name,JSON.stringify(r));
  }
  console.log(ok?'PASS':'FAIL','errors',errors);await Promise.race([browser.close(),new Promise(q=>setTimeout(q,4000))]);process.exit(ok&&!errors.length?0:1);
})().catch(e=>{console.error(e.message);process.exit(1);});
