/** Runs the linked routes' open legs (climb-routes.js) through the game's own rules, in the page but without drawing, RUNS times each from a little
 * to either side, stick held at a run and no jump pressed, and lists every place that holds him up and what stands there. Same environment as
 * puppet.cjs. A quick check while placing things; review-route.cjs is the one with real keys. */
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu']});const page=await browser.newPage({viewport:{width:480,height:300}});
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html');await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:120000});
  const r=await page.evaluate(async runs=>{
    const {stepMoves}=await import('/shared/activities/moves.js'),{LINKED_ROUTES}=await import('./src3d/climb-routes.js'),cfg=(await (await fetch('/shared/characters/player.json')).json()).walk;
    const t=tumbler,g=(x,y)=>t.ground.height(x,y),world={height:g,floorHeight:g,hitTest:t.hitTest,waterAt:()=>null},out=[];
    for(const route of LINKED_ROUTES)for(const leg of route.legs)for(let n=0;n<runs;n++){
      const off=(n/(runs-1||1)-.5)*3,pts=leg.map((p,i)=>{const a=leg[Math.max(0,i-1)],b=leg[Math.min(leg.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [p[0]-(b[1]-a[1])/l*off,p[1]+(b[0]-a[0])/l*off];});
      let s={x:pts[0][0],y:pts[0][1],heading:0,speed:0,grounded:true},k=1,slow=0,T=0,since=0,was='',moves=0,gap=0,worst=0;s.z=s.groundZ=g(s.x,s.y);const held=[];
      for(;T<120&&k<pts.length;T+=1/60){
        const [x,y]=pts[k],d=Math.hypot(x-s.x,y-s.y);if(d<3){k++;since=T;continue;}
        if(T-since>14){held.push(`no way on from ${s.x.toFixed(0)},${s.y.toFixed(0)} to ${x.toFixed(0)},${y.toFixed(0)} ${s.mode??'foot'} ${s.wallPhase??''} ${s.balance?.phase??''}`);k++;since=T;s={x,y,heading:s.heading,speed:0,grounded:true};s.z=s.groundZ=g(x,y);continue;}
        s=stepMoves(s,{x:(x-s.x)/d,y:(y-s.y)/d,stick:[0,1],run:false,run_amount:1,jump:false},1/60,cfg,world);
        const m=s.wallPhase==='vault'?'v':'';if(m&&!was){moves++;worst=Math.max(worst,gap);gap=0;}if(!m)gap+=1/60;was=m;
        slow=(s.speed??0)<1.5&&(!s.mode||s.mode==='ground')?slow+1/60:0;
        if(slow>.35){const e=[(x-s.x)/d,(y-s.y)/d],hits=new Set();for(const h of [.3,.8,1.3])for(const q of [.6,1.2,2]){const z=t.hitTest([s.x,s.y,s.z+h],[s.x+e[0]*q,s.y+e[1]*q,s.z+h],.35);if(z)hits.add((z.kind??(z.trunk?'tree':'?'))+' '+(z.id??''));}
          const top=t.hitTest.floor?.(s.x+e[0]*1.6,s.y+e[1]*1.6,s.z+6,s.z);held.push(`${s.x.toFixed(0)},${s.y.toFixed(0)} ${[...hits].join(' + ')||'nothing: '+(s.balance?.phase??'')} top ${top==null?'-':(top-s.z).toFixed(1)}`);
          // Set him past it and carry on.
          s={x:s.x+e[0]*5,y:s.y+e[1]*5,heading:s.heading,speed:0,grounded:true};s.z=s.groundZ=g(s.x,s.y);slow=0;}
      }
      out.push({route:route.name,leg:leg[0].join(),off:+off.toFixed(1),done:k>=pts.length,s:+T.toFixed(0),moves,gap:+Math.max(worst,gap).toFixed(1),held});}
    return out;},+(process.env.RUNS||7));
  for(const q of r)console.log(q.route,q.leg,'off',q.off,q.done?`${q.s} s`:'NOT DONE',`${q.moves} moves, longest gap ${q.gap} s`,q.held.length?'HELD '+q.held.join(' | '):'');
  console.log('held up',r.reduce((n,q)=>n+q.held.length,0),'times in',r.length,'runs');
  await Promise.race([browser.close(),new Promise(q=>setTimeout(q,4000))]);process.exit(0);
})().catch(e=>{console.error(e.message);process.exit(1);});
