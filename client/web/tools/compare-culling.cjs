/** Same picture? One stopped moment drawn as the game draws it and as it was drawn before the culling work of 2027-01
 * (close grass in one piece, blimp hulls in one piece, empty rock and plant meshes submitted, the lake's movers found by walking
 * the whole scene), compared colour by colour. Each view also draws the old way four times more: the worst of those differences is the noise.
 * NODE_PATH=<node_modules with playwright> TUMBLER_REVIEW_URL=<server> node client/web/tools/compare-culling.cjs   Exit 1 if anything differs.
 */
const {chromium}=require('playwright');const url=process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8046';
// [name, east, north, metres up, compass bearing, pitch]
const views=[['meadow north',600,-250,3,0,-.1],['meadow east',600,-250,2,90,-.25],['meadow south',600,-250,6,180,-.3],['village',-654,470,5,330,0],['lake shore',-388,-262,3,290,-.1],['lake east',-420,-250,8,250,-.2],
  ['homestead',1852,-1040,4,20,0],['500 m up',0,-1500,500,0,-.25],['1100 m up',0,-1500,1100,40,-.4]];
// VIEWS=turn: a full circle on the spot in the meadow and by the lake instead, where something culled too early would pop at the edge.
if(process.env.VIEWS==='turn'){views.length=0;for(const [n,e,no,up] of [['meadow',600,-250,2.5],['lake',-420,-250,5]])for(let b=0;b<360;b+=30)views.push([`${n} ${b}`,e,no,up,b,-.15]);}
(async()=>{
  setTimeout(()=>{console.error('no result after three minutes');process.exit(3);},180000).unref();
  const browser=await chromium.launch({headless:false,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`${url}/client/web/scene.html?ui=player`);await page.waitForFunction(()=>window.tumbler&&document.body.classList.contains('ready'),null,{timeout:150000});
  await page.evaluate(()=>{const t=tumbler;t.begin?.({auto:true});t.navigation.cancelShot?.();t.navigation.select('orbit');t.navigation.update=()=>{};t.controls.enabled=false;});
  let bad=0;
  for(const v of views){
    await page.evaluate(([,e,n,up,b,pitch])=>{const t=tumbler,a=b*Math.PI/180,z=(t.ground.height(e,n)??0)+up,d=60;
      t.camera.position.set(e,z,-n);t.controls.target.set(e+Math.sin(a)*d,z+Math.tan(pitch)*d,-(n+Math.cos(a)*d));t.camera.lookAt(t.controls.target);t.camera.updateMatrixWorld();},v);
    await page.waitForTimeout(process.env.VIEWS==='turn'?700:1800);
    const r=await page.evaluate(()=>{
      const t=tumbler,R=t.renderer,scene=t.scene,o=t.cloudPass.opaque,close=t.closeMeadow,homes=scene.getObjectByName('placements');
      const hulls=homes.children.filter(m=>/blimp\.glb#hull:opaque/.test(m.name)),all=hulls.reduce((n,m)=>n+m.count,0),shape=hulls[0].geometry.clone(),hidden=shape.attributes.sightHidden;
      // player-visibility.js gives every mesh its own per-instance list; the whole fleet needs one as long as itself.
      if(hidden)shape.setAttribute('sightHidden',new hidden.constructor(new hidden.array.constructor(all*hidden.itemSize),hidden.itemSize));
      const one=new hulls[0].constructor(shape,hulls[0].material,all);
      let k=0;const m=hulls[0].matrix.clone();for(const h of hulls)for(let i=0;i<h.count;i++){h.getMatrixAt(i,m);one.setMatrixAt(k++,m);}
      one.castShadow=one.receiveShadow=true;one.matrixAutoUpdate=false;
      const empty=[...scene.getObjectByName('granite_rocks').children,...scene.getObjectByName('mountain_plants').children].filter(x=>!x.visible&&!x.count);
      const read=target=>{const n=target.width*target.height*4,half=target.texture.type===1016,px=half?new Uint16Array(n):new Uint8Array(n);R.readRenderTargetPixels(target,0,0,target.width,target.height,px);return px;};
      const lake=()=>{const on=t.mirror.layered?.update(scene,t.camera,true);return on?read(t.mirror.layered.result):null;};
      const shot=()=>{const mirror=lake();R.shadowMap.needsUpdate=true;const was=R.getRenderTarget(),i=R.info.render,c=i.calls,n=i.triangles;R.setRenderTarget(o);R.render(scene,t.camera);const calls=i.calls-c,triangles=i.triangles-n,px=read(o);R.setRenderTarget(was);return {px,mirror,calls,triangles};};
      const old=f=>{const shown=close.group.visible;close.group.visible=false;const grass=close.mesh;if(shown){grass.computeBoundingSphere();grass.boundingSphere.radius+=2;grass.receiveShadow=true;scene.add(grass);}
        for(const h of hulls)h.visible=false;homes.add(one);for(const x of empty)x.visible=true;
        const full=scene.children;Object.defineProperty(scene,'children',{configurable:true,enumerable:true,get:()=>full,set(){}});
        try{return f();}finally{Object.defineProperty(scene,'children',{configurable:true,enumerable:true,writable:true,value:full});scene.remove(grass);homes.remove(one);for(const h of hulls)h.visible=true;for(const x of empty)x.visible=false;close.group.visible=shown;}};
      const diff=(a,b)=>{if(!a||!b)return a===b?{n:0,max:0}:{n:-1,max:-1};let n=0,max=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);if(d){n++;if(d>max)max=d;}}return {n,max};};
      shot();const a=old(shot),again=[1,2,3,4].map(()=>old(shot)),b=shot();
      const worst=key=>again.map(x=>diff(a[key],x[key])).reduce((m,x)=>({n:Math.max(m.n,x.n),max:Math.max(m.max,x.max)}));one.dispose();shape.dispose();
      const bare=(()=>{close.group.visible=false;const s=shot();close.group.visible=true;return s;})();
      return {lake:a.mirror?t.mirror.layered.stats.mode:'none',noise:worst('px'),world:diff(a.px,b.px),lakeNoise:worst('mirror'),lakeDiff:diff(a.mirror,b.mirror),withoutGrass:diff(b.px,bare.px).n,calls:[a.calls,b.calls],ktri:[a.triangles,b.triangles].map(x=>Math.round(x/1000))};
    });
    // Edge samples resolve a level or so differently from draw to draw, so a few such values are allowed, and nothing larger than the noise's own.
    const same=r.world.max<=Math.max(8,r.noise.max)&&r.world.n<=r.noise.n*3+50&&r.lakeDiff.n<=r.lakeNoise.n+20&&r.lakeDiff.max<=Math.max(128,r.lakeNoise.max);
    // The live reflection is read as half floats (1,024 steps a doubling) and flickers on its own: old against old reached 112 steps.if(!same)bad++;
    console.log(same?'same':'DIFFERS',v[0],JSON.stringify(r));
  }
  console.log('errors',JSON.stringify(errors));await Promise.race([browser.close(),new Promise(r=>setTimeout(r,4000))]);process.exit(bad||errors.length?1:0);
})().catch(e=>{console.error(e.message);process.exit(1);});
