// The neighbours' written scenes, frame by frame: starts a fresh game, stands beside each neighbour, presses E and
// photographs every line at the scene's own camera, on a clock stepped by hand (40 ms a frame), so two runs match.
//
//   NODE_PATH=<playwright> CHROME_PATH=<chrome> node client/web/tools/review-faces.cjs <out> [part ...]
//   parts: scenes (default; every shot, 3 moments a line), strip (one line at 12.5 pictures a second),
//          sheet (each speaking cat's head close up in each mouth shape and mood), timing (CPU of the folk layer)
//   env: TUMBLER_REVIEW_URL (default http://127.0.0.1:8172), FACES_CATS=hollis,tobu
//        REVIEW_REV=<commit>: that commit's src3d, npc and story code through today's server
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const out=path.resolve(process.argv[2]||'output/faces'),parts=new Set(process.argv.slice(3));if(!parts.size)parts.add('scenes');
fs.mkdirSync(out,{recursive:true});
const deadline=setTimeout(()=>{console.error('deadline');process.exit(3);},14*60e3);
const CATS=(process.env.FACES_CATS||'hollis,ume,tobu,juno').split(',');
(async()=>{
  const report={errors:[],parts:[...parts],lines:[]};
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--use-angle=metal','--enable-gpu','--disable-backgrounding-occluded-windows']});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.on('pageerror',e=>{report.errors.push(e.message);console.log('PAGEERR',e.message);});
    page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text().slice(0,400));console.log('CONSOLE',m.text().slice(0,400));}});
    if(process.env.REVIEW_REV){
      const repo=path.resolve(__dirname,'../../..'),rev=process.env.REVIEW_REV,git=a=>execFileSync('git',a,{cwd:repo,maxBuffer:1<<28});
      const changed=git(['diff','--name-only',rev,'--','client/web/src3d','shared/npc','shared/story']).toString().split('\n').filter(Boolean),hashes={};
      for(const file of changed){let body;try{body=git(['show',`${rev}:${file}`]);}catch{continue;}
        hashes[file]=require('crypto').createHash('sha256').update(body).digest('hex');
        await page.route(`**/${file}*`,r=>r.fulfill({body,contentType:file.endsWith('.json')?'application/json':'text/javascript'}));}
      await page.route('**/client/web/data/viewer.json*',async r=>{const res=await r.fetch(),m=await res.json();for(const e of m.fetched??[])if(hashes[e.path])e.sha256=hashes[e.path];await r.fulfill({response:res,body:JSON.stringify(m),contentType:'application/json'});});
      report.rev={rev,files:Object.keys(hashes)};
    }
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'webdriver',{get:()=>false});
      localStorage.setItem('tumbler.ui-mode','player');localStorage.setItem('tumbler.juno-parakite-tour.v1','seen');
      // The clock: ordinary until __hold, then only __step moves the game.
      const raf=window.requestAnimationFrame.bind(window);let queue=[],t=0;window.__hold=false;
      window.requestAnimationFrame=f=>window.__hold?(queue.push(f),queue.length):raf(s=>{t=s;window.__hold?queue.push(f):f(s);});
      window.__step=(ms=40)=>{t+=ms;const q=queue;queue=[];for(const f of q)f(t);};
    });
    await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8172')+'/client/web/scene.html');
    await page.waitForFunction(()=>window.tumbler?.startup.rendered,null,{timeout:300000});
    await page.click('#loading-begin');
    await page.waitForFunction(()=>tumbler.startup.playing&&tumbler.neighbours,null,{timeout:90000});
    await page.waitForFunction(()=>!tumbler.navigation.shot,null,{timeout:30000}).catch(()=>{});
    await page.evaluate(()=>{
      window.cat=id=>tumbler.folkLayer.api.world.cats.find(c=>c.id===id);
      // Beside it, on whichever side E is offered (Tobu has the river at one elbow).
      window.beside=(id,k=0)=>{const s=cat(id).body.state,a=Math.PI+k*Math.PI/4;tumbler.navigation.placeOnFoot(s.x+1.8*Math.cos(a),s.y+1.8*Math.sin(a),a+Math.PI);};
      window.offered=()=>tumbler.neighbours.courier.prompt('walk',tumbler.navigation.state)?.id;
    });
    const shot=n=>page.screenshot({path:path.join(out,n+'.jpg'),type:'jpeg',quality:90});
    const hold=async()=>{await page.evaluate(()=>{window.__hold=true;});await page.waitForTimeout(400);};
    const step=n=>page.evaluate(n=>{for(let i=0;i<n;i++)__step(40);},n);
    const talking=()=>page.evaluate(()=>{const t=tumbler.neighbours.courier.talking;return t&&{...t,shot:tumbler.talkScene.shot};});
    for(const id of CATS)if(parts.has('scenes')||parts.has('strip')){
      for(let visit=0;visit<(id==='hollis'?2:1);visit++){
        await page.evaluate(()=>{window.__hold=false;});let at=null;
        for(let k=0;k<8&&at!==id;k++){await page.evaluate(([id,k])=>beside(id,k),[id,k]);await page.waitForTimeout(k?900:2500);at=await page.evaluate(()=>offered()??null);}
        if(at!==id)report.errors.push(`${id}: no prompt beside it (${at}, ${await page.evaluate(id=>JSON.stringify({mode:cat(id).body.mode,act:cat(id).activity}),id)})`);
        await hold();await page.evaluate(()=>tumbler.neighbours.press());await step(2);
        for(let i=0;i<9;i++){
          const t=await talking();if(!t)break;
          const name=`${id}${visit+1}-${i+1}-${t.shot}`;report.lines.push({name,text:t.text,beat:t.beat,peak:t.peak});
          const strip=parts.has('strip')&&['over','close'].includes(t.shot);if(parts.has('strip')&&!strip){await page.evaluate(()=>tumbler.neighbours.press());await step(2);continue;}
          if(strip)for(let k=0;k<36;k++){await step(2);await shot(`${name}-s${String(k).padStart(2,'0')}`);}
          else for(const [k,n] of [['a',12],['b',13],['c',20]]){await step(n);await shot(`${name}-${k}`);}
          await page.evaluate(()=>tumbler.neighbours.press());await step(2);
        }
        await step(70);await page.evaluate(()=>{window.__hold=false;__step(16);});await page.waitForTimeout(2600);
        console.log(id,visit,'done');
      }
    }
    // A whole frame, finished on the GPU, in the first cat's scene: acting on and off by turns.
    if(parts.has('timing')){
      await page.evaluate(id=>beside(id),CATS[0]);await page.waitForTimeout(2500);await hold();
      // Ordered to speak, so it does not depend on the story having a line left.
      await page.evaluate(id=>{const api=tumbler.folkLayer.api,c=cat(id);api.setController(id,'agent');c.body.facing=c.body.state.heading;tumbler.folkLayer.api.command(id,{verb:'wait',seconds:600});
        const r=api.command(id,{verb:'say',text:'Three parcels. One for Tobu down on the river, one for Juno up by the blimps, one for Ume at her herbs. Any order. They will keep. Three parcels. One for Tobu down on the river, one for Juno.'});if(!r.ok)throw Error(JSON.stringify(r));},CATS[0]);await step(10);
      report.timing=await page.evaluate(id=>{
        const t=tumbler,gl=t.renderer.getContext(),px=new Uint8Array(4),api=t.folkLayer.api,face=api.face(id),actor=api.actor(id),his=t.character.face,set=face.set,up=actor.update,hers=his.set;
        const on=[],off=[],moving=[];
        for(let i=0;i<240;i++){
          const quiet=i%2;face.set=quiet?()=>set.call(face,null):v=>{const m=set.call(face,v);moving.push(m);return m;};actor.update=quiet?()=>null:up;his.set=quiet?()=>hers.call(his,null):hers;
          const a=performance.now();__step(16);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);if(i>20)(quiet?off:on).push(performance.now()-a);
        }
        face.set=set;actor.update=up;his.set=hers;const mid=v=>+v.sort((a,b)=>a-b)[v.length>>1].toFixed(2);
        return {acting_ms:mid(on),still_ms:mid(off),frames:on.length,moved:moving.filter(Boolean).length,talking:!!cat(id).said};
      },CATS[0]);
      if(!report.timing.talking||report.timing.moved<50)report.errors.push('timing: nobody was talking');
      report.timing.load1m=require('os').loadavg()[0];console.log(JSON.stringify(report.timing));
    }
    // Talk outside the filmed scenes, at the player's own camera: two cats chatting beside him, and one speaking to him.
    if(parts.has('remarks')){
      await hold();
      await page.evaluate(([a,b])=>{const t=tumbler,s=t.navigation.state,api=t.folkLayer.api,p=t.camera.position,f=Math.atan2(s.y+p.z,s.x-p.x);  // beyond Ronin, as the camera looks
        const put=(id,ahead,side,face)=>{const c=cat(id);api.setController(id,'agent');const x=s.x+ahead*Math.cos(f)-side*Math.sin(f),y=s.y+ahead*Math.sin(f)+side*Math.cos(f);
          c.body.mode='walk';c.body.state={...c.body.state,x,y,z:t.navigation.sampleFloor(x,y),heading:face,speed:0,vx:0,vy:0};c.body.facing=face;api.command(id,{verb:'wait',seconds:600});};
        put(a,.6,1.9,f-Math.PI*.7);put(b,.6,-1.9,f+Math.PI*.7);window.talkers=[a,b];},[CATS[0],CATS[1]]);
      await step(50);report.remarks=[];
      for(const [who,text] of [[0,"Lights by the lake tonight! Are you coming?"],[1,"Oh, I wouldn't miss it. Mind the ice, though."]]){
        await page.evaluate(([who,text])=>{const r=tumbler.folkLayer.api.command(talkers[who],{verb:'say',text});if(!r.ok)throw Error(JSON.stringify(r));},[who,text]);
        for(let k=0;k<6;k++){await step(11);report.remarks.push(await page.evaluate(()=>talkers.map(id=>+(tumbler.folkLayer.api.face(id).shape?.open??0).toFixed(2))));await shot(`remarks-${who}-${k}`);}
        await step(60);
      }
      console.log('mouths open, [a,b]:',JSON.stringify(report.remarks));
    }
    // Each head close up, its face pinned: mouth shapes, then moods (acting.js), from in front and a little to one side.
    if(parts.has('sheet')){
      await hold();
      await page.evaluate(()=>{const t=tumbler,render=t.renderer.render.bind(t.renderer);
        t.renderer.render=(scene,cam)=>{const a=window.aim;if(a&&cam===t.camera){cam.position.set(...a.eye);cam.lookAt(...a.at);cam.fov=a.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();}return render(scene,cam);};
        const s=document.createElement('style');s.textContent='body>*:not(:has(canvas)):not(canvas),.folk-label{visibility:hidden!important}';document.head.appendChild(s);});
      const SHAPES={rest:{},ah:{open:.95,wide:.1},ee:{open:.26,wide:1},oo:{open:.35,round:1},eh:{open:.5,wide:.45},smile:{smileL:1,smileR:1},knit:{knit:1,frown:.8},wonder:{brow:1,pupil:1,open:.3}};
      for(const id of CATS){
        const ok=await page.evaluate(([id,n])=>{const t=tumbler,V=t.camera.position.constructor;let root,face,h;
          if(id==='ronin'){root=t.character.object;face=t.character.face;h=t.navigation.state.heading;}
          else{const api=t.folkLayer.api,c=cat(id);api.setController(id,'agent');api.command(id,{verb:'wait',seconds:600});const s=t.navigation.state;
            c.body.mode='walk';const x=s.x+3,y=s.y+3;for(const o of api.world.cats)if(o!==c&&Math.hypot(o.body.state.x-x,o.body.state.y-y)<4){api.setController(o.id,'agent');o.body.state={...o.body.state,x:x-30-3*n,y};}  // each in turn on the one clear spot
            c.body.state={...c.body.state,x,y,z:t.navigation.sampleFloor(x,y),heading:-2.2,speed:0,vx:0,vy:0};c.body.facing=-2.2;h=-2.2;root=t.folkLayer.group.getObjectByName('folk_'+id);face=api.face(id);t.camera.position.set(x,c.body.state.z+1,-y-3);}
          window.frameHead=()=>{let b=null;root.traverse(n=>{if(!b&&n.isBone&&n.name==='head')b=n;});const p=b.getWorldPosition(new V()),q=root.quaternion,R=face.R;
            const eye=new V(R*3.2,R*1.1,R*7.2).applyQuaternion(q).add(p),at=new V(0,R*1.1,R*.2).applyQuaternion(q).add(p);window.aim={eye:eye.toArray(),at:at.toArray(),fov:26};};
          if(!face.pinned){face.pinned=true;const set=face.set.bind(face);face.set=()=>set(window.pin);}
          return !!face;},[id,CATS.indexOf(id)]);
        await page.evaluate(()=>{window.pin={};window.aim=null;for(let i=0;i<25;i++)__step(40);frameHead();__step(40);frameHead();});
        for(const [name,shape] of Object.entries(SHAPES)){await page.evaluate(v=>{window.pin=v;__step(40);frameHead();__step(1);},shape);
          await page.screenshot({path:path.join(out,`sheet-${id}-${name}.png`),clip:{x:340,y:60,width:600,height:600}});}
      }
    }
  }catch(e){report.errors.push(String(e.stack||e));console.log(e);}
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1));
  console.log(JSON.stringify(report.lines.map(l=>l.name)),'errors',report.errors.length);
  clearTimeout(deadline);await Promise.race([browser.close(),new Promise(r=>setTimeout(r,5000))]);process.exit(report.errors.length?1:0);
})();
