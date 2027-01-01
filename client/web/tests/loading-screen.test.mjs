import test from 'node:test';
import assert from 'node:assert/strict';
import {createLoadingScreen,warmScene} from '../src3d/loading.js';

class Element extends EventTarget {
  constructor(){super();this.dataset={};this.hidden=false;this.disabled=false;this.textContent='';this.attributes={};this.max=0;this.value=0;}
  setAttribute(name,value){this.attributes[name]=value;}
  getAttribute(name){return this.attributes[name];}
  focus(){this.focused=true;}
  click(){this.dispatchEvent(new Event('click'));}
}
function page(){
  const ids=['loading-screen','world','loading-message','loading-progress','loading-percent','loading-footnote','loading-begin','loading-title','loading-retry'];
  const elements=Object.fromEntries(ids.map(id=>[id,new Element()]));
  const previous={document:globalThis.document,window:globalThis.window},frames=[];
  globalThis.requestAnimationFrame=f=>frames.push(f);
  const classes=new Set();
  globalThis.document={getElementById:id=>elements[id],body:{dataset:{},classList:{add:name=>classes.add(name),remove:name=>classes.delete(name),contains:name=>classes.has(name)}},hidden:false};
  globalThis.window=new EventTarget();
  const restore=()=>{
    if(previous.document===undefined)delete globalThis.document;else globalThis.document=previous.document;
    if(previous.window===undefined)delete globalThis.window;else globalThis.window=previous.window;
  };
  return {elements,classes,restore,frame(){for(const f of frames.splice(0))f();}};
}

test('the journal meter is the preparation: it never rewinds and ready is a real finish',t=>{
  const {elements,restore}=page();t.after(restore);
  const loading=createLoadingScreen();
  assert.equal(elements['loading-begin'].hidden,true,'the entry button does not exist while the world is being prepared');
  loading.phase('Unpacking…',1);
  assert.equal(elements['loading-progress'].max,1);
  assert.equal(elements['loading-progress'].value,.2);
  assert.equal(elements['loading-percent'].textContent,'20%');
  loading.meter(.55,'Rendering the village…');
  assert.equal(elements['loading-progress'].value,.55);
  loading.meter(.4,'A step that settled again');
  assert.equal(elements['loading-progress'].value,.55,'a re-settling step must not move the bar backwards');
  assert.equal(elements['loading-message'].textContent,'A step that settled again');
});

test('warm-up progress cannot reach 100% before entry is ready',t=>{
  const {elements,restore}=page();t.after(restore);
  const loading=createLoadingScreen();
  loading.meter(1,'Drawing the meadow…');
  assert.equal(elements['loading-progress'].value,.99);
  assert.equal(elements['loading-percent'].textContent,'99%');
  assert.equal(elements['loading-begin'].hidden,true);
  assert.equal(elements['loading-screen'].hidden,false);
});

test('the ready state holds the world and one gesture enters it exactly once',t=>{
  const {elements,restore}=page();t.after(restore);
  const loading=createLoadingScreen();
  let entered=0;
  loading.ready('The valley is ready.',()=>entered++);
  assert.equal(elements['loading-progress'].value,1);
  assert.equal(elements['loading-percent'].textContent,'100%');
  assert.equal(elements['loading-message'].textContent,'The valley is ready.');
  assert.equal(elements['loading-begin'].hidden,false);
  assert.equal(elements['loading-footnote'].textContent,'Sound begins when you step in. On a controller, press A.');
  assert.equal(elements['loading-screen'].hidden,false,'ready is not entered: the world stays covered until the gesture');
  assert.equal(elements['world'].attributes['aria-busy'],undefined,'ready alone does not touch world busy state');
  elements['loading-begin'].dispatchEvent(new Event('click'));
  assert.equal(entered,1);
  elements['loading-begin'].dispatchEvent(new Event('click'));
  assert.equal(entered,1,'the entry gesture is spent once');
  loading.reveal();
  assert.equal(elements['loading-screen'].hidden,true);
  assert.equal(elements['world'].attributes['aria-busy'],'false');
});

test('a failure or reload takes the entry away again',t=>{
  const {elements,restore}=page();t.after(restore);
  const loading=createLoadingScreen();
  let entered=0;
  loading.ready('The valley is ready.',()=>entered++);
  loading.show('The light slipped away. Preparing it again…');
  assert.equal(elements['loading-begin'].hidden,true);
  assert.equal(elements['loading-progress'].value,0);
  assert.equal(elements['loading-footnote'].textContent,'Take a breath. We’re getting the whole place ready.');
  elements['loading-begin'].dispatchEvent(new Event('click'));
  assert.equal(entered,0,'a stale ready handler cannot enter the world');
});

test('the final preparation phase and recovery keep the title supplied by the build',t=>{
  const {elements,restore}=page();t.after(restore);
  const title=elements['loading-title'];
  title.textContent='Neko Valley';
  const loading=createLoadingScreen();
  loading.phase('Growing the world…',3);
  loading.show();
  assert.equal(elements['loading-screen'].dataset.art,'journal');
  assert.equal(title.textContent,'Neko Valley');
  loading.fail(new Error('Interrupted'));
  assert.equal(title.textContent,'A pause in the journey');
  loading.show();
  assert.equal(title.textContent,'Neko Valley');
});

test('warm progress reports the stable draws the completion rule requires',async()=>{
  let frame=0;
  const seen=[];
  const result=await warmScene({
    prepare(){},compile:async()=>{},render(){frame++;},
    signature:()=>frame<3?'first':'settled',pending:()=>false,
    finish:async()=>{},paint:async()=>{},stableFrames:3,
    onProgress(state){seen.push(state);},
  });
  assert.equal(result.frames,6);
  assert.deepEqual(seen.map(s=>s.frames),[1,2,3,4,5,6]);
  assert.deepEqual(seen.map(s=>s.stable),[0,1,0,1,2,3],'a changed signature restarts the stable count');
  assert.ok(seen.every(s=>s.stableFrames===3));
});

test('with a pencil at work the painting waits for it; the pencil follows the loading and is told when to finish',t=>{
  const {elements,restore}=page(),sent=[];globalThis.journalSketch={to:(share,hurry)=>sent.push([share,hurry])};
  t.after(()=>{delete globalThis.journalSketch;restore();});
  const loading=createLoadingScreen();
  loading.phase('Growing…',3);
  assert.equal(elements['loading-screen'].dataset.art,undefined);
  assert.ok(sent.at(-1)[0]>.5&&sent.at(-1)[0]<1&&!sent.at(-1)[1]);
  loading.ready('The valley is ready.',()=>{});
  assert.ok(sent.at(-1)[0]>=1&&sent.at(-1)[1]);
});
test('the stroke file is whole, and every stroke and wash lies on the page',async()=>{
  const {readFileSync}=await import('node:fs'),b=readFileSync(new URL('../art/loading/journal-valley-strokes-v1.bin',import.meta.url));
  assert.equal(b.toString('latin1',0,4),'TSK1');let at=8,n=b.readUInt32LE(4);assert.ok(n>4000);
  while(n--){const points=b[at];assert.ok(points>=2);at+=2;for(let i=0;i<points;i++,at+=4)assert.ok(b.readUInt16LE(at)<1334&&b.readUInt16LE(at+2)<556);}
  // Then the brush's washes: two ends and a width each.
  n=b.readUInt32LE(at);assert.ok(n>100);at+=4;for(;n--;at+=10)assert.ok(b.readUInt16LE(at)<1334&&b.readUInt16LE(at+2)<556&&b.readUInt16LE(at+4)<1334&&b.readUInt16LE(at+6)<556&&b.readUInt16LE(at+8)>0);
  assert.equal(at,b.length);
});
test('A on a controller steps into the world, once, and not with a button held since before it was ready',t=>{
  const {elements,frame,restore}=page(),saved=Object.getOwnPropertyDescriptor(globalThis,'navigator');let down=[],entered=0;
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{getGamepads:()=>[{connected:true,buttons:Array.from({length:16},(_,i)=>({pressed:down.includes(i)}))}]}});
  t.after(()=>{restore();Object.defineProperty(globalThis,'navigator',saved);});
  const loading=createLoadingScreen(),press=(...b)=>{down=b;frame();};
  press(0);press();press(0);loading.ready('Ready',()=>{entered++;});frame();assert.equal(entered,0,'held');
  press();press(1);assert.equal(entered,0,'another button');press();press(0);frame();assert.equal(entered,1);
  press();press(9);assert.equal(entered,1,'already on the way in');
  loading.reveal();frame();elements['loading-retry'].addEventListener('click',()=>{entered+=10;});
  loading.fail(new Error('x'));press();press(9);assert.equal(entered,11,'Try again');
});
