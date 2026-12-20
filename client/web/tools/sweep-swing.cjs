/** Crosses every rope line by the game's own rules, in the page but without drawing, at 60 and 20 steps a second and three moments of letting go
 * (the gorge both ways), then measures the rope sounds. The same on a busy computer as on a quiet one; review-swing.cjs is the one with real keys.
 * Same environment as puppet.cjs. */
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--use-angle=metal','--enable-gpu']});const p=await b.newPage({viewport:{width:320,height:200}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html',{timeout:300000});await p.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:600000});
console.log(await p.evaluate(async()=>{const {stepMoves}=await import('/shared/activities/moves.js'),cfg=(await (await fetch('/shared/characters/player.json')).json()).walk,t=tumbler,g=(x,y)=>t.ground.height(x,y),w={height:g,floorHeight:g,hitTest:t.hitTest,waterAt:()=>null,ropes:t.ropeSwings.near},out=[],m=new Map();
 for(const r of t.ropeSwings.ropes){const k=r.id.split('.')[0];m.set(k,[...(m.get(k)??[]),r]);}
 const unit=(a,b)=>{const l=Math.hypot(b.x-a.x,b.y-a.y)||1;return [(b.x-a.x)/l,(b.y-a.y)/l];};let bad=0,all=0;
 for(const [id,L] of m)for(const way of id==='g'?['there','back']:['there']){const line=way==='back'?[...L].reverse():L,res=[];
  for(const dt of [1/60,.05])for(const lead of [0,.1,.2]){const a=line[0],d=a.run??(way==='back'?[-1,0]:unit(a,line[1])),e=line.at(-1),q=way==='back'?[-1,0]:a.run??unit(line.at(-2),e),goal={x:e.x+q[0]*12,y:e.y+q[1]*12};
   let s={x:a.x-d[0]*9,y:a.y-d[1]*9,heading:Math.atan2(d[1],d[0]),speed:8,vx:d[0]*8,vy:d[1]*8,grounded:true},T=0,press=-9,ready=0,held=new Set(),was=null;s.z=s.groundZ=g(s.x,s.y);
   for(;T<45;T+=dt){const on=s.mode==='swing'&&!s.fly?line.findIndex(r=>r.id===s.rope.id):-1;if(on>=0)held.add(on);const i=held.size?Math.max(...held):-1,aim=i<0?a:line[i+1]??goal,u=unit(s,aim);
    if(i<0&&press<0&&Math.hypot(a.x-s.x,a.y-s.y)<(a.run||way==='back'?4.6:3.7))press=T;
    if(on>=0&&s.handV[2]>.5&&s.handV[0]*u[0]+s.handV[1]*u[1]>1.5){ready=ready||T;if(T-ready>=lead&&T-press>.4){press=T;ready=0;}}else ready=0;
    s=stepMoves(s,{x:u[0],y:u[1],stick:[0,1],run:false,run_amount:1,jump:T-press<.11},dt,cfg,w);if(held.size&&s.mode!=='swing'&&s.grounded)break;}
   all++;const ok=held.size===line.length&&s.grounded;if(!ok)bad++;res.push(`${held.size}${ok?'':'!'}`);}
  out.push(`line ${id} ${way} (${line.length} ropes): ${res.join(' ')}`);}
 out.push(`not crossed: ${bad} of ${all}`);
 const {createCuePlayer}=await import('./src3d/audio.js');for(const n of ['rope_grab','rope_creak','rope_go','swish']){const c=new OfflineAudioContext(1,44100,44100);createCuePlayer(c)(n);const d=(await c.startRendering()).getChannelData(0);let k=0;for(const v of d)k=Math.max(k,Math.abs(v));out.push(`${n} peak ${k.toFixed(3)}`);}
 return out.join('\n');}));
await Promise.race([b.close(),new Promise(r=>setTimeout(r,4000))]);process.exit(0);})().catch(e=>{console.error(e.message);process.exit(1);});
