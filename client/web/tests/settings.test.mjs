// The player's settings: kept, checked, and driving what they say. Run: node --test client/web/tests/settings.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';
import {ACCESS,createSettings,GROUPS,motionOf,SETTINGS} from '../src3d/settings.js';
import {createHold} from '../src3d/flight-input.js';

const store=(kept={})=>{const m=new Map(Object.entries(kept));return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),m};};
const KEY='tumbler.settings';

test('every setting has a name, and a first value it allows',()=>{
  const s=createSettings({storage:store()});
  assert.equal(SETTINGS.size,[...GROUPS,...ACCESS].flatMap(g=>g.settings).length,'no id twice');
  for(const [id,{label,first}] of SETTINGS){assert.ok(label);const other=createSettings({storage:store({[KEY]:JSON.stringify({[id]:first()})})});assert.equal(other.get(id),s.get(id));}
});

test('a choice is kept for the next visit; what cannot be read or is out of range is its first value',()=>{
  const storage=store();createSettings({storage}).set('volume',40);assert.equal(createSettings({storage}).get('volume'),40);
  for(const kept of ['not json','null','[]','{"volume":900,"motion":"wild","vibration":"yes","lookSpeed":null,"unknown":1,"textSize":"125"}']){
    const s=createSettings({storage:store({[KEY]:kept})});
    assert.deepEqual(['volume','motion','vibration','lookSpeed'].map(s.get),[100,'full',true,100],kept);
  }
  assert.equal(createSettings({storage:store({[KEY]:'{"volume":900,"textSize":"125"}'})}).get('textSize'),'125','one bad value does not lose the rest');
  const refused=createSettings({storage:{getItem(){throw Error('blocked');},setItem(){throw Error('full');}}});refused.set('volume',10);assert.equal(refused.get('volume'),10,'a browser that keeps nothing still plays');
});

test('what the system asks for is the first value, until the player chooses',t=>{
  const saved=globalThis.matchMedia;globalThis.matchMedia=q=>({matches:/reduce|more/.test(q)});t.after(()=>{globalThis.matchMedia=saved;});
  const storage=store(),s=createSettings({storage});assert.equal(s.get('contrast'),'high');
  s.set('contrast','standard');assert.equal(createSettings({storage}).get('contrast'),'standard');s.reset();assert.equal(s.get('contrast'),'high');
});

test('reduced motion is off until the player turns it on, whatever their system asks; then it holds over Motion',t=>{
  const saved=globalThis.matchMedia;globalThis.matchMedia=()=>({matches:true});t.after(()=>{globalThis.matchMedia=saved;});
  const s=createSettings({storage:store()});assert.equal(s.get('reducedMotion'),false);assert.equal(motionOf(s),'full');
  s.set('motion','subtle');assert.equal(motionOf(s),'subtle');s.set('reducedMotion',true);assert.equal(motionOf(s),'reduced');
  s.set('reducedMotion',false);assert.equal(motionOf(s),'subtle','what Motion was before is kept');
});

test('what a setting drives hears it at once, on each change, and on a reset',()=>{
  const s=createSettings({storage:store()}),heard=[];s.drive({volume:v=>heard.push(v)});
  s.set('volume',50);s.set('volume',50);s.set('volume',500);s.set('music',10);s.reset();assert.deepEqual(heard,[100,50,100]);
});

test('hold, or press once: a second press or a jump ends it',()=>{
  const hold=createHold();assert.deepEqual([true,true,false].map(d=>hold.read(d)),[true,true,false]);
  hold.once=true;assert.deepEqual([true,true,false,false,true,false].map(d=>hold.read(d)),[true,true,true,true,false,false]);
  hold.read(true);hold.read(false);assert.equal(hold.read(false,true),false,'the jump');
  assert.equal(hold.read(true,true),true,'pressed again in the air, the jump still held: a roll out of the landing');assert.equal(hold.read(false,true),true);
  hold.clear();assert.equal(hold.read(false),false);
});
