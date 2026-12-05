/** Matched stills for the atmospherics review: every light preset from the same poses, clock pinned, clouds kept.
 * NODE_PATH=<existing node_modules> node client/web/tools/review-atmospherics.cjs <label> [light,light,...] [pose,pose,...]
 * TUMBLER_REVIEW_URL selects the server (default 8170); output/playwright/atmospherics/<label>-<light>-<pose>.png
 * Poses are given in map metres (x east, y north) with an eye height above the drawn ground; the scene is
 * x east, y up, z = -north. `sun` aims at the preset's key light (sun or moon) from under the village canopy.
 */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const label=process.argv[2]||'candidate',out=path.resolve('output/playwright/atmospherics');fs.mkdirSync(out,{recursive:true});
const lights=(process.argv[3]||'golden,day,dusk').split(',');
const poses={
 village:{eye:[-690,402,1.7],target:[-770,255,6]},        // village edge toward the island
 lake:{eye:[-430,-200,1.7],target:[-700,330,20]},          // lake shore toward island and village
 beams:{tree:[-480,330],sun:true,yaw:.6},                  // the same stand, the light 35 degrees off to the side
 sun:{tree:[-480,330],sun:true},
 stand:{stand:[-700,450],sun:true,pitch:.12},              // inside the densest stand near the village, up toward the light                           // behind a redwood from the key light (crown backlit), facing it
 aerial:{eye:[-150,-150,230],target:[-850,650,40]},        // over the valley toward the hills
 sky:{eye:[-430,-200,1.7],sun:true,horizon:true,pitch:-.08},            // from the lake shore toward the key light: the sun, or the moon
 ropes:{eye:[-736,392,1.7],target:[-760,280,3]},            // on the shore path under the lights toward the island
 ring:{eye:[-708,440,1.7],target:[-708,492,5]},             // inside the village ring, looking up the clearing
 ringwide:{eye:[-742,418,9],target:[-706,470,1]},        // over the ring from beside the village
 wraps:{eye:[-712,318,9],target:[-768,250,7]},              // from above the channel toward the island's wrapped trees
};
const only=process.argv[4]?process.argv[4].split(','):Object.keys(poses);
const deadline=setTimeout(()=>{console.error('capture deadline passed');process.exit(2);},900000);
(async()=>{
 const browser=await chromium.launch({headless:false,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),
  args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1}),errors=[],report={label,views:{},errors};
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.addInitScript(()=>Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[]}));
 try{
  await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/scene.html'+(process.env.REVIEW_QUERY||''));
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:300000});
  report.files=await page.evaluate(async()=>{
   const t=tumbler,{style}=await import('./src3d/style.js');t.navigation.select('orbit');
   const adaptive=document.getElementById('adaptive');if(adaptive)adaptive.checked=false;
   t.navigation.update=()=>{};t.controls.enabled=false;t.flightRig.group.visible=false;t.character.object.visible=false;
   Object.defineProperty(style.time,'value',{get:()=>40,set:()=>{}});
   const g=(x,y)=>t.ground.height(x,y)??0;
   const placement=await(await fetch('../../shared/world/out/placement.json')).json();
   const trees=placement.instances.filter(i=>i.kind==='redwood');
   window.atmosAim=pose=>{
    let eye,target;
    if(pose.stand){
     // The densest canopy (forestSoil, the crown-shade field) on dry ground within 900 m of the spot.
     let best=-1;const [cx,cy]=pose.stand;
     for(let dx=-900;dx<=900;dx+=30)for(let dy=-900;dy<=900;dy+=30){const x=cx+dx,y=cy+dy,c=t.forestSoil.sample(x,y)??0;
      if(c>best&&g(x,y)>33&&!t.walkHeight.waterAt?.(x,y)){best=c;eye=[x,g(x,y)+1.7,-y];}}
    }else if(pose.tree){
     // The redwood nearest the spot, and the eye 24 m from it away from the key light: a backlit crown.
     // Far enough back that the key light shines through the crown 40 m up, not past the trunk; the nearest
     // redwood to the spot whose eye point stands on dry ground.
     const [px,py]=pose.tree,s=style.sun.value,h=Math.hypot(s.x,s.z),d=Math.min(140,Math.max(24,40*h/Math.max(.05,s.y)));
     const sorted=trees.slice().sort((a,b)=>Math.hypot(a.position_m[0]-px,a.position_m[1]-py)-Math.hypot(b.position_m[0]-px,b.position_m[1]-py));
     for(const tree of sorted){const ex=tree.position_m[0]-s.x/h*d,ey=tree.position_m[1]+s.z/h*d,base=g(tree.position_m[0],tree.position_m[1]);
      // Dry, roughly level with the tree's foot (not on a cliff), and with open air between the eye and the crown.
      if(g(ex,ey)>33&&!t.walkHeight.waterAt?.(ex,ey)&&Math.abs(g(ex,ey)-base)<12&&[.25,.5,.75].every(k=>g(ex+(tree.position_m[0]-ex)*k,ey+(tree.position_m[1]-ey)*k)<base+8)){eye=[ex,g(ex,ey)+1.7,-ey];break;}}
    }else{const [ex,ey,eh]=pose.eye;eye=[ex,g(ex,ey)+eh,-ey];}
    // After sunset (blue hour, twilight) the sky pose looks along the horizon to where the sun went down.
    const set=pose.horizon&&style.twilight.value.x>0&&style.twilight.value.z<.5?style.skySun.value.clone().setY(0).normalize():null;
    if(pose.sun){const s=set??style.sun.value,c=Math.cos(pose.yaw??0),n=Math.sin(pose.yaw??0);target=[eye[0]+(s.x*c-s.z*n)*100,eye[1]+(s.y+(pose.pitch??0))*100,eye[2]+(s.x*n+s.z*c)*100];}
    else{const [tx,ty,th]=pose.target;target=[tx,g(tx,ty)+th,-ty];}
    t.camera.position.fromArray(eye);t.controls.setTarget?.(...target);t.camera.lookAt(...target);t.camera.fov=60;t.camera.updateProjectionMatrix();t.camera.updateMatrixWorld();
    t.forest.update(t.camera,t.camera.position);
   };
   return Object.keys(t.provenance.files).length;
  });
  for(const light of lights){
   // A rolling bank is held fully arrived for stills; in play it rolls in over a couple of minutes.
   // PALETTE=warm|christmas picks the rope lights' colours through the dev UI's own switch.
   if(process.env.PALETTE)await page.evaluate(v=>{const e=document.getElementById('rope-palette');e.value=v;e.dispatchEvent(new Event('change'));},process.env.PALETTE);
   await page.evaluate(l=>{tumbler.setLight(l);document.getElementById('light').value=l;tumbler.cloudPass.air.uniforms.uArrival.value.x=1;tumbler.lightPresets[l].air&&(tumbler.lightPresets[l].air.rollIn=0);},light);
   for(const name of only){
    await page.evaluate(p=>atmosAim(p),poses[name]);await page.waitForTimeout(3000);
    // ROLL=0.5,0.7,...: the same view at each stage of the bank's arrival (the rolling-in sequence).
    for(const stage of (process.env.ROLL?process.env.ROLL.split(','):[null])){
     if(stage!==null){await page.evaluate(v=>{tumbler.cloudPass.air.uniforms.uArrival.value.x=+v;},stage);await page.waitForTimeout(1200);}
     const key=`${light}${process.env.PALETTE?'-'+process.env.PALETTE:''}-${name}${stage!==null?'-roll'+stage:''}`;
     await page.screenshot({path:`${out}/${label}-${key}.png`});report.views[key]={...poses[name],sunSeen:await page.evaluate(()=>tumbler.sunSeen?.())};
    }
   }
  }
 }catch(e){errors.push(String(e));}
 if(!Object.keys(report.views).length)report.empty='no view was captured';
 fs.writeFileSync(`${out}/${label}-report.json`,JSON.stringify(report,null,1));
 console.log(JSON.stringify({label,views:Object.keys(report.views).length,errors:errors.slice(0,5)}));
 clearTimeout(deadline);
 await Promise.race([browser.close(),new Promise(r=>setTimeout(r,8000))]);
 process.exit(Object.keys(report.views).length?0:1);
})();
