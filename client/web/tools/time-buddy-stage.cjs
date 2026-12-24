// NODE_PATH=<existing node_modules> node client/web/tools/time-buddy-stage.cjs, with serve.py at TUMBLER_REVIEW_URL. Kuri beside Ronin and nobody,
// ms per draw on the stage: N draws back to back then a 1px read (waits for the GPU). Variants interleaved, so heat and neighbours hit all alike.
const {chromium}=require('playwright');(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1440,height:900}});await p.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8170')+'/client/web/character-lab/hedgehog.html');await p.waitForFunction(()=>window.ready,null,{timeout:60000});
console.log(await p.evaluate(()=>{const g=renderer.getContext(),px=new Uint8Array(4),out={};
const D={near2:2.2,mid4:4.5,far12:12},V=[];for(const d in D)for(const who of ['none','kuri','ronin','none_'])V.push([who+'@'+d,who,D[d]]);
const med=a=>a.sort((x,y)=>x-y)[a.length>>1];
const run=n=>{const t=performance.now();for(let i=0;i<n;i++)draw();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);return (performance.now()-t)/n;};
for(let r=0;r<11;r++)for(const [k,who,d] of V){show({camera:[[0,1.7,d],[0,1,0],50],view:'full',ronin:who==='ronin'});ronin.object.position.x=0;hog.visible=who==='kuri';kuri.update(1/60,{camera,height_px:900});run(3);(out[k]??=[]).push(run(30));}
const tris={};for(const k of ['kuri','ronin','none']){hog.visible=k==='kuri';ronin.object.visible=k==='ronin';draw();tris[k]=renderer.info.render.triangles;}
return JSON.stringify({ms:Object.fromEntries(Object.entries(out).map(([k,a])=>{const s=[...a].sort((x,y)=>x-y);return [k,[+med([...a]).toFixed(2),+s[2].toFixed(2),+s[8].toFixed(2)]];})),tris,gpu:g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??g.RENDERER)},null,1);}));
await b.close();})().catch(e=>{console.error(e);process.exit(1)});
