/** The player's menu on a page of plain objects: enough of the DOM for player-ui.js and its views, no layout. */
import * as T from '../../vendor/three.module.min.js';

export class El extends EventTarget{
  constructor(tag){super();Object.assign(this,{tagName:tag.toUpperCase(),children:[],parentElement:null,dataset:{},attributes:{},hidden:false,disabled:false,rect:null,text:''});
    this.style={setProperty(k,v){this[k]=v;}};
    const names=new Set();this.names=names;this.classList={add:(...n)=>n.forEach(x=>names.add(x)),remove:(...n)=>n.forEach(x=>names.delete(x)),contains:n=>names.has(n),toggle:(n,on=!names.has(n))=>{on?names.add(n):names.delete(n);return on;}};}
  set className(v){this.names.clear();for(const n of v.split(' '))if(n)this.names.add(n);} get className(){return [...this.names].join(' ');}
  set textContent(v){this.children=[];this.text=String(v);} get textContent(){return this.text+this.children.map(c=>c.textContent??c).join('');}
  append(...kids){for(const k of kids){if(k instanceof El){k.remove();k.parentElement=this;}this.children.push(k);}}
  appendChild(k){this.append(k);return k;} prepend(k){this.append(k);this.children.unshift(this.children.pop());}
  replaceChildren(...kids){for(const c of this.children)if(c instanceof El){c.parentElement=null;if(c.contains(document.activeElement))document.activeElement=document.body;}this.children=[];this.text='';this.append(...kids);}
  remove(){const p=this.parentElement;if(p)p.children.splice(p.children.indexOf(this),1);this.parentElement=null;}
  contains(n){for(;n;n=n.parentElement)if(n===this)return true;return false;}
  get isConnected(){return document.body.contains(this);} get offsetParent(){for(let n=this;n;n=n.parentElement)if(n.hidden)return null;return document.body;}
  get offsetWidth(){return 0;}
  setAttribute(k,v){this.attributes[k]=String(v);} getAttribute(k){return this.attributes[k]??null;} removeAttribute(k){delete this.attributes[k];}
  focus(){document.activeElement=this;} blur(){document.activeElement=document.body;}
  click(){this.onclick?.({currentTarget:this,target:this});this.dispatchEvent(new Event('click'));}
  getBoundingClientRect(){return this.rect??{left:0,top:0,right:1000,bottom:600,width:1000,height:600};}
  getContext(){return new Proxy({},{get:(o,k)=>k==='createImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4)}):o[k]??(()=>{}),set:(o,k,v)=>{o[k]=v;return true;}});}
  closest(sel){for(let n=this;n;n=n.parentElement)if(sel===`#${n.id}`)return n;return null;}
  *all(){for(const c of this.children)if(c instanceof El){yield c;yield* c.all();}}
  matches(sel){return sel.split(',').some(one=>{const [,tag,cls,rest]=one.trim().match(/^([a-z]*)((?:\.[\w-]+)*)(.*)$/);
    return (!tag||tag.toUpperCase()===this.tagName)&&cls.split('.').filter(Boolean).every(c=>this.names.has(c))&&(!rest.includes(':disabled')||!this.disabled);});}
  querySelectorAll(sel){return [...this.all()].filter(n=>n.matches(sel));} querySelector(sel){return this.querySelectorAll(sel)[0]??null;}
}

/** The page's globals, put back when the test ends. Pads are whatever `page.pads` holds; frames run on `page.frame()`. */
export function page(t){
  const names=['document','window','navigator','requestAnimationFrame','matchMedia','localStorage','addEventListener'],saved=names.map(n=>[n,Object.getOwnPropertyDescriptor(globalThis,n)]);
  const set=(n,value)=>Object.defineProperty(globalThis,n,{configurable:true,writable:true,value}),frames=[],stored=new Map();
  const doc=new EventTarget(),win=new EventTarget(),out={pads:[],stored,frame(ms=0){for(const f of frames.splice(0))f(ms);}};
  Object.assign(doc,{createElement:tag=>new El(tag),body:new El('body'),documentElement:new El('html'),head:new El('head'),hidden:false,activeElement:null,
    querySelector:()=>null,getElementById:()=>null});doc.activeElement=doc.body;
  set('document',doc);set('window',win);set('navigator',{getGamepads:()=>out.pads});set('requestAnimationFrame',f=>frames.push(f));
  set('matchMedia',()=>({matches:false,addEventListener(){}}));set('addEventListener',win.addEventListener.bind(win));
  set('localStorage',{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,String(v)),removeItem:k=>stored.delete(k)});
  t.after(()=>{for(const [n,d] of saved)if(d)Object.defineProperty(globalThis,n,d);else delete globalThis[n];});
  out.pad=(...down)=>{const pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:down.includes(i),value:+down.includes(i)}))};out.pads=[pad];return pad;};
  /** Press and let go, a frame each. */
  out.tap=(...down)=>{out.pad(...down);out.frame();out.pad();out.frame();};
  out.key=(code,props={})=>{const e=Object.assign(new Event('keydown',{cancelable:true}),{code,key:code,repeat:false,...props});win.dispatchEvent(e);return e;};
  return out;
}

/** The menu over a small flat valley, in play. `options` go to createPlayerUI. */
export async function menu(t,options={}){
  const p=page(t),{createPlayerUI}=await import('../../src3d/player-ui.js'),{createSettings}=await import('../../src3d/settings.js'),settings=createSettings(),canvas=document.createElement('canvas'),world=Object.assign(document.createElement('div'),{id:'world',inert:false});world.append(canvas);document.body.append(world);
  document.body.dataset.uiMode='player';document.body.classList.add('ready');
  let menuKey=null;window.addEventListener('keydown',e=>menuKey?.(e),true);  // first in line, as in main.js
  const holders=new Set(),log=[],at=(id,x,y)=>({id,label:id,kind:'place',arrive_xy_m:[x,y],about:`About ${id}`,facing_deg:0});
  const navigation={state:{x:0,y:0,z:0,mode:'ground'},mode:'walk',view:'chase',shot:null,shotActive:false,canLetGo:false,get suspended(){return holders.size>0;},suspend(on,owner='scene'){on?holders.add(owner):holders.delete(owner);},glideFrom(){log.push('glide');}};
  const ui=createPlayerUI({settings,onPause:(on,reason)=>log.push(on?`paused:${reason}`:'resumed'),places:[at('tumble-hill',-900,900),at('tree-village',0,0),at('lake-shore',900,-900)],
    arriveAt:pl=>log.push(`travel:${pl.id}`),startParakite:id=>log.push(`fly:${id}`),navigation,ground:{height:()=>0},snowAt:()=>0,trees:[],worldmap:{water:{bodies:[]}},
    courses:[],timeOfDay:()=>'golden',nextTimeOfDay:()=>'amber',showLight(){},canvas,camera:new T.PerspectiveCamera(),fog:{near:1,far:2},clouds:{clear:{value:0},clearRect:{value:new T.Vector4()}},...options});
  menuKey=ui.key;
  return {settings,world,page:p,frame:p.frame,pad:p.pad,tap:p.tap,key:p.key,ui,navigation,log,canvas,get now(){return document.activeElement;},
    button:text=>[...document.body.all()].find(n=>n.tagName==='BUTTON'&&n.offsetParent&&n.textContent===text)};
}
