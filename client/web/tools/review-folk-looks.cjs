// Close pictures of cats beside Cat Ronin on the fur stage (character-lab/fur.html): the game's materials without its valley.
//   NODE_PATH=<playwright> CHROME_PATH=<chrome> node client/web/tools/review-folk-looks.cjs <out> ume,tobu [view ...]
//   a view may carry a pose: ume.body@walk:.25 is a quarter of the way through her walk
//   env: TUMBLER_REVIEW_URL (default http://127.0.0.1:8186), LIGHT=golden|back|dusk|fog|moon
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const [out,cats,...only]=process.argv.slice(2),light=process.env.LIGHT||'golden';fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--use-angle=metal','--enable-gpu']});let bad=0;
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    page.on('pageerror',e=>{bad++;console.log('PAGEERR',e.message);});page.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.location().url)){bad++;console.log('CONSOLE',m.text().slice(0,600));}});
    await page.goto(`${process.env.TUMBLER_REVIEW_URL||'http://127.0.0.1:8186'}/client/web/character-lab/fur.html?cats=${cats}&fur=fins`);
    await page.waitForFunction(()=>window.ready,null,{timeout:60000});
    const views=only.length?only:cats.split(',').flatMap(c=>['face','three','body','back'].map(v=>`${c}.${v}`));
    for(const v of views){const [view,clip,at]=v.split(/[@:]/);if(clip)await page.evaluate(a=>pose(...a),[view.split('.')[0],clip,+at||0]);
      await page.evaluate(n=>show(n),{view,light});await page.locator('#c').screenshot({path:path.join(out,`${v.replace(/[@:]/g,'-')}.jpg`),type:'jpeg',quality:90});}
    console.log('pictures',views.length,'errors',bad);
  }finally{await browser.close();}
  process.exit(bad?1:0);
})();
