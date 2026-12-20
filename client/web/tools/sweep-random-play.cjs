/** 400 rounds of random play by the game's own rules, each followed by a run at a rope: whatever he did before, he must still be able to catch it.
 * Same environment as puppet.cjs. */
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--use-angle=metal','--enable-gpu']});const p=await b.newPage({viewport:{width:480,height:300}});
await p.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html',{timeout:300000});await p.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:600000});
console.log(JSON.stringify(await p.evaluate(async()=>{const {stepMoves}=await import('/shared/activities/moves.js'),cfg=(await (await fetch('/shared/characters/player.json')).json()).walk,t=tumbler,g=(x,y)=>t.ground.height(x,y);
 const world={height:g,floorHeight:g,hitTest:t.hitTest,waterAt:()=>null,ropes:t.ropeSwings.near},R=t.ropeSwings.ropes,lines={};for(const r of R)(lines[r.id.split('.')[0]]??=[]).push(r);
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,modes={},bad=[];let ok=0,fresh=0;
 const tryCatch=(state,a,b)=>{const d=Math.hypot(b.x-a.x,b.y-a.y),e=[(b.x-a.x)/d,(b.y-a.y)/d];let s={...state,x:a.x-e[0]*7.5,y:a.y-e[1]*7.5,heading:Math.atan2(e[1],e[0]),vx:0,vy:0,vz:0,speed:0,grounded:true,jumpPhase:'grounded'};s.z=s.groundZ=g(s.x,s.y);
   for(let i=0;i<150;i++){const far=Math.hypot(s.x-a.x,s.y-a.y);s=stepMoves(s,{x:e[0],y:e[1],stick:[0,1],run:false,run_amount:1,jump:far<3.5},1/60,cfg,world);if(s.mode==='swing')return true;}return false;};
 const good=Object.values(lines).filter(([a,b])=>tryCatch({},a,b));
 for(let k=0;k<400;k++){const [a,b]=good[k%good.length];let s={x:a.x-4,y:a.y-3,z:0,heading:0,speed:0,grounded:true};s.z=g(s.x,s.y);let inp={x:1,y:0};
  for(let i=0;i<900;i++){if(i%18===0){const w=rnd()*7;inp={x:Math.cos(w),y:Math.sin(w),stick:[0,1],run:rnd()<.3,run_amount:rnd()<.8?1:0,jump:rnd()<.5,tuck:rnd()<.08,slide:rnd()<.08};}
    s=stepMoves(s,{...inp,branch:rnd()<.04},1/60,cfg,world);modes[s.mode??'foot']=(modes[s.mode??'foot']??0)+1;}
  // settle on foot, then run at a rope
  for(let i=0;i<600&&(s.mode&&s.mode!=='ground'||!s.grounded);i++)s=stepMoves(s,{x:0,y:0,stick:[0,0],jump:s.mode&&i%40<4,tuck:s.mode==='swing'},1/60,cfg,world);
  if(s.mode&&s.mode!=='ground'||!s.grounded){fresh++;continue;}
  if(tryCatch(s,a,b))ok++;else bad.push({k,mode:s.mode,sliding:s.sliding,dodging:s.dodging,jumpPhase:s.jumpPhase,cool:s.ropeCooldown,bal:s.balance?.phase});}
 return {linesUsable:good.length,ok,stuck:bad.length,notSettled:fresh,modes,bad:bad.slice(0,6)};})));
await Promise.race([b.close(),new Promise(r=>setTimeout(r,4000))]);process.exit(0);})().catch(e=>{console.error(e.message);process.exit(1);});
