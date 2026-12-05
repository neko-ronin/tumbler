/* Camera hunt: puppets for the player and for a cat playing tag, set out in arrangements that are hard on the
 * chase camera, and every frame of the game's own camera scored for what makes a bad view.
 *
 *   NODE_PATH=<playwright> TUMBLER_REVIEW_URL=http://127.0.0.1:8193 node client/web/tools/camera-hunt.cjs [out-dir] [scenario ...]
 *
 * The player is steered through navigation.puppet (the same walking, stairs, collision and camera as a player);
 * the cat (Pip) is put into a game of tag and placed each frame through folk.api.drive, so the tag camera, its
 * label, marker and spotlight all run for real. Per frame it records:
 *   inside   the eye inside a solid (collision shapes)          blocked  a solid or the ground between eye and him
 *   close    the eye under 1.3 m from his chest                  lost     the tag cat off screen or behind the eye
 *   hidden   a solid or the ground between eye and the cat       snap     the view turning faster than 4 rad/s
 *   label    the tag label's pointer over 80 px from the cat it names
 *   steep    looking down steeper than 60 degrees
 * Writes <out>/hunt.json (per scenario: counts, worst moments) and <out>/<scenario>-<k>.png at fixed times and
 * at the first frame of each kind of fault. Exit 0 always; read the report.
 */
const fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const out=path.resolve(process.argv[2]||'output/camera-hunt');fs.mkdirSync(out,{recursive:true});
const only=new Set(process.argv.slice(3));
const url=(process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8193')+'/client/web/scene.html?ui=player';
const placement=JSON.parse(fs.readFileSync(path.join(__dirname,'../../../shared/world/out/placement.json'),'utf8')).instances;
const at=i=>i.position_m;
const village=placement.find(i=>i.asset.endsWith('/village_tree.glb'));
const house=placement.find(i=>i.kind==='homestead'&&i.asset.startsWith('village/'));
const dome=placement.find(i=>i.kind==='dome');
const redwood=placement.filter(i=>i.kind==='redwood').sort((a,b)=>Math.hypot(...at(a).slice(0,2).map((v,k)=>v-at(village)[k]))-Math.hypot(...at(b).slice(0,2).map((v,k)=>v-at(village)[k])))[3];

/* A scenario: where he starts (x, y, heading), how he is steered (`player(t, s, site)` → {x, y, run, jump} in the
 * world frame, or a target {to: [x, y]}), and where the cat is (`cat(t, s, site)` → [x, y] or [x, y, z]; null for no
 * game). Functions are sent to the page as source, so they use only their arguments and Math. */
const SCENARIOS=[
  {name:'meadow-circle',open:true,note:'open ground; the cat circles him at 3 m, then 12 m (at a cat\'s top speed, 4-5 m/s), while he runs straight',site:[...at(house).slice(0,2)].map((v,k)=>v+(k?-60:40)),seconds:10,
    player:'(t,s)=>({x:1,y:0,run:true})',cat:'(t,s)=>{const r=t<5?3:12,a=t<5?t*1.4:7+(t-5)*.45;return [s.x+r*Math.cos(a),s.y+r*Math.sin(a)];}'},
  {name:'cat-between',open:true,note:'the cat between the camera and him, close behind his back as he runs',site:[...at(house).slice(0,2)].map((v,k)=>v+(k?-60:40)),seconds:7,
    player:'(t,s)=>({x:Math.cos(t*.3),y:Math.sin(t*.3),run:true})',cat:'(t,s)=>[s.x-1.6*Math.cos(t*.3),s.y-1.6*Math.sin(t*.3)]'},
  {name:'cat-ahead-far',open:true,note:'the cat 25 m ahead; he runs at it, then turns his back',site:[...at(house).slice(0,2)].map((v,k)=>v+(k?-60:40)),seconds:8,
    player:'(t,s,c)=>t<4?{x:1,y:0,run:true}:{x:-1,y:0,run:true}',cat:'(t,s,c)=>[c.x0+40,c.y0]'},
  {name:'redwood-hide',note:'the cat circles a redwood trunk opposite him while he circles too',site:at(redwood).slice(0,2),trunk:true,seconds:10,
    player:'(t,s,c)=>{const a=t*.5,r=4.5;return {to:[c.x+r*Math.cos(a),c.y+r*Math.sin(a)],run:false};}',cat:'(t,s,c)=>{const a=t*.5+Math.PI,r=4.5;return [c.x+r*Math.cos(a),c.y+r*Math.sin(a)];}'},
  {name:'house-corner',note:'he runs round a homestead; the cat chases 4 m behind',site:at(house).slice(0,2),building:true,seconds:12,
    player:'(t,s,c)=>{const a=t*.45,r=c.r+2.5;return {to:[c.x+r*Math.cos(a),c.y+r*Math.sin(a)],run:true};}',cat:'(t,s,c)=>{const a=t*.45-.5,r=c.r+2.5;return [c.x+r*Math.cos(a),c.y+r*Math.sin(a)];}'},
  {name:'house-wall',note:'he stands with his back to a homestead wall; the cat on the far side of the house',site:at(house).slice(0,2),building:true,seconds:6,
    player:'(t,s,c)=>({to:[c.x+c.r+.8,c.y],run:false})',cat:'(t,s,c)=>[c.x-c.r-3,c.y+Math.sin(t)*2]'},
  {name:'dome-run',note:'running along a dome; the cat on its other side',site:at(dome).slice(0,2),building:true,seconds:10,
    player:'(t,s,c)=>{const a=t*.35,r=c.r+2;return {to:[c.x+r*Math.cos(a),c.y+r*Math.sin(a)],run:true};}',cat:'(t,s,c)=>{const a=t*.35+Math.PI,r=c.r+3;return [c.x+r*Math.cos(a),c.y+r*Math.sin(a)];}'},
  {name:'house-back',note:'no game: he walks up to a homestead wall, turns his back on it and stands, the camera behind him',site:at(house).slice(0,2),building:true,seconds:7,cat:null,
    player:'(t,s,c)=>t<2.2?{x:-1,y:0}:t<2.5?{x:.25,y:0}:{x:0,y:0}'},
  {name:'house-hide',note:'he waits beside a homestead; the cat walks round behind it and back',site:at(house).slice(0,2),building:true,seconds:10,
    player:'(t,s,c)=>({x:0,y:0})',cat:'(t,s,c)=>{const a=Math.PI*(.15+t*.2),r=c.r+3;return [c.x+r*Math.cos(a),c.y+r*Math.sin(a)];}'},
  {name:'trunk-hide',note:'he waits by a redwood; the cat circles slowly behind the trunk',site:at(redwood).slice(0,2),trunk:true,seconds:10,
    player:'(t,s,c)=>({x:0,y:0})',cat:'(t,s,c)=>{const a=t*.4+Math.PI,r=4;return [c.x+r*Math.cos(a),c.y+r*Math.sin(a)];}'},
  {name:'tight-circle',open:true,note:'the cat circles him at 1.5 m while he stands, then runs',site:[...at(house).slice(0,2)].map((v,k)=>v+(k?-60:40)),seconds:8,
    player:'(t,s)=>t<4?{x:0,y:0}:{x:1,y:.3,run:true}',cat:'(t,s)=>{const a=t*2.2;return [s.x+1.5*Math.cos(a),s.y+1.5*Math.sin(a)];}'},
  {name:'forest-chase',note:'running through dense redwoods with the cat 6 m behind',site:at(redwood).slice(0,2),trunk:true,seconds:12,
    player:'(t,s)=>({x:Math.cos(t*.25),y:Math.sin(t*.25),run:true})',cat:'(t,s)=>[s.x-6*Math.cos(t*.25-.2),s.y-6*Math.sin(t*.25-.2)]'},
  {name:'helix-reverse',note:'he climbs a village helix, turns back down for 2 s, then up again; no game',site:at(village).slice(0,2),helix:'up',seconds:12,cat:null,reverse:[4,6]},
  {name:'helix-climb',note:'he climbs a village helix; no game',site:at(village).slice(0,2),helix:'up',seconds:14,cat:null},
  {name:'helix-descend',note:'he comes down a village helix; no game',site:at(village).slice(0,2),helix:'down',seconds:12,cat:null},
  {name:'helix-tag',note:'he climbs a village helix; the cat on the ground below, under the stair',site:at(village).slice(0,2),helix:'up',seconds:12,
    cat:'(t,s,c)=>[c.x+(c.landing+3)*Math.cos(t*.3),c.y+(c.landing+3)*Math.sin(t*.3)]'},
  {name:'helix-tag-follow',note:'he climbs a village helix; the cat follows him up two turns of tread behind',site:at(village).slice(0,2),helix:'up',seconds:12,catOnStair:-6,cat:'()=>null'},
];

(async()=>{
  const browser=await chromium.launch({headless:false,executablePath:process.env.CHROME_PATH||undefined});
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:420000});
  await page.evaluate(async()=>{window.huntStairs=await import('/shared/activities/stairs.js');window.huntWorld=await import('/client/web/src3d/world.js');});
  const report=[];
  for(const sc of SCENARIOS){
    if(only.size&&!only.has(sc.name))continue;
    if(sc.helix)sc.tree={position_m:village.position_m,yaw_deg:village.yaw_deg,scale:village.scale};
    const setup=await page.evaluate(sc=>{
      const t=tumbler,nav=t.navigation,hit=t.ride.hitTest,S=window.huntStairs,cam=t.camera;
      nav.puppet=null;nav.select?.('walk');
      // Only the puppet cat plays: any other game of tag is ended and that cat kept from starting another.
      for(const k of t.folk.cats)if(k.step?.kind==='chase'||k.activity==='chase'){k.plan=[];k.step=null;k.activity=null;k.controller='agent';}
      t.folk.world.tag=null;
      const c={x:sc.site[0],y:sc.site[1]};
      // The footprint of a building at the site: the shapes within 30 m, and their reach round the site.
      // A building is its untyped boxes (trunks are typed); open ground is the nearest spot with nothing within 14 m.
      const solids=(x,y,r)=>hit.near([x,y,t.ride.height(x,y)+1.2],r).filter(s=>s.type!=='trunk'&&!s.trunk);
      if(sc.building){const near=solids(c.x,c.y,25).filter(s=>s.min[0]<c.x+25&&s.max[0]>c.x-25);c.r=Math.max(4,...near.map(s=>Math.max(Math.abs(s.max[0]-c.x),Math.abs(s.min[0]-c.x),Math.abs(s.max[1]-c.y),Math.abs(s.min[1]-c.y))));c.r=Math.min(c.r,14);}
      if(sc.open){
        let best=null;
        for(let r=0;r<400&&!best;r+=10)for(let a=0;a<6.28&&!best;a+=.5){const x=c.x+r*Math.cos(a),y=c.y+r*Math.sin(a);
          if(!hit.near([x,y,t.ride.height(x,y)+1.2],14).length&&Math.abs(t.ride.height(x+5,y)-t.ride.height(x-5,y))<2&&Math.abs(t.ride.height(x,y+5)-t.ride.height(x,y-5))<2)best=[x,y];}
        if(best){c.x=best[0];c.y=best[1];}
      }
      let rec=null;
      if(sc.helix){
        rec=hit.stairs.reduce((a,r)=>Math.hypot(r.matrix[12]-c.x,r.matrix[13]-c.y)<Math.hypot(a.matrix[12]-c.x,a.matrix[13]-c.y)?r:a);
        c.x=rec.matrix[12];c.y=rec.matrix[13];c.landing=rec.landing.rho_m;
        const u0=sc.helix==='up'?1:Math.min(rec.treads.length-1,rec.exits.at(-1).tread-1),p=S.stairPoint(rec,u0);
        // On the flight already, at its foot or its top (walking on from the landing can wedge him in the trunk's flare).
        nav.placeOnFoot(p[0],p[1],0);nav.state.z=p[2];
      }else{
        const x=c.x+(sc.trunk?4.5:sc.building?c.r+2.5:0),y=c.y;nav.placeOnFoot(x,y,0);
      }
      const s=nav.state;c.x0=s.x;c.y0=s.y;
      window.huntRec=rec;window.huntSite=c;
      return {site:c,stair:!!rec,start:[s.x,s.y,s.z],suspended:nav.suspended,organoid:!!t.organoid?.active,tour:!!t.parakiteTour?.cinematic,mode:nav.mode};
    },sc);
    await page.waitForTimeout(600);
    // Puppets on, and the per-frame scoring.
    await page.evaluate(sc=>{
      const t=tumbler,nav=t.navigation,hit=t.ride.hitTest,cam=t.camera,S=window.huntStairs,c=window.huntSite,rec=window.huntRec;
      const steer=sc.player?(0,eval)(sc.player):null,place=sc.cat?(0,eval)(sc.cat):null,t0=performance.now();
      const time=()=>(performance.now()-t0)/1000;
      nav.puppet=s=>{
        if(window.hunt.done)return null;
        if(rec&&s.mode==='stair'||rec&&!steer){
          // On the helix: aim three treads along it, up or down.
          const back=sc.reverse&&time()>sc.reverse[0]&&time()<sc.reverse[1];
          const u=s.mode==='stair'?s.u+((sc.helix==='up')!==back?3:-3):0,p=S.stairPoint(rec,Math.max(0,Math.min(rec.treads.length-1,u)));
          const d=Math.hypot(p[0]-s.x,p[1]-s.y)||1;return {x:(p[0]-s.x)/d,y:(p[1]-s.y)/d,run:false};
        }
        const g=steer(time(),s,c);
        if(g.to){const d=Math.hypot(g.to[0]-s.x,g.to[1]-s.y);if(d<.3)return {x:0,y:0};return {x:(g.to[0]-s.x)/d,y:(g.to[1]-s.y)/d,run:g.run};}
        return g;
      };
      const pip=t.folk.cats.find(k=>k.id==='pip');
      let lastX=null,lastY=null;
      if(place||sc.catOnStair){
        pip.controller='agent';pip.plan=[];pip.activity='chase';pip.step={kind:'chase',activity:'chase'};
        t.folk.drive=(world)=>{
          // Pip stays it, counting, for good (shared/npc/tag.js): no tags, no one joining; the puppet places it.
          const g=world.tag;if(g){g.it='pip';g.count={id:'pip',until:1e12};g.until=1e12;g.nextJoin=1e12;}
          if(window.hunt.done)return;
          // The game ends when he is off his feet (a climb): it starts again when he is back on them.
          if(pip.step?.kind!=='chase'){pip.plan=[];pip.activity='chase';pip.step={kind:'chase',activity:'chase'};}
          const s=nav.state;let p=null;
          if(sc.catOnStair&&s.mode==='stair'){const q=S.stairPoint(rec,Math.max(0,s.u+sc.catOnStair));p=q;}
          else if(place)p=place(time(),s,c);
          if(!p){p=[s.x-6,s.y];}
          const z=p[2]??t.ride.height(p[0],p[1]),b=pip.body.state;
          const heading=lastX===null?0:Math.atan2(p[1]-lastY,p[0]-lastX);lastX=p[0];lastY=p[1];
          pip.body.mode='walk';pip.body.state={...b,x:p[0],y:p[1],z,heading,speed:6,vx:0,vy:0,grounded:true};
        };
      }
      const T=cam.position.constructor;
      const v=new T(),fwd=new T(),prev=new T();let hasPrev=false;
      const log=[];window.hunt={log,done:false};
      const blocked=(eye,to)=>{
        const a=[eye.x,-eye.z,eye.y],dx=to[0]-a[0],dy=to[1]-a[1],dz=to[2]-a[2],L=Math.hypot(dx,dy,dz),k=Math.max(0,(L-.45)/L);
        const end=[a[0]+dx*k,a[1]+dy*k,a[2]+dz*k];
        if(hit(a,end,.04))return 'solid';
        for(let i=1;i<12;i++){const f=i/12*k,x=a[0]+dx*f,y=a[1]+dy*f,z=a[2]+dz*f;if(z<t.ride.height(x,y)-.15)return 'ground';}
        return null;
      };
      const tick=()=>{
        if(window.hunt.done)return;
        const s=nav.state;
        if(s){
          cam.updateMatrixWorld();cam.getWorldDirection(fwd);
          const chest=[s.x,s.y,s.z+.9],eye=cam.position;
          const f={t:+time().toFixed(2),held:[nav.suspended,!!t.organoid?.active,!!t.parakiteTour?.cinematic,nav.mode].join('/'),drawn:[t.character.object.position.x,-t.character.object.position.z,t.character.object.position.y].map(v=>+v.toFixed(1)),eye:[eye.x,-eye.z,eye.y].map(v=>+v.toFixed(1)),at:[s.x,s.y,s.z].map(v=>+v.toFixed(1)),mode:s.mode??'walk',u:s.u!=null?+s.u.toFixed(1):undefined,flags:[]};
          if(hit.contact([eye.x,-eye.z,eye.y],cam.near))f.flags.push('inside');
          const b=blocked(eye,chest);if(b)f.flags.push('blocked:'+b);
          if(Math.hypot(eye.x-chest[0],-eye.z-chest[1],eye.y-chest[2])<1.3)f.flags.push('close');
          // A snap is the view turning faster than 4 rad/s (frame rates differ; a per-frame angle would not).
          const now=performance.now(),step=Math.max(.001,(now-(window.hunt.last??now))/1000);window.hunt.last=now;
          if(hasPrev&&fwd.angleTo(prev)>.04&&fwd.angleTo(prev)/step>4)f.flags.push('snap');
          if(fwd.y<-Math.sin(Math.PI/3))f.flags.push('steep');
          if(pip.step?.kind==='chase'&&(place||sc.catOnStair)){
            const q=pip.body.state;v.set(q.x,q.z+.8,-q.y).project(cam);
            if(v.z>1||Math.abs(v.x)>.95||Math.abs(v.y)>.95)f.flags.push('lost');
            else{const h=blocked(eye,[q.x,q.y,q.z+.6]);if(h)f.flags.push('hidden:'+h);}
            // The tag label must hang over the cat it names: its pointer within 80 px of the head.
            const el=[...document.querySelectorAll('.folk-label.game')].find(e=>!e.hidden&&!e.classList.contains('pinned')&&e.textContent.startsWith(pip.name));
            if(el){const r=el.getBoundingClientRect(),c=t.renderer.domElement.getBoundingClientRect();v.set(q.x,q.z+(pip.height_m??1.4)+.3,-q.y).project(cam);
              const off=Math.hypot(r.left+r.width/2-(c.left+(v.x*.5+.5)*c.width),r.bottom-(c.top+(-v.y*.5+.5)*c.height));f.labelOff=Math.round(off);if(off>80)f.flags.push('label');}
          }
          prev.copy(fwd);hasPrev=true;log.push(f);
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },sc);
    const shotsAt=new Set([.3,.6,.95].map(k=>Math.round(k*sc.seconds*10)/10)),firstFlag=new Set(),shots=[];
    const t0=Date.now();
    while((Date.now()-t0)/1000<sc.seconds){
      await page.waitForTimeout(150);
      const st=await page.evaluate(()=>{const l=hunt.log;return {t:l.at(-1)?.t??0,flags:[...new Set(l.slice(-10).flatMap(f=>f.flags.map(x=>x.split(':')[0])))]};});
      for(const k of shotsAt)if(st.t>=k){shotsAt.delete(k);const p=`${sc.name}-t${k}.png`;await page.screenshot({path:path.join(out,p)});shots.push(p);}
      for(const fl of st.flags)if(!firstFlag.has(fl)&&fl!=='snap'){firstFlag.add(fl);const p=`${sc.name}-${fl}.png`;await page.screenshot({path:path.join(out,p)});shots.push(p);}
    }
    const log=await page.evaluate(()=>{hunt.done=true;tumbler.navigation.puppet=null;tumbler.folk.drive=null;
      // End any game, Pip's own included, and keep it from starting another until the next scenario sets one.
      const pip=tumbler.folk.cats.find(k=>k.id==='pip');pip.plan=[];pip.step=null;pip.activity=null;pip.controller='agent';tumbler.folk.world.tag=null;
      return hunt.log;});
    const counts={};for(const f of log)for(const fl of f.flags)counts[fl]=(counts[fl]??0)+1;
    const runs={};let cur={};
    for(const f of log){for(const fl of new Set(f.flags)){cur[fl]=(cur[fl]??0)+1;runs[fl]=Math.max(runs[fl]??0,cur[fl]);}for(const k of Object.keys(cur))if(!f.flags.includes(k))cur[k]=0;}
    const modes={};for(const f of log)modes[f.mode]=(modes[f.mode]??0)+1;
    const entry={scenario:sc.name,note:sc.note,frames:log.length,modes,fault_frames:counts,longest_run_frames:runs,
      trace:log.filter((_,k)=>k%15===0).map(f=>[f.t,f.held,f.mode,f.u,...f.at,'drawn',...f.drawn,'eye',...f.eye,f.flags.join(' ')]),first:Object.fromEntries(Object.keys(counts).map(k=>[k,log.find(f=>f.flags.includes(k))])),setup,shots};
    const offs=log.map(f=>f.labelOff).filter(v=>v!==undefined).sort((a,b)=>a-b);
    if(offs.length)entry.label_offset_px={median:offs[offs.length>>1],max:offs.at(-1)};
    report.push(entry);
    console.log(JSON.stringify({scenario:sc.name,frames:log.length,modes,faults:counts,longest:runs,label:entry.label_offset_px}));
    await page.waitForTimeout(2500);  // the game ends; its end banner clears
  }
  fs.writeFileSync(path.join(out,'hunt.json'),JSON.stringify({url,errors,report},null,1));
  if(errors.length)console.log('page errors:',errors.slice(0,5));
  await Promise.race([browser.close(),new Promise(done=>setTimeout(done,5000))]);
  process.exit(0);
})().catch(e=>{console.error(e);process.exit(2);});
