// What the village cats cost: the wait to the first picture, and a whole frame finished on the GPU with all of them
// in view against the same frame without them. Compare two servers (old models through serve.py --overlay), by turns.
//   NODE_PATH=<playwright> CHROME_PATH=<chrome> node client/web/tools/review-folk-cost.cjs <out.jpg>
//   env: TUMBLER_REVIEW_URL (default http://127.0.0.1:8186)
const {chromium}=require('playwright');
const deadline=setTimeout(()=>{console.error('deadline');process.exit(3);},4*60e3),note=m=>process.env.VERBOSE&&console.error(m);
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--use-angle=metal','--enable-gpu','--disable-backgrounding-occluded-windows']}),errors=[];
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'webdriver',{get:()=>false});localStorage.setItem('tumbler.ui-mode','player');localStorage.setItem('tumbler.juno-parakite-tour.v1','seen');
      const raf=window.requestAnimationFrame.bind(window);let queue=[],t=0;window.__hold=false;
      window.requestAnimationFrame=f=>window.__hold?(queue.push(f),queue.length):raf(s=>{t=s;window.__hold?queue.push(f):f(s);});
      window.__step=ms=>{t+=ms;const q=queue;queue=[];for(const f of q)f(t);};});
    const began=Date.now();await page.goto((process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8186')+'/client/web/scene.html');
    await page.waitForFunction(()=>window.tumbler?.startup.rendered,null,{timeout:200000});const load_s=(Date.now()-began)/1000;note('loaded '+load_s);
    await page.click('#loading-begin');await page.waitForFunction(()=>tumbler.startup.playing&&tumbler.neighbours,null,{timeout:90000});
    await page.waitForFunction(()=>!tumbler.navigation.shot,null,{timeout:30000}).catch(()=>{});note('playing');
    await page.evaluate(()=>{const t=tumbler,s=t.navigation.state,p=t.camera.position,f=Math.atan2(s.y+p.z,s.x-p.x),api=t.folkLayer.api;window.__hold=true;
      api.world.cats.forEach((c,i)=>{api.setController(c.id,'agent');const a=2.2+1.5*Math.floor(i/6),b=(i%6-2.5)*1.1,x=s.x+a*Math.cos(f)-b*Math.sin(f),y=s.y+a*Math.sin(f)+b*Math.cos(f);
        c.body.mode='walk';c.body.state={...c.body.state,x,y,z:t.navigation.sampleFloor(x,y),heading:f+Math.PI,speed:0,vx:0,vy:0};c.body.facing=f+Math.PI;api.command(c.id,{verb:'wait',seconds:600});});});
    await page.waitForTimeout(300);await page.evaluate(()=>{for(let i=0;i<60;i++)__step(16);});
    note('placed');if(process.argv[2])await page.screenshot({path:process.argv[2],type:'jpeg',quality:88});
    const ms=await page.evaluate(()=>{const t=tumbler,gl=t.renderer.getContext(),px=new Uint8Array(4),g=t.folkLayer.group,on=[],off=[];
      for(let i=0;i<240;i++){g.visible=!(i%2);const a=performance.now();__step(16);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);if(i>30)(i%2?off:on).push(performance.now()-a);}
      g.visible=true;const mid=v=>+v.sort((a,b)=>a-b)[v.length>>1].toFixed(2);return {with_cats:mid(on),without:mid(off),textures:t.renderer.info.memory.textures};});
    console.log(JSON.stringify({load_s,...ms,load1m:+require('os').loadavg()[0].toFixed(1),errors}));
  }finally{clearTimeout(deadline);await Promise.race([browser.close(),new Promise(r=>setTimeout(r,5000))]);}
  process.exit(errors.length?1:0);
})();
