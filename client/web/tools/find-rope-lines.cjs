/** Finds lines of limbs to hang swinging ropes from (shared/activities/swing.js) in the running game, and prints them as JSON:
 * [[x, y, z of each knot], ...]. Same environment as puppet.cjs. A line is 3 to 6 limbs 6.5 to 13 m apart, turning gently, with clear
 * air along the way he swings and flies, room to run in, and no trail under it. Rerun after the forest is re-placed. */
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=metal','--enable-gpu']});const page=await browser.newPage({viewport:{width:480,height:300}});
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html');await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:240000});
  const r=await page.evaluate(()=>{
    const t=tumbler,g=(x,y)=>t.ground.height(x,y),trees=new Map(),seen=new Set(),L=[];
    for(const k of t.hitTest.trunks??[]){const q=k.trunk??k;if(Math.abs(q.x)<2000&&Math.abs(q.y)<2000)trees.set(Math.round(q.x)+','+Math.round(q.y),q);}
    for(const q of trees.values()){const z=g(q.x,q.y);if(!Number.isFinite(z)||z>700)continue;
      for(const b of t.hitTest.branchesNear([q.x,q.y,z+8],4.5)){if(seen.has(b.id))continue;seen.add(b.id);let best=null;
        // One knot a limb: the farthest out that is still thick enough.
        for(const p of b.path){const over=p[2]-g(p[0],p[1]),off=Math.hypot(p[0]-b.trunkBox.trunk.x,p[1]-b.trunkBox.trunk.y);if(over>5&&over<12&&p[3]>=.05&&off>1.3&&(!best||off>best.off))best={p,off,over};}
        if(best)L.push({x:best.p[0],y:best.p[1],z:best.p[2],over:best.over});}}
    const grid=new Map(),key=(x,y)=>Math.floor(x/13)+','+Math.floor(y/13);L.forEach((l,i)=>{const k=key(l.x,l.y);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(i);});
    // Clear for his body over the ground all along a stretch, the ground near level under it.
    const clear=(ax,ay,bx,by)=>{const n=Math.ceil(Math.hypot(bx-ax,by-ay)/2);let q=null;for(let k=0;k<=n;k++){const x=ax+(bx-ax)*k/n,y=ay+(by-ay)*k/n,h=g(x,y);if(!Number.isFinite(h)||t.ground.surface?.(x,y)==='trail')return false;
      const p=[x,y,h];if(q&&(Math.abs(h-q[2])>1.1||[1.3,2.6,3.9].some(e=>t.hitTest([q[0],q[1],q[2]+e],[x,y,h+e],.55))))return false;q=p;}return true;};
    const next=L.map(()=>null),links=i=>next[i]??=(()=>{const a=L[i],out=[];for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(const j of grid.get(key(a.x+u*13,a.y+v*13))??[]){const b=L[j],d=Math.hypot(b.x-a.x,b.y-a.y);
      if(d<6.5||d>13||Math.abs(b.z-a.z)>3.5||!clear(a.x,a.y,b.x,b.y))continue;out.push([j,Math.atan2(b.y-a.y,b.x-a.x)]);}return out;})();
    const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b))),lines=[];
    const go=(path,h,first)=>{const i=path.at(-1);if(path.length>=3){const a=L[path[0]],z=L[i];
        if(clear(a.x-Math.cos(first)*9,a.y-Math.sin(first)*9,a.x,a.y)&&clear(z.x,z.y,z.x+Math.cos(h)*9,z.y+Math.sin(h)*9))lines.push(path);}
      if(path.length<6)for(const [j,a] of links(i))if((h===null||turn(a,h)<.5)&&path.every(k=>Math.hypot(L[j].x-L[k].x,L[j].y-L[k].y)>6))go([...path,j],a,first??a);};
    const t0=performance.now();for(let i=0;i<L.length&&performance.now()-t0<150000;i++)go([i],null,null);
    const out=[];for(const p of lines.sort((a,b)=>b.length-a.length)){const c=L[p[p.length>>1]];if(out.every(q=>Math.hypot(L[q[q.length>>1]].x-c.x,L[q[q.length>>1]].y-c.y)>150))out.push(p);}
    return {limbs:L.length,found:lines.length,seconds:Math.round((performance.now()-t0)/1000),lines:out.map(p=>p.map(i=>[L[i].x,L[i].y,L[i].z].map(v=>+v.toFixed(2)))),over:out.map(p=>p.map(i=>+L[i].over.toFixed(1)))};});
  console.error(`${r.limbs} limbs, ${r.found} lines, ${r.lines.length} kept apart, ${r.seconds} s`);console.log(JSON.stringify(r));
  await Promise.race([browser.close(),new Promise(q=>setTimeout(q,4000))]);process.exit(0);
})().catch(e=>{console.error(e.message);process.exit(1);});
