/** Does bark keep its brightness and hue as its detail fades with distance?
 * Renders the same patch of trunk (LOD 0, tree LOD lab) while telling the shader each pixel covers K times more bark, so
 * only the fading changes. Prints the linear-light mean as sRGB, and the drift from the closest view.
 * NODE_PATH=<existing node_modules> node client/web/tools/measure-bark-fade.cjs   (BARK_SPECIES, TUMBLER_REVIEW_URL)
 */
const {chromium}=require('playwright');
const species=(process.env.BARK_SPECIES||'giant,redwood,village,pine,fir').split(',');
const base=(process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8199')+'/client/web/tree-lab/game-lods.html?species=';
const steps=[.001,.002,.004,.008,.016,.032,.064,.13,.26,.6],mpp=.004; // metres per pixel the shader is told; one real view
const swap=(text,from,to)=>{if(!text.includes(from))throw Error('patch target missing: '+from);return text.replace(from,to);};
(async()=>{
 const browser=await chromium.launch({headless:false,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
 for(const kind of species){
  const page=await browser.newPage({viewport:{width:1600,height:1000}});page.on('pageerror',e=>console.error(kind,e.message));page.on('console',m=>{if(m.type()==='error')console.error(kind,m.text().slice(0,600));});
  const patch=(file,edit)=>page.route('**/src3d/'+file+'*',async r=>{const res=await r.fetch();r.fulfill({response:res,body:edit(await res.text())});});
  await patch('tree-lighting.js',t=>swap(swap(t,'uniform float uTreeBarkKind,','uniform float uBarkK,uTreeBarkKind,'),'footprint=max(length(dFdx(p)),length(dFdy(p)))','footprint=max(length(dFdx(p)),length(dFdy(p)))*(uBarkK>0.?uBarkK:1.)'));
  await patch('tree-surface.js',t=>swap(t,'uTreeBarkFlutes:{value:','uBarkK:(window.barkK??={value:1}),uTreeBarkFlutes:{value:'));
  await page.goto(base+kind);await page.waitForFunction(()=>window.labReady,null,{timeout:120000});
  const rows=await page.evaluate(async({steps,mpp})=>{
   const lin=Array.from({length:256},(_,i)=>{const c=i/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});
   const canvas=document.querySelector('#comparison canvas'),copy=document.createElement('canvas'),g=copy.getContext('2d',{willReadFrequently:true});
   return steps.map(s=>{
    const sum=[0,0,0];let n=0;
    for(const heading of [229,140,49])for(const y of [2,6,14]){
     window.barkK.value=s/mpp;window.labView(heading,4,0,0,mpp,y);
     copy.width=canvas.width;copy.height=canvas.height;g.drawImage(canvas,0,0);
     const w=canvas.width,h=canvas.height,x0=w*.35|0,d=g.getImageData(x0,h*.1|0,w*.3|0,h*.8|0).data;
     for(let i=0;i<d.length;i+=4){for(let c=0;c<3;c++)sum[c]+=lin[d[i+c]];n++;}
    }
    return sum.map(v=>v/n);});
  },{steps,mpp});
  const srgb=v=>255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055),near=rows[2],lum=v=>v[0]*.2126+v[1]*.7152+v[2]*.0722;
  console.log(kind);rows.forEach((v,i)=>console.log(`  ${String(steps[i]).padEnd(6)} ${v.map(c=>srgb(c).toFixed(0).padStart(3)).join(' ')}  light ${((lum(v)/lum(near)-1)*100).toFixed(0).padStart(4)}%  red share ${(v[0]/(v[0]+v[1]+v[2])).toFixed(3)}`));
  await page.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
