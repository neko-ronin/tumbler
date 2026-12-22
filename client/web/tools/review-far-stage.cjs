/** Same trees, same camera, real game scene: the far picture as shipped, against the sliced stage and the mesh drawn in
 * its place. Prints mean cover (px a tree) and brightness by species, at 4 samples and supersampled 3x.
 * NODE_PATH=<existing node_modules> node client/web/tools/review-far-stage.cjs LABEL [other octahedral-impostor.js]
 * TUMBLER_REVIEW_URL selects the server (default 8199). Stills: output/playwright/far-stage/LABEL-<pose>-<stage>.png
 * Cover is read by drawing over black and over white: these materials write partial alpha, so summing alpha is wrong. */
const {chromium}=require('playwright'),fs=require('fs');const label=process.argv[2]||'ship',override=process.argv[3];const dir='output/playwright/far-stage';fs.mkdirSync(dir,{recursive:true});const t0=Date.now(),log=(...a)=>console.log(((Date.now()-t0)/1000).toFixed(0)+'s',...a);
setTimeout(()=>{log('deadline');process.exit(2);},110000);
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.HOME+'/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',args:['--use-angle=metal']});
const p=await b.newPage({viewport:{width:1440,height:900}});p.on('pageerror',e=>log('pageerror',e.message));
if(override)await p.route('**/src3d/octahedral-impostor.js*',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(override,'utf8')}));
await p.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8199')+'/client/web/scene.html?review=tree-lineup');await p.waitForFunction(()=>window.tumbler?.startup.ready,null,{timeout:90000});log('ready');
const out=await p.evaluate(async()=>{
 const t=tumbler,T=await import('/client/web/vendor/three.module.min.js'),{style}=await import('/client/web/src3d/style.js'),s=t.navigation.state,r=t.renderer,W=1440,H=900;
 const start=s?[s.x,s.z??0,-s.y]:t.camera.position.toArray();
 t.navigation.select('orbit');document.getElementById('adaptive').checked=false;t.setLight('day');t.navigation.update=()=>{};t.controls.enabled=false;t.controls.update=()=>{};
 Object.defineProperty(style.time,'value',{get:()=>40,set:()=>{}});const draw=t.cloudPass.render;t.cloudPass.render=()=>{};
 const cam=t.camera,mul=new T.Matrix4();cam.fov=55;cam.aspect=W/H;cam.updateProjectionMatrix();
 let settle=60;const aim=(eye,deg,drop)=>{cam.position.fromArray(eye);const a=deg*Math.PI/180;const q=[eye[0]+Math.sin(a)*1000,eye[1]-drop,eye[2]-Math.cos(a)*1000];cam.lookAt(...q);t.controls.target.set(...q);cam.updateMatrixWorld();for(let i=0;i<settle;i++)t.forest.update(cam,t.controls.target);};
 const far=()=>{const m=[];t.forest.group.traverse(o=>{if(/^studio_lod3_/.test(o.name)&&o.visible&&o.count)m.push(o);});return m;};
 const assetOf=m=>m.name.match(/((?:redwood|arboreal)\/.*)$/)[1];
 const inView=ms=>{const v=new T.Vector3(),mm=new T.Matrix4();let n=0;for(const m of ms)for(let i=0;i<m.count;i++){m.getMatrixAt(i,mm);v.setFromMatrixPosition(mm).project(cam);if(v.z<1&&Math.abs(v.x)<1&&Math.abs(v.y)<1)n++;}return n;};
 const rt=(k)=>{const x=new T.WebGLRenderTarget(W*k,H*k,{samples:4});x.texture.colorSpace=T.LinearSRGBColorSpace;return x;},one=rt(1),big=rt(3);
 // read RGBA from a target; k>1 is box-filtered down, the supersampled truth
 function shoot(scene,k){const x=k===1?one:big,tm=r.toneMapping,sum=[0,0];r.toneMapping=T.NoToneMapping;
  for(const c of [0,1]){r.setRenderTarget(x);r.setClearColor(c?0xffffff:0,1);r.clear();r.render(scene,cam);const d=new Uint8Array(W*k*H*k*4);r.readRenderTargetPixels(x,0,0,W*k,H*k,d);for(let i=0;i<d.length;i+=4)sum[c]+=c?255-d[i+1]:d[i+1];}
  // over black: colour x cover. over white: 255 - (colour x cover + 255(1 - cover)). Their sum is 255 x cover.
  r.toneMapping=tm;r.setRenderTarget(null);r.setClearColor(0,0);return {area:(sum[0]+sum[1])/255/k/k,light:sum[0]/k/k};}
 const cache=new Map(),stage=(asset,lod,n)=>{const v=t.forest.makeReviewTree(asset,lod).mesh,g=v.geometry,iv=new Float32Array(n*2);for(let i=0;i<n;i++)iv[i*2+1]=1;g.setAttribute('forestInterval',new T.InstancedBufferAttribute(iv,2));const m=new T.InstancedMesh(g,v.material,n);m.frustumCulled=false;return m;};
 const swap=(meshes,lod)=>{const g=new T.Group();for(const m of meshes){const c=stage(assetOf(m),lod,m.count);c.instanceMatrix.array.set(m.instanceMatrix.array.subarray(0,m.count*16));m.updateMatrixWorld?.();c.matrixAutoUpdate=false;c.matrix.copy(m.matrixWorld);g.add(c);}return g;};
 const res=[],shots={};
 for(const [name,up]of [['walk',2],['glide',250],['high',900]]){
  const eye=[start[0],start[1]+up,start[2]];let best=null;
  for(let d=0;d<360;d+=45){aim(eye,d,up>800?300:up>100?120:-20);const n=inView(far());if(!best||n>best[1])best=[d,n];}
  aim(eye,best[0],up>800?300:up>100?120:-20);const meshes=far(),by={};for(const m of meshes)(by[assetOf(m)]??=[]).push(m);
  const row={name,eye,heading:best[0],stage3:{}};
  for(const [asset,ms]of Object.entries(by)){const e={n:inView(ms)};if(!e.n)continue;for(const [k,l]of [['far',3],['slices',2],['mesh',0]]){if(k==='mesh'&&e.n>4000)continue;const sc=new T.Scene();sc.add(swap(ms,l));e[k]=shoot(sc,1);e[k+'Truth']=shoot(sc,3);}row.stage3[asset]=e;}
  row.lodCounts=t.forest.stats.adopted.lodCounts;
  // the picture itself: the scene as shipped, then the same trees as slices
  const pic=async()=>{for(let i=0;i<4;i++)draw({strength:1});return r.domElement.toDataURL('image/png');};
  shots[name+'-far']=await pic();const g=swap(meshes,2);t.scene.add(g);for(const m of meshes)m.visible=false;shots[name+'-slices']=await pic();t.scene.remove(g);for(const m of meshes)m.visible=true;
  res.push(row);
 }
 return {res,shots,start};
});
for(const [k,v]of Object.entries(out.shots))fs.writeFileSync(`${dir}/${label}-${k}.png`,Buffer.from(v.split(',')[1],'base64'));
for(const q of out.res){log(q.name,'eye',q.eye.map(Math.round).join(),'heading',q.heading,'lods',JSON.stringify(q.lodCounts));for(const [a,e]of Object.entries(q.stage3))log('  ',a,'in view',e.n,...['far','slices','mesh'].filter(k=>e[k]).map(k=>`${k} ${(e[k].area/e.n).toFixed(2)}px (3x: ${(e[k+'Truth'].area/e.n).toFixed(2)}) green ${(e[k].light/e[k].area).toFixed(0)}/${(e[k+'Truth'].light/e[k+'Truth'].area).toFixed(0)}`));}
process.exit(0);})().catch(e=>{log(String(e.stack||e));process.exit(1);});
