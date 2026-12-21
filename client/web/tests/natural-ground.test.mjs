import test from 'node:test';
import assert from 'node:assert/strict';
import {stoneSiteScore,chooseStoneSites,stoneSite,stoneClearing} from '../src3d/moraine.js';

test('stone sites go where geology puts rock: knoll crowns and the toe of steep ground, never open flat meadow',()=>{
  const flat=()=>40,knoll=(x,y)=>40+6*Math.exp(-((x-500)**2+(y-500)**2)/200),toe=(x,y)=>40+Math.max(0,y-10)*.7;
  assert.ok(stoneSiteScore(0,0,flat)<.05,'flat meadow is no site');
  assert.ok(stoneSiteScore(500,500,knoll)>.6,'a knoll crown is');
  assert.ok(stoneSiteScore(0,0,toe)>.6,'the toe of a steep rise is');
  const cand=[];for(let x=-600;x<600;x+=32)for(let y=-600;y<600;y+=32)cand.push([x,y]);
  const sites=chooseStoneSites(cand,toe,{spacing:160,max:45});
  assert.ok(sites.length>0&&sites.length<=45);
  for(const a of sites)for(const b of sites)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=160,'sites are spread out');
  assert.equal(chooseStoneSites(cand,flat).length,0,'a flat field gets no stones at all');
});

test('a site is a boulder or three with bedded stones, sedge at its feet and an apron downhill; deterministic',()=>{
  const ground=()=>50,site={x:120,y:-40};
  const a=stoneSite(site,ground,[0,-1]),b=stoneSite(site,ground,[0,-1]);
  assert.deepEqual(a,b,'same site, same stones');
  const big=a.stones.filter(s=>s.scale[0]>=1.6),small=a.stones.filter(s=>s.scale[0]<1.3);
  assert.ok(big.length>=2&&big.length<=4,`${big.length} boulders`);
  assert.ok(small.length>=3*big.length,'small stones bedded round each');
  for(const st of a.stones)assert.ok(st.position_m[2]<50&&st.position_m[2]>49,'bedded a little into the ground');
  assert.ok(a.plants.some(p=>p.asset.endsWith('sedge.glb'))&&a.plants.some(p=>p.asset.endsWith('gravel.glb')));
  const clear=stoneClearing(a.stones),[bx,by]=big[0].position_m;
  assert.ok(clear(bx,by),'no grass through the boulder');
  assert.ok(!clear(bx+big[0].scale[0]*2.5+6,by),'the sward runs on beyond it');
});

test('a moraine boulder is solid, can be stood on, and a running jump gets him up a big one',async()=>{
  const {readFileSync}=await import('node:fs');
  const {parseGLB}=await import('../src3d/glb.js');
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const {stepMoves}=await import('../../../shared/activities/moves.js');
  const bytes=path=>Uint8Array.from(readFileSync(new URL('../../../'+path,import.meta.url))).buffer;
  const walk=JSON.parse(readFileSync(new URL('../../../shared/characters/player.json',import.meta.url))).walk;
  const asset='waterside/river_rock.glb',assets={[asset]:parseGLB(bytes('shared/geometry/'+asset))};
  const height=()=>0;
  for(const s of [1.2,4]){
    const hitTest=buildWorldCollision({instances:[{id:'b',kind:'boulder',asset,position_m:[0,0,-.15*s],yaw_deg:0,scale:[s,s,s]}]},assets);
    const world={height,hitTest,floorHeight:height,waterAt:()=>false};
    const top=hitTest.floor(0,0,50,0);
    assert.ok(top>.4*s,`a floor on top (${top} m)`);
    // Walking into it: a knee-high stone is stepped up onto and over, a tall one stops him at its side.
    let p={x:-8,y:0,z:0,speed:0,heading:0},over=0;
    for(let t=0;t<6;t+=1/60){p=stepMoves(p,{x:1,y:0,stick:[0,1]},1/60,walk,world);if(Math.abs(p.x)<.5)over=Math.max(over,p.z);}
    if(top<.8)assert.ok(over>top-.1,`stepped over the low stone (highest ${over.toFixed(2)})`);
    else assert.ok(p.x<-.5&&p.z<.3,`walked into, not through (${p.x.toFixed(2)}, z ${p.z.toFixed(2)})`);
    // A running jump a couple of metres out lands him on top (a small stone) or runs him up and over the ledge (a large one).
    p={x:-14,y:0,z:0,speed:0,heading:0};let best=0;
    for(let t=0;t<8;t+=1/60){const d=-p.x;p=stepMoves(p,{x:1,y:0,stick:[0,1],run:true,jump:d<s+3&&d>s+1.5},1/60,walk,world);if(Math.abs(p.x)<.8*s)best=Math.max(best,p.z);}
    assert.ok(best>top-.3,`got up: highest ${best.toFixed(2)} m over the top at ${top.toFixed(2)} m (scale ${s})`);
  }
});

test('a granite face is climbed free: up and over the top, across, down onto his feet, and kicked off',async()=>{
  const {readFileSync}=await import('node:fs');
  const {stepMoves}=await import('../../../shared/activities/moves.js');
  const walk=JSON.parse(readFileSync(new URL('../../../shared/characters/player.json',import.meta.url))).walk;
  // A 10 m cliff rising at 3 in 1 (72 degrees) from x = 0, flat on top past x = 3.33.
  const height=(x)=>Math.min(10,Math.max(0,x*3));
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const world={height,floorHeight:height,waterAt:()=>false,hitTest:buildWorldCollision({instances:[]},{})};
  const run=(p,input,secs,until=()=>false)=>{for(let t=0;t<secs;t+=1/60){p=stepMoves(p,input,1/60,walk,world);if(until(p))break;}return p;};
  const toFace={x:1,y:0,stick:[0,1]};
  let p=run({x:-4,y:0,z:0,speed:0,heading:0},toFace,4,q=>q.wallPhase==='face');
  assert.equal(p.wallPhase,'face','walking into the cliff with the stick into it takes hold');
  let top=0;p=run(p,toFace,12,q=>{top=Math.max(top,q.z);return q.grounded&&q.z>9;});
  assert.ok(p.grounded&&p.z>9.9&&p.x>3.3,`over the top onto the flat (${p.x.toFixed(2)}, z ${p.z.toFixed(2)})`);
  // Halfway up: across the face and back down to the foot.
  p=run({x:-4,y:0,z:0,speed:0,heading:0},toFace,4,q=>q.wallPhase==='face');
  p=run(p,toFace,1.5);const mid=p.z;assert.ok(mid>2,`climbing (z ${mid.toFixed(2)})`);
  const y0=p.y;p=run(p,{x:1,y:0,stick:[1,0]},1);
  assert.ok(Math.abs(p.y-y0)>1.2&&Math.abs(p.z-mid)<.05&&p.wallPhase==='face',`traversed ${Math.abs(p.y-y0).toFixed(2)} m at the same height`);
  assert.ok(Math.abs(p.x-(p.z+.9)/3-(-(walk.radius_m+.08)))<.15,'held a hand\'s width off the rock');
  p=run(p,{x:1,y:0,stick:[0,-1]},6,q=>q.grounded);
  assert.ok(p.grounded&&p.z<.05,'climbed down onto his feet');
  // Back up and kick off: away from the rock, into the air.
  p=run(p,toFace,3,q=>q.wallPhase==='face');p=run(p,toFace,1);
  p=stepMoves({...p,jumpHeld:false},{x:0,y:0,stick:[0,0],jump:true},1/60,walk,world);
  assert.ok(!p.mode&&p.vx<-3&&p.vz>5,`kicked off (vx ${p.vx?.toFixed(1)}, vz ${p.vz?.toFixed(1)})`);
});

test('spring seeps gather in hollows on gentle ground: reeds at the eye, sedge round it',async()=>{
  const {seepScore,seepSite}=await import('../src3d/moraine.js');
  const bowl=(x,y)=>40+Math.min(3,Math.hypot(x,y)*.05),flat=()=>40,steep=(x,y)=>40+y*.5;
  assert.ok(seepScore(0,0,bowl)>.5,'a hollow collects water');
  assert.ok(seepScore(0,0,flat)<.05&&seepScore(0,0,steep)<.05,'flat or steep ground does not');
  const a=seepSite({x:10,y:20},flat,[0,-1]);
  assert.deepEqual(a,seepSite({x:10,y:20},flat,[0,-1]),'deterministic');
  const reeds=a.plants.filter(p=>p.asset.endsWith('reeds.glb'));
  assert.ok(reeds.length>=7&&reeds.every(p=>Math.hypot(p.position_m[0]-10,p.position_m[1]-20)<3.5),'reeds where the water stands');
});

test('a scree fan spills downhill from the face, chips near it and blocks at its toe; a deadfall glade is a rooted log, a limb and fireweed',async()=>{
  const {screeScore,screeFan,deadfallSite}=await import('../src3d/moraine.js');
  const cliff=(x,y)=>40+Math.max(0,y-5)*1.4,flat=()=>40;
  assert.ok(screeScore(0,0,cliff)>.9&&screeScore(0,0,flat)<.05,'only under a face');
  const fan=screeFan({x:0,y:0},flat,[0,-1]);
  assert.ok(fan.stones.length>=40&&fan.stones.every(s=>s.position_m[1]<0&&s.scree),'all downhill, none solid');
  assert.ok(fan.stones.every(s=>s.asset==='waterside/split_rock.glb'),'fresh split blocks, not mossed river cobbles');
  const near=fan.stones.filter(s=>-s.position_m[1]<5),far=fan.stones.filter(s=>-s.position_m[1]>10),mean=a=>a.reduce((t,s)=>t+s.scale[0],0)/a.length;
  assert.ok(mean(far)>mean(near),'blocks roll farther than chips');
  assert.ok(fan.stones.every(s=>s.scale[2]<s.scale[0]),'split slabs, flatter than they are long');
  const glade=deadfallSite({x:30,y:-12},flat);
  assert.ok(glade.logs.some(l=>l.asset==='deadfall/fallen_redwood.glb')&&glade.logs.every(l=>l.deadfall&&l.scale.every(v=>v===l.scale[0])),'a rooted log, uniform so collision keeps its mesh');
  assert.ok(glade.plants.filter(p=>p.asset.includes('flower_cluster')).length>=10);
});

test('a fallen log is solid and he can stand on it',async()=>{
  const {readFileSync}=await import('node:fs');
  const {parseGLB}=await import('../src3d/glb.js');
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const asset='deadfall/fallen_redwood.glb',bytes=Uint8Array.from(readFileSync(new URL('../../../shared/geometry/'+asset,import.meta.url))).buffer;
  const hitTest=buildWorldCollision({instances:[{id:'log',kind:'log',asset,position_m:[0,0,0],yaw_deg:0,scale:[1,1,1]}]},{[asset]:parseGLB(bytes)});
  const top=hitTest.floor(6,0,10,0);assert.ok(top>.3,`a floor along the trunk (${top})`);
  assert.ok(top>.8,`a trunk to stand on (${top.toFixed(2)} m)`);assert.equal(hitTest.contact([6,.8,.5],.35)?.shape?.kind,'log','against its side');
});

test('a granite outcrop breaks through on a knoll crown: split blocks along a joint, the largest 4 m or more, bedded and solid',async()=>{
  const {outcropScore,outcropSite}=await import('../src3d/moraine.js');
  const knoll=(x,y)=>40+6*Math.exp(-(x*x+y*y)/400),flat=()=>40;
  assert.ok(outcropScore(0,0,knoll)>.6&&outcropScore(0,0,flat)<.05);
  const o=outcropSite({x:50,y:50},flat);
  assert.ok(o.stones.length>=3&&o.stones.every(s=>s.asset==='waterside/split_rock.glb'&&s.scale.every(v=>v===s.scale[0])&&s.position_m[2]<40));
  assert.ok(Math.max(...o.stones.map(s=>s.scale[0]*1.3))>=4,'a block 4 m long or more');
  assert.deepEqual(o,outcropSite({x:50,y:50},flat));
});

test('an outcrop block is solid with a top to stand on, and the ledge grab takes it',async()=>{
  const {readFileSync}=await import('node:fs');
  const {parseGLB}=await import('../src3d/glb.js');
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const asset='waterside/split_rock.glb',bytes=Uint8Array.from(readFileSync(new URL('../../../shared/geometry/'+asset,import.meta.url))).buffer;
  const s=3.5,hitTest=buildWorldCollision({instances:[{id:'o',kind:'boulder',asset,position_m:[0,0,-.68*s*.33],yaw_deg:0,scale:[s,s,s]}]},{[asset]:parseGLB(bytes)});
  const top=hitTest.floor(0,0,20,-5);assert.ok(top>1.2,`a top to stand on (${top.toFixed(2)} m)`);
  assert.equal(hitTest.contact([-1.8,0,.9],.6)?.shape?.kind,'boulder');
});

test('talus lies at the foot of a steep face, spills away from it, and never rests on ground past its angle of repose',async()=>{
  const {talusAt,talusApron}=await import('../src3d/moraine.js');
  // A wall rising north of y = 20, an apron slope of 0.25 below it.
  const face=(x,y)=>y>20?200+(y-20)*2.5:200+(y-20)*.25;
  const at=talusAt(0,10,face);
  assert.ok(at.score>.5,`the toe sheds talus (${at.score})`);assert.ok(at.down[1]<-.8,'spilling away from the wall');
  assert.equal(talusAt(0,-300,face).score,0,'the open slope does not');assert.ok(talusAt(0,80,face).score<.1,'nor the wall itself');
  const stones=talusApron({x:0,y:10},face,at.down);
  assert.deepEqual(stones,talusApron({x:0,y:10},face,at.down),'deterministic');
  assert.ok(stones.length>120,`${stones.length} blocks`);assert.ok(stones.every(s=>s.position_m[1]<20),'none stuck to the wall');
  const mean=l=>l.reduce((n,s)=>n+s.scale[0],0)/l.length,far=s=>10-s.position_m[1]>15;
  assert.ok(mean(stones.filter(far))>mean(stones.filter(s=>!far(s)))*1.2,'the biggest have rolled farthest');
});

test('ledge plants grow in lines on steep bare rock only, within the budget, and the far shape is the cheap one',async()=>{
  const {ledgePlants,buildMountainPlants,logFerns}=await import('../src3d/mountain-plants.js');
  const wall=(x,y)=>200+x*1.1+6*Math.sin(x*.12+y*.02),flat=()=>200,yes=()=>true,area=[0,0,400,400];
  const plants=ledgePlants(area,wall,yes,{max:600});
  assert.ok(plants.length>60&&plants.length<900,`${plants.length} plants`);
  assert.deepEqual(plants,ledgePlants(area,wall,yes,{max:600}),'deterministic');
  assert.equal(ledgePlants(area,flat,yes).length,0,'none on gentle ground');assert.equal(ledgePlants(area,wall,()=>false).length,0,'none where the rock is not bare');
  for(const [x,y,z] of plants)assert.ok(Math.abs(z-wall(x,y))<1e-6,'rooted on the ground');
  const close=plants.filter((p,i)=>plants.some((q,j)=>i!==j&&Math.hypot(p[0]-q[0],p[1]-q[1])<8)).length;
  assert.ok(close>plants.length*.9,'in lines, not scattered dots');
  const built=buildMountainPlants(plants),[x,y,z]=plants[0],eye=d=>({position:{x:x+d,y:z,z:-y,distanceToSquared:()=>1e9,distanceTo(v){return Math.hypot(this.x-v.x,this.y-v.y,this.z-v.z);}}});
  const camera=eye(5);camera.position=new (await import('../vendor/three.module.min.js')).Vector3(x+5,z,-y);
  built.update(camera);assert.ok(built.stats.near>0,'full plants by the eye');const near=built.stats.triangles;
  camera.position.x+=5000;built.update(camera);assert.equal(built.stats.near,0,'silhouettes only from afar');assert.ok(built.stats.triangles<near);
  built.dispose();
  const ferns=logFerns({position_m:[0,0,10],yaw_deg:90,scale:[1,1,1]});
  assert.ok(ferns.every(([fx,fy,fz])=>Math.abs(fx)<1.5&&fy>0&&fy<22&&fz>10.5&&fz<13.5),'ferns sit along the back of the log');
});

test('on a face he leaps up and across and catches the rock again; past its end he flies on; a centred jump kicks off',async()=>{
  const {readFileSync}=await import('node:fs');
  const {stepMoves}=await import('../../../shared/activities/moves.js');
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const walk=JSON.parse(readFileSync(new URL('../../../shared/characters/player.json',import.meta.url))).walk;
  // A 20 m cliff at 3 in 1 with nothing to catch past y = -10 and 10.
  const height=(x,y)=>Math.abs(y)>10?NaN:Math.min(20,Math.max(0,x*3)),world={height,floorHeight:height,waterAt:()=>false,hitTest:buildWorldCollision({instances:[]},{})};
  const run=(p,input,secs,until=()=>false)=>{for(let t=0;t<secs;t+=1/60){p=stepMoves(p,input,1/60,walk,world);if(until(p))break;}return p;};
  const up={x:1,y:0,stick:[0,1]},hold={x:0,y:0,stick:[0,0]};
  let p=run({x:-4,y:0,z:0,speed:0,heading:0},up,4,q=>q.wallPhase==='face');p=run(p,up,1.5);p=run(p,hold,.1);
  const press=(p,input)=>run(stepMoves(p,{...input,jump:true},1/60,walk,world),{...input,jump:false},.6,q=>q.wallPhase==='face');
  let q=press(p,up);assert.ok(q.wallPhase==='face'&&q.z-p.z>2.2,`leapt up ${(q.z-p.z).toFixed(2)} m and held`);
  const side={x:0,y:-1,stick:[1,0]};q=press(p,side);
  assert.ok(q.wallPhase==='face'&&Math.abs(q.y-p.y)>2.8&&Math.abs(q.z-p.z)<.05,`leapt across ${(q.y-p.y).toFixed(2)} m`);
  assert.equal(Math.sign(q.y-p.y),Math.sign(run(p,side,.5).y-p.y),'the same way the stick climbs');
  let flew=null;for(let k=0;k<5&&!flew;k++){const j=stepMoves(q,{...side,jump:true},1/60,walk,world);if(!j.mode)flew=j;else q=press(q,side);}
  assert.ok(flew&&Math.sign(flew.vy)===Math.sign(q.y-p.y)&&Math.abs(flew.vy)>3,'where the rock ends he flies on across the gap');
  q=stepMoves(p,{...hold,jump:true},1/60,walk,world);assert.ok(!q.mode&&q.vx<-3,'a centred jump kicks off');
});

test('a lip over his reach is caught by the hands: he hangs, shimmies along it, pulls up, or drops',async()=>{
  const {readFileSync}=await import('node:fs');
  const {parseGLB}=await import('../src3d/glb.js');
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const {stepMoves}=await import('../../../shared/activities/moves.js');
  const walk=JSON.parse(readFileSync(new URL('../../../shared/characters/player.json',import.meta.url))).walk;
  const asset='waterside/split_rock.glb',assets={[asset]:parseGLB(Uint8Array.from(readFileSync(new URL('../../../shared/geometry/'+asset,import.meta.url))).buffer)},s=5;
  const height=()=>0,hitTest=buildWorldCollision({instances:[{id:'b',kind:'boulder',asset,position_m:[0,0,0],yaw_deg:0,scale:[s,s,s]}]},assets);
  const world={height,hitTest,floorHeight:height,waterAt:()=>false},run=(p,input,secs,until=()=>false)=>{for(let t=0;t<secs;t+=1/60){p=stepMoves(p,input,1/60,walk,world);if(until(p))break;}return p;};
  // Falling past the block's side with the stick into it, his hands high enough to catch the lip.
  const top=hitTest.floor(0,0,50,0);assert.ok(top>2.4,`a block ${top} m high`);
  let hung=null;
  for(let y=-.8;y<=.8&&!hung;y+=.2)for(let x=-5;x<-1&&!hung;x+=.1){
    if(hitTest.floor(x+.2,y,50,0)>.1)continue;
    const p=run({x,y,z:top-1.1,vz:0,vx:2,vy:0,speed:2,heading:0,grounded:false,jumpPhase:'airborne',jumpTime:0,jumpVz:1},{x:1,y:0,stick:[0,1]},.5,q=>q.wallPhase==='hang'||q.grounded);
    if(p.wallPhase==='hang')hung=p;
  }
  assert.ok(hung,'caught the lip');
  const still={x:0,y:0,stick:[0,0]};let p=run(hung,still,1);
  assert.ok(p.wallPhase==='hang'&&Math.abs(p.lipZ-walk_drop()-p.z)<.02,'hangs at arm\'s length');
  function walk_drop(){return 1.3;}
  const moved=[1,-1].map(d=>{const q=run(p,{x:0,y:0,stick:[d,0]},1);return {q,d:Math.hypot(q.x-p.x,q.y-p.y)};});
  assert.ok(moved.some(m=>m.d>.6&&m.q.wallPhase==='hang'),`shimmied ${moved.map(m=>m.d.toFixed(2))} m, still holding`);
  for(const {q} of moved)assert.ok(q.wallPhase==='hang','the end of the lip stops him, it does not drop him');
  const over=run(p,{x:1,y:0,stick:[0,1]},2,q=>q.grounded);assert.ok(over.grounded&&over.z>p.z+1.2,`pulled up onto ${over.z.toFixed(2)}`);
  const dropped=run(p,{x:-1,y:0,stick:[0,-1]},.3);assert.ok(!dropped.mode,'back lets go');
});

test('from any lip he jumps to and catches, on split blocks and rounded boulders, he can shimmy back the way he came and pull up',async()=>{
  const {readFileSync}=await import('node:fs');
  const {parseGLB}=await import('../src3d/glb.js');
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const {stepMoves}=await import('../../../shared/activities/moves.js');
  const walk=JSON.parse(readFileSync(new URL('../../../shared/characters/player.json',import.meta.url))).walk;
  for(const [asset,s] of [['waterside/split_rock.glb',6.6],['waterside/river_rock.glb',6]]){
    const assets={[asset]:parseGLB(Uint8Array.from(readFileSync(new URL('../../../shared/geometry/'+asset,import.meta.url))).buffer)};
    const world={height:()=>0,floorHeight:()=>0,waterAt:()=>false,hitTest:buildWorldCollision({instances:[{id:'b',kind:'boulder',asset,position_m:[0,0,0],yaw_deg:0,scale:[s,s,s]}]},assets)};
    const step=(p,input)=>stepMoves(p,input,1/60,walk,world);let caught=0;
    for(let k=0;k<12;k++){
      const a=k*Math.PI/6,into={x:-Math.cos(a),y:-Math.sin(a),stick:[0,1]};let hung=null;
      for(let near=4.4;near<7&&!hung;near+=.6){let p={x:Math.cos(a)*9,y:Math.sin(a)*9,z:0,speed:0,heading:a+Math.PI,grounded:true},j=0;
        for(let t=0;t<4&&!hung;t+=1/60){if(!j&&Math.hypot(p.x,p.y)<near)j=t||.01;p=step(p,{...into,jump:!!j&&t-j<.6});if(p.wallPhase==='hang')hung=p;if(j&&p.grounded&&t-j>.3)break;}}
      if(!hung)continue;caught++;
      const along=(p,d)=>{let far=0;for(let i=0;i<120;i++){const q=step(p,{x:0,y:0,stick:[d,0]});far+=Math.hypot(q.x-p.x,q.y-p.y);p=q;}return [p,far];};
      let p=hung;for(let i=0;i<20;i++)p=step(p,{x:0,y:0,stick:[0,0]});
      const [out]=along(p,1),[back,far]=along(out,-1);
      assert.ok(back.wallPhase==='hang'&&far>2,`${asset} at ${k*30} degrees: ${far.toFixed(2)} m back`);
    }
    assert.ok(caught>=3,`${asset}: ${caught} lips caught`);
  }
});

test('a spring\'s rill runs downhill round what stands in its way to water or a low spot, with the grass cleared along it',async()=>{
  const {traceRill,rillClearing,rillBanks,buildRills}=await import('../src3d/rills.js');
  const slope=(x,y)=>50+y*.06+.0015*x*x,flat=()=>50,rock=(x,y)=>Math.hypot(x-1,y+20)>3;
  const line=traceRill({x:0,y:0},slope,{open:rock});
  assert.ok(line.length>60,`${line.length} m`);assert.deepEqual(line,traceRill({x:0,y:0},slope,{open:rock}),'deterministic');
  for(let i=1;i<line.length;i++)assert.ok(line[i].z<=line[i-1].z+.03,`never uphill (${i})`);
  assert.ok(line.every(p=>Math.hypot(p.x-1,p.y+20)>2),'round the boulder');
  assert.equal(traceRill({x:0,y:0},(x,y)=>50+.1*Math.hypot(x,y)),null,'no rill from the bottom of a bowl');
  const toWater=traceRill({x:0,y:0},slope,{isWater:(x,y)=>y<-30});assert.ok(toWater.at(-1).y>-32.5&&toWater.at(-1).y<-28,'stops at open water');
  const clear=rillClearing([line]),mid=line[30];assert.ok(clear(mid.x,mid.y)&&!clear(mid.x+4,mid.y),'grass gives way in the bed only');
  const banks=rillBanks(line,slope);assert.ok(banks.stones.length>20&&banks.plants.length>5&&banks.stones.every(s=>s.scale[0]<.55));
  const built=buildRills([line],slope),at=built.group.children[0].geometry.attributes.position;
  for(let i=0;i<at.count;i++)assert.ok(Math.abs(at.getY(i)-slope(at.getX(i),-at.getZ(i))-.05)<1e-3,'laid on the ground');
  built.dispose();assert.equal(buildRills([],flat).group.children.length,0);
});

test('a climbing route goes up a cliff he can walk to and stand on, one leap between holds; nothing on a hill or an endless wall',async()=>{
  const {chooseRoutes,routeHolds,routeStones,holdFinder}=await import('../src3d/climb-routes.js');
  // A 40 m wall at 2.5 in 1 rising north of y = 20, its foot sloping gently to it, flat on top.
  const wall=(x,y)=>49+.05*Math.min(20,y)+Math.min(40,Math.max(0,(y-20)*2.5)),hill=(x,y)=>50+Math.max(0,y)*.4,endless=(x,y)=>49+.05*Math.min(20,y)+Math.max(0,(y-20)*2.5),area=[-100,-50,100,60];
  const routes=chooseRoutes(area,wall);assert.ok(routes.length>=1);assert.deepEqual(routes,chooseRoutes(area,wall),'deterministic');
  for(const bad of [hill,endless])assert.equal(chooseRoutes(area,bad).length,0);
  assert.equal(chooseRoutes(area,wall,()=>false).length,0,'the foot must be open ground');
  const r=routes[0],holds=routeHolds(r,wall);assert.ok(holds.length>=12,`${holds.length} holds`);
  for(const h of holds)assert.ok(Math.abs(wall(h.x,h.y)-h.z)<.05&&h.n[1]<-.95,'on the face, facing out');
  for(let i=1;i<holds.length;i++){const a=holds[i-1],b=holds[i],d=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);assert.ok(d>1.5&&d<4,`${d.toFixed(2)} m apart`);}
  assert.ok(holds[0].z<53&&holds.at(-1).z>86,'from the foot to the brow');
  assert.equal(routeStones(r,holds,wall).filter(s=>s.asset.includes('split')).length,8,'a cairn at each end');
  const find=holdFinder(holds);assert.equal(find(holds[3].x,holds[3].y,holds[3].z,.1).length,1);assert.equal(find(500,500,50,4).length,0);
});

test('on a route he leaps from hold to hold to the top, far faster than climbing, and every leap lands hands on a hold',async()=>{
  const {readFileSync}=await import('node:fs');
  const {stepMoves}=await import('../../../shared/activities/moves.js');
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const {chooseRoutes,routeHolds,holdFinder}=await import('../src3d/climb-routes.js');
  const walk=JSON.parse(readFileSync(new URL('../../../shared/characters/player.json',import.meta.url))).walk;
  const height=(x,y)=>49+.05*Math.min(20,y)+Math.min(40,Math.max(0,(y-20)*2.5)),route=chooseRoutes([-100,-50,100,60],height)[0],holds=routeHolds(route,height);
  const world={height,floorHeight:height,waterAt:()=>false,hitTest:buildWorldCollision({instances:[]},{}),holds:holdFinder(holds)};
  const climb=jump=>{let p={x:holds[0].x,y:15,z:50,speed:0,heading:Math.PI/2},t=0,on=0,leaps=0,was=null;
    for(;t<60&&!(p.grounded&&p.z>89);t+=1/60){
      // Steer by eye at the next hold above him, as a player would; press again as each leap lands.
      const hands=p.z+1.26,next=holds.filter(h=>h.z>hands+.9).sort((a,b)=>a.z-b.z)[0],dx=next?next.x-p.x:0,dz=next?next.z-hands:1,m=Math.hypot(dx,dz)||1;
      const stick=p.mode==='wall'&&jump?[Math.max(-1,Math.min(1,dx/m)),dz/m]:[0,1];
      p=stepMoves(p,{x:p.mode==='wall'?0:0,y:1,stick,jump:jump&&p.wallPhase==='face'&&!p.jumpHeld},1/60,walk,world);
      if(was==='leap'&&p.wallPhase==='face'){leaps++;if(holds.some(h=>Math.hypot(h.x-p.x,h.y-p.y,h.z-p.z-1.26)<1))on++;}was=p.wallPhase;
    }return {t,leaps,on,z:p.z};};
  const fast=climb(true),slow=climb(false);
  assert.ok(fast.z>89&&slow.z>89,`both reach the top (${fast.z.toFixed(1)}, ${slow.z.toFixed(1)})`);
  assert.ok(fast.leaps>=8&&fast.on>=fast.leaps*.8,`${fast.on} of ${fast.leaps} leaps landed on holds`);
  assert.ok(fast.t<slow.t*.6,`${fast.t.toFixed(1)} s by the holds, ${slow.t.toFixed(1)} s climbing`);
});

test('rock leaning back at 55 degrees is taken hold of at the foot of a marked route, and only there',async()=>{
  const {readFileSync}=await import('node:fs');
  const {stepMoves}=await import('../../../shared/activities/moves.js');
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const walk=JSON.parse(readFileSync(new URL('../../../shared/characters/player.json',import.meta.url))).walk;
  const height=(x,y)=>50+Math.max(0,y*1.45),base={height,floorHeight:height,waterAt:()=>false,hitTest:buildWorldCollision({instances:[]},{})};
  const held=world=>{let p={x:0,y:-3,z:50,speed:0,heading:Math.PI/2};for(let t=0;t<4;t+=1/60){p=stepMoves(p,{x:0,y:1,stick:[0,1]},1/60,walk,world);if(p.wallPhase==='face')return true;}return false;};
  assert.ok(held({...base,holds:(x,y,z,r)=>[{x:0,y:2,z:52.9}].filter(h=>Math.hypot(h.x-x,h.y-y,h.z-z)<r)}),'holds above him: he takes hold');
  assert.ok(!held({...base,holds:()=>[]}),'no route: a steep slope stays a slope');
});

test('a running jump from one rock lands him on the next he points at, and so along a line of stones up to an outcrop',async()=>{
  const {readFileSync}=await import('node:fs');
  const {parseGLB}=await import('../src3d/glb.js');
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const {stepMoves}=await import('../../../shared/activities/moves.js');
  const {boulderRun,rockTops}=await import('../src3d/climb-routes.js');
  const walk=JSON.parse(readFileSync(new URL('../../../shared/characters/player.json',import.meta.url))).walk;
  const height=()=>50,run=boulderRun({x:0,y:0},height,()=>true);
  assert.equal(run.length,7);assert.deepEqual(run,boulderRun({x:0,y:0},height,()=>true),'deterministic');
  assert.equal(boulderRun({x:0,y:0},height,()=>false),null,'no line where the ground is taken');
  const asset='waterside/split_rock.glb',assets={[asset]:parseGLB(Uint8Array.from(readFileSync(new URL('../../../shared/geometry/'+asset,import.meta.url))).buffer)};
  const hitTest=buildWorldCollision({instances:run.map((r,k)=>({...r,id:'r'+k,kind:'boulder'}))},assets),tops=rockTops(run,hitTest,height);
  const all=tops(0,0,80);assert.equal(all.length,7,'every stone can be stood on');
  const order=run.map(r=>all.reduce((a,b)=>Math.hypot(a.x-r.position_m[0],a.y-r.position_m[1])<Math.hypot(b.x-r.position_m[0],b.y-r.position_m[1])?a:b));
  const world={height,floorHeight:height,waterAt:()=>false,hitTest,tops},step=(p,i)=>stepMoves(p,i,1/60,walk,world);
  let p={x:order[0].x,y:order[0].y,z:order[0].z,grounded:true,speed:0,heading:0,jumpPhase:'grounded'},bounds=0;
  for(let k=1;k<7;k++){
    const t=order[k],d=Math.hypot(t.x-p.x,t.y-p.y),to={x:(t.x-p.x)/d,y:(t.y-p.y)/d,stick:[0,1]};
    p=step({...p,jumpHeld:false},{...to,jump:true});assert.equal(p.wallPhase,'bound',`stone ${k}: a bound`);bounds++;
    for(let i=0;i<90&&p.mode;i++)p=step(p,to);
    assert.ok(p.grounded&&Math.hypot(p.x-t.x,p.y-t.y)<.6&&Math.abs(p.z-t.z)<.3,`landed on stone ${k}`);
  }
  assert.equal(bounds,6);assert.ok(order[6].z>order[0].z+.5,'rising toward the outcrop');
  const away=step({...p,jumpHeld:false},{x:0,y:0,stick:[0,0],jump:true});assert.ok(!away.mode,'a standing jump is a jump');
  const low=step({x:order[0].x+3,y:order[0].y+3,z:50,grounded:true,speed:0,heading:0,jumpPhase:'grounded'},{x:-.7,y:-.7,stick:[0,1],jump:true});assert.notEqual(low.wallPhase,'bound','nor from the ground');
});

test('wading: a rill is ankle-deep water for his paws, and breaks round the stones in it',async()=>{
  const {traceRill,rillBanks,rillWaterAt,buildRills}=await import('../src3d/rills.js');
  const slope=(x,y)=>50+y*.06+.0015*x*x,line=traceRill({x:0,y:0},slope),at=rillWaterAt([line],slope),mid=line[30];
  const w=at(mid.x,mid.y);assert.ok(w&&w.depth<.2&&Math.abs(w.surface_z-slope(mid.x,mid.y)-.1)<1e-9);assert.equal(at(mid.x+5,mid.y),null);
  const {stones,ferns}=rillBanks(line,slope),flat=buildRills([line],slope),broken=buildRills([line],slope,stones),max=b=>Math.max(...b.group.children[0].geometry.attributes.aBroken.array);
  assert.equal(max(flat),0);assert.ok(max(broken)>.5);assert.ok(ferns.length>3&&ferns.every(f=>f[3]==='fern'));flat.dispose();broken.dispose();
});

test('running, he vaults a chest-high boulder at full pace, springs onto a taller one or a log and off its far side; walking, they stop him',async()=>{
  const {readFileSync}=await import('node:fs');
  const {parseGLB}=await import('../src3d/glb.js');
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const {stepMoves}=await import('../../../shared/activities/moves.js');
  const walk=JSON.parse(readFileSync(new URL('../../../shared/characters/player.json',import.meta.url))).walk,height=()=>0;
  const field=(asset,kind,s,yaw_deg=0)=>({height,floorHeight:height,waterAt:()=>false,hitTest:buildWorldCollision({instances:[{id:'b',kind,asset,position_m:[0,0,kind==='boulder'?-.15*s:0],yaw_deg,scale:[s,s,s]}]},
    {[asset]:parseGLB(Uint8Array.from(readFileSync(new URL('../../../shared/geometry/'+asset,import.meta.url))).buffer)})});
  // As the client sends it: running is run_amount, and `run` stays false without Shift.
  const go=(world,{y=0,run=true,dt=1/60,mode}={})=>{
    let p={x:-12,y,z:0,speed:0,heading:0,mode},slow=99,inside=0;const moves=[];
    for(let t=0;t<6&&p.x<9;t+=dt){const q=stepMoves(p,{x:1,y:0,stick:[0,1],run:false,run_amount:run?1:0},dt,walk,world);
      if(q.wallPhase==='vault'&&p.wallPhase!=='vault')moves.push(q.vaultOn?'onto':q.vaultAt?'over':'off');
      if(t>1)slow=Math.min(slow,q.speed);if(world.hitTest([q.x,q.y,q.z+1],[q.x,q.y,q.z+1.3],.2))inside++;p=q;}
    return {p,slow,moves,inside};};
  const low=field('waterside/river_rock.glb','boulder',2),tall=field('waterside/river_rock.glb','boulder',3.5),log=field('deadfall/fallen_redwood.glb','log',1,90);
  // At a slow machine's frame step too: the move must not depend on landing a frame in a narrow window.
  for(const dt of [1/60,1/20]){
    const a=go(low,{dt});assert.deepEqual(a.moves,['over']);assert.ok(a.p.x>=9&&a.slow>8.5&&!a.inside,`over a low one without losing pace (slowest ${a.slow.toFixed(1)})`);
    for(const [world,y] of [[tall,0],[log,8]]){const b=go(world,{y,dt});assert.deepEqual(b.moves,['onto','off']);assert.ok(b.p.x>=9&&b.slow>3.5&&!b.inside,`onto it and on (x ${b.p.x.toFixed(1)}, slowest ${b.slow.toFixed(1)})`);}
  }
  // Climbing down a tree or wading out leaves him in mode 'ground', which is on foot too.
  assert.deepEqual(go(low,{mode:'ground'}).moves,['over']);
  // The root plate stands 5 m: nothing to run over. And at a walk a rock is only a rock.
  assert.deepEqual(go(log,{y:0}).moves,[]);
  const w=go(low,{run:false});assert.deepEqual(w.moves,[]);assert.ok(w.p.x<-1,'a walk stops at it');
});

test('the planted paw takes his weight at the crest of a vault and lets go before he lands',async()=>{
  const {plantPose}=await import('../src3d/wall-pose.js');
  assert.equal(plantPose(0,.5),0);assert.equal(plantPose(.5,.5),1);assert.equal(plantPose(.95,.5),0);
});

test('his soles stay out of the stone all the way over a vault',async()=>{
  const {readFileSync}=await import('node:fs');
  const T=await import('../vendor/three.module.min.js');
  const {parseGLB}=await import('../src3d/glb.js');
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const {createCharacter}=await import('../src3d/character.js');
  const {stepMoves}=await import('../../../shared/activities/moves.js');
  const bytes=path=>Uint8Array.from(readFileSync(new URL('../../../'+path,import.meta.url))).buffer,height=()=>0,dt=1/60,asset='waterside/river_rock.glb';
  const config=JSON.parse(readFileSync(new URL('../../../shared/characters/player.json',import.meta.url)));
  const hitTest=buildWorldCollision({instances:[{id:'b',kind:'boulder',asset,position_m:[0,0,-.3],yaw_deg:0,scale:[2,2,2]}]},{[asset]:parseGLB(bytes('shared/geometry/'+asset))}),world={height,floorHeight:height,hitTest,waterAt:()=>false};
  const cat=createCharacter(parseGLB(bytes('shared/geometry/cat-ronin/ronin.glb')),config),feet=['L','R'].map(d=>cat.object.getObjectByName('foot.'+d)),at=b=>b.getWorldPosition(new T.Vector3());
  const pose=(name,speed,more)=>{cat.update(dt,name,speed,{groundHeight:height,rockHeight:height,grounded:true,...more});cat.object.updateMatrixWorld(true);};
  pose('idle',0,{groundZ:0});const sole=Math.min(...feet.map(b=>at(b).y));
  cat.object.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2);
  let p={x:-12,y:0,z:0,speed:0,heading:0},deepest=-Infinity,frames=0;
  for(let i=0;i<260&&p.x<6;i++){
    p=stepMoves(p,{x:1,y:0,stick:[0,1],run:true},dt,config.walk,world);cat.object.position.set(p.x,p.z,-p.y);
    const over=p.wallPhase==='vault',jump=p.jumpPhase&&p.jumpPhase!=='grounded'?p:null;pose(jump?'jump':'run',p.speed,{jump,wall:over?p:null,groundZ:p.z});
    if(over){frames++;for(const b of feet){const q=at(b);deepest=Math.max(deepest,(hitTest.floor(q.x,-q.z,q.y+1.5,0)??0)-q.y+sole);}}}
  cat.dispose();assert.ok(frames>10,`vaulted (${frames} frames)`);assert.ok(deepest<.02,`a sole ${deepest.toFixed(2)} m inside the stone`);
});

test('the gorge: two leaning trees whose solid shape is where they are drawn, four ropes a swing apart, hung under the trunks',async()=>{
  const {readFileSync}=await import('node:fs');
  const {parseGLB}=await import('../src3d/glb.js');
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const {instanceMatrix}=await import('../src3d/world.js');
  const {gorgeCrossing,GORGE}=await import('../src3d/rope-swings.js');
  const T=await import('../vendor/three.module.min.js');
  const {logs,ropes}=gorgeCrossing(x=>Math.abs(x-GORGE.x)<GORGE.half?-13:0),asset='deadfall/fallen_redwood.glb';
  assert.equal(ropes.length,4);
  for(let i=1;i<4;i++){const d=Math.hypot(ropes[i].x-ropes[i-1].x,ropes[i].y-ropes[i-1].y);assert.ok(d>6&&d<13.5,`hop ${d.toFixed(1)} m`);}
  for(const r of ropes)assert.ok(r.len>3&&r.z-r.len<0&&r.z-r.len>-1.5,'its end hangs just past the rim');
  const hit=buildWorldCollision({instances:logs.map((l,i)=>({...l,id:'l'+i,kind:'log'}))},{[asset]:parseGLB(Uint8Array.from(readFileSync(new URL('../../../shared/geometry/'+asset,import.meta.url))).buffer)});
  for(const l of logs)for(const along of [6,12,18]){
    const p=new T.Vector3(along,1.2*(1-.5*along/22),0).applyMatrix4(instanceMatrix(l.position_m,l.yaw_deg,l.scale,null,false,l.pitch_deg)),c=[p.x,-p.z,p.y];
    assert.ok(hit([c[0],c[1],c[2]+3],[c[0],c[1],c[2]-3],.1),`solid ${along} m up the trunk`);
    assert.ok(!hit([c[0],c[1],c[2]-2],[c[0],c[1],c[2]-2.4],.1),'open air under it');
  }
});

test('a rope sounds once when he takes it, at the bottom of each swing, and once when he goes, flying on or not',async()=>{
  const {createRopeCues}=await import('../src3d/rope-swings.js'),cues=createRopeCues(),on=(id,vz,speed=6,fly)=>cues({mode:'swing',rope:{id},handV:[5,0,vz],speed,fly});
  assert.deepEqual(cues({}),[]);assert.deepEqual(on('a',-2),['rope_grab']);assert.deepEqual(on('a',-1),[]);assert.deepEqual(on('a',1),['rope_creak']);assert.deepEqual(on('a',2),[]);
  assert.deepEqual(on('a',2,6,{}),['rope_go']);assert.deepEqual(on('a',2,6,{}),[]);assert.deepEqual(on('b',0),['rope_grab']);
  assert.deepEqual(cues({}),['rope_go']);assert.deepEqual(cues(null),[]);
});

test('a linked leg: something to run over every few strides, low enough for it, off what is closed, the same each time, its trunk along the slope',async()=>{
  const {linkStones,LINKED_ROUTES}=await import('../src3d/climb-routes.js');
  const slope=(x,y)=>.2*x,path=[[0,0],[0,200]],shut=(x,y)=>!(Math.abs(y-100)<8),a=linkStones(path,slope,shut),big=a.stones.filter(r=>r.scale[0]>1.5);
  assert.deepEqual(a,linkStones(path,slope,shut));assert.ok(big.length>=9,`${big.length} of them`);
  for(const r of big){assert.ok(Math.abs(r.position_m[0])<2.5&&r.scale[0]<3.4);assert.ok(Math.abs(r.position_m[1]-100)>=8);}
  assert.equal(a.logs.length,1);const l=a.logs[0],c=Math.cos(l.yaw_deg*Math.PI/180);assert.ok(Math.abs(Math.tan(l.pitch_deg*Math.PI/180)-.2*c)<.01);
  const along=-l.position_m[0]/c;assert.ok(along>3.5&&along<7.5,'the way crosses bare trunk, between the root plate and the first limb');
  for(const r of LINKED_ROUTES)for(const leg of r.legs)for(const p of [leg[0],leg.at(-1)])assert.ok(r.way.concat([r.climb]).some(q=>q!=='ropes'&&Math.hypot(q[0]-p[0],q[1]-p[1])<6),'each leg lies on the way');
});
test('standing on a ledge with rock too steep to walk on two sides, he can still jump',async()=>{
  const {readFileSync}=await import('node:fs'),{stepWalk}=await import('../../../shared/activities/walk.js');
  const cfg=JSON.parse(readFileSync(new URL('../../../shared/characters/player.json',import.meta.url))).walk;
  const hitTest=Object.assign(()=>null,{floor:(x,y)=>x>.1||y>.1?.65:0});
  let s={x:0,y:0,z:0,groundZ:0,heading:0,speed:0,grounded:true};
  for(let i=0;i<12;i++)s=stepWalk(s,{x:0,y:0,jump:i>=2&&i<6},1/60,cfg,()=>-.45,hitTest);
  assert.ok(!s.grounded&&s.z>.3,'he is in the air');
});
test('set down a little inside a boulder\'s flank, where no push clears him, he can still walk out',async()=>{
  const {readFileSync}=await import('node:fs'),{stepWalk}=await import('../../../shared/activities/walk.js'),{buildWorldCollision}=await import('../src3d/collision.js'),{parseGLB}=await import('../src3d/glb.js');
  const read=p=>readFileSync(new URL('../../../'+p,import.meta.url)),asset='waterside/river_rock.glb',cfg=JSON.parse(read('shared/characters/player.json')).walk,r=cfg.radius_m;
  const hitTest=buildWorldCollision({instances:[{id:'b',kind:'boulder',asset,position_m:[0,0,-.264],yaw_deg:0,scale:[2.2,2.2,2.2]}]},{[asset]:parseGLB(Uint8Array.from(read('shared/geometry/'+asset)).buffer)});
  for(const [x,y] of [[-1.7,-.4],[-1.7,-.2],[-1.6,-.6]]){
    assert.ok(hitTest.pushOut([r,.9,1.5].map(h=>[x,y,h]),r,{horizontal:true})?.stuck,'no push clears him');
    const out=[0,1,2,3,4,5,6,7].map(k=>{let s={x,y,z:0,groundZ:0,heading:0,speed:0,grounded:true};for(let i=0;i<40;i++)s=stepWalk(s,{x:Math.cos(k*Math.PI/4),y:Math.sin(k*Math.PI/4),run_amount:1},1/30,cfg,()=>0,hitTest);return Math.hypot(s.x-x,s.y-y);});
    assert.ok(Math.max(...out)>1,`out from ${x}, ${y}`);
  }
});
test('from the very rim of a boulder, the rock rising beside him, he can still jump off it',async()=>{
  const {readFileSync}=await import('node:fs');
  const {stepMoves}=await import('../../../shared/activities/moves.js'),{buildWorldCollision}=await import('../src3d/collision.js'),{parseGLB}=await import('../src3d/glb.js');
  const read=p=>readFileSync(new URL('../../../'+p,import.meta.url)),asset='waterside/river_rock.glb',cfg=JSON.parse(read('shared/characters/player.json')).walk,g=x=>.28*x;
  for(const [size,yaw_deg,x,y] of [[2.82,45,-.4,1.6],[3.2,45,-1.6,-1.6],[2.82,270,-1.6,.4]]){
    const hitTest=buildWorldCollision({instances:[{id:'b',kind:'boulder',asset,position_m:[0,0,-.12*size],yaw_deg,scale:[size,size,size]}]},{[asset]:parseGLB(Uint8Array.from(read('shared/geometry/'+asset)).buffer)});
    const z=hitTest.floor(x,y,9,0);let s={x,y,z,groundZ:z,heading:Math.PI,speed:0,grounded:true};
    for(let i=0;i<70;i++)s=stepMoves(s,{x:-1,y:0,stick:[0,1],run:false,run_amount:1,jump:i>=5&&i<9},1/30,cfg,{height:g,floorHeight:g,hitTest,waterAt:()=>null});
    assert.ok(s.grounded&&s.z<z-.5&&s.x<x-2,`off it from ${x}, ${y}`);
  }
});

test('along a fallen trunk his steps keep to its back, walking or running, level or on a slope; turned off its line he leaves it',async()=>{
  const {readFileSync}=await import('node:fs');
  const {parseGLB}=await import('../src3d/glb.js');
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const {stepMoves}=await import('../../../shared/activities/moves.js');
  const walk=JSON.parse(readFileSync(new URL('../../../shared/characters/player.json',import.meta.url))).walk,asset='deadfall/fallen_redwood.glb',s=.95,height=()=>-6;
  const glb={[asset]:parseGLB(Uint8Array.from(readFileSync(new URL('../../../shared/geometry/'+asset,import.meta.url))).buffer)};
  const go=(pitch_deg,{aim,y0=0,run_amount=1,config=walk,yaw_deg=40})=>{
    const hitTest=buildWorldCollision({instances:[{id:'l',kind:'log',asset,position_m:[30,-20,0],yaw_deg,pitch_deg,scale:[s,s,s]}]},glb),world={height,floorHeight:height,waterAt:()=>null,hitTest};
    const a=yaw_deg*Math.PI/180,at=(d,o)=>[30+Math.cos(a)*d-Math.sin(a)*o,-20+Math.sin(a)*d+Math.cos(a)*o],[x,y]=at(3,y0),h=a+aim*Math.PI/180;let p={x,y,z:hitTest.floor(x,y,9,-6),speed:0,heading:h,grounded:true,jumpPhase:'grounded'},d=0;
    for(let t=0;t<9&&d<20.5;t+=1/60){p=stepMoves(p,{x:Math.cos(h),y:Math.sin(h),stick:[0,1],run:false,run_amount},1/60,walk===config?walk:config,world);d=(p.x-30)*Math.cos(a)+(p.y+20)*Math.sin(a);if(!p.grounded||!p.deck)return {d,on:false};}
    return {d,on:d>=20.5};};  // past the limb that stands by the line 18.5 m along
  for(const pitch of [0,14])for(const run_amount of [1,0])for(const [aim,y0] of [[-12,.3],[0,-.3],[12,0]])assert.ok(go(pitch,{aim,y0,run_amount}).on,`pitch ${pitch} run ${run_amount} aim ${aim}`);
  assert.ok(!go(0,{aim:12,config:{...walk,wall:{...walk.wall,log_cone:2}}}).on,'the steering is what keeps him there');
  const off=go(0,{aim:45});assert.ok(!off.on&&off.d<8,'turned well off its line, he runs off the side');
});

test('on a tree branch ordinary running runs: the stick alone, without Shift',async()=>{
  const {stepBranch}=await import('../../../shared/activities/branches.js'),{readFileSync}=await import('node:fs');
  const walk=JSON.parse(readFileSync(new URL('../../../shared/characters/player.json',import.meta.url))).walk;
  const branch={id:'b',stiffness:1,length:10,path:[[0,0,5,.3],[10,0,5,.3]],trunkBox:{}},s={mode:'branch',branch,branchDistance:2,branchLimits:{start:0,end:10},x:2,y:0,z:5.3,heading:0},world={hitTest:()=>null};
  const pace=input=>stepBranch(s,{x:1,y:0,...input},1/60,walk,world).speed;
  assert.ok(Math.abs(pace({run:false,run_amount:1})-walk.branches.run_mps)<.01);assert.ok(Math.abs(pace({run:false,run_amount:0})-walk.branches.walk_mps)<.01);assert.ok(pace({run:true})>walk.branches.walk_mps+1);
});

test('a fallen trunk lies where no standing tree is in its way, and not at all if there is no such way',async()=>{
  const {deadfallSite}=await import('../src3d/moraine.js');
  const flat=()=>0,site={x:30,y:-12},lies=open=>deadfallSite(site,flat,open).logs.find(l=>l.asset.endsWith('fallen_redwood.glb')),free=lies(()=>true),a=free.yaw_deg*Math.PI/180;
  const tree=[30+Math.cos(a)*12,-12+Math.sin(a)*12],open=(x,y)=>Math.hypot(x-tree[0],y-tree[1])>2.5,turned=lies(open);
  for(let d=0;d<=22;d+=.5){const b=turned.yaw_deg*Math.PI/180;assert.ok(Math.hypot(30+Math.cos(b)*d-tree[0],-12+Math.sin(b)*d-tree[1])>1.8);}
  assert.equal(lies((x,y)=>Math.hypot(x-30,y+12)<5),undefined);
});

test('running at a trunk\'s splintered end a little off its middle, he springs up on to it: a splinter low down does not stop him first',async()=>{
  const {readFileSync}=await import('node:fs');
  const {parseGLB}=await import('../src3d/glb.js');
  const {buildWorldCollision}=await import('../src3d/collision.js');
  const {stepMoves}=await import('../../../shared/activities/moves.js');
  const walk=JSON.parse(readFileSync(new URL('../../../shared/characters/player.json',import.meta.url))).walk,asset='deadfall/fallen_redwood.glb',height=()=>0;
  const glb={[asset]:parseGLB(Uint8Array.from(readFileSync(new URL('../../../shared/geometry/'+asset,import.meta.url))).buffer)};
  for(const [s,off,start] of [[.92,.2,8],[1.07,.1,8.37],[1.07,.3,9.1],[1.1,.2,9.1]]){
    const hitTest=buildWorldCollision({instances:[{id:'l',kind:'log',asset,position_m:[0,0,-.24*s],yaw_deg:0,scale:[s,s,s]}]},glb),world={height,floorHeight:height,waterAt:()=>null,hitTest};
    let p={x:22*s+start,y:off,z:0,heading:Math.PI,speed:0,grounded:true,jumpPhase:'grounded'},up=false;
    for(let i=0;i<240&&!up;i++){p=stepMoves(p,{x:-1,y:0,stick:[0,1],run:false,run_amount:1},1/60,walk,world);up=!!p.deck&&p.grounded&&p.x<20*s;}
    assert.ok(up,`size ${s}, ${off} m off the middle, from ${start} m (stopped at ${p.x.toFixed(1)})`);}
});
