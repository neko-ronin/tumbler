import test from 'node:test';
import assert from 'node:assert/strict';
import {createWinter,loadWinter,markSnowCaps,winterLight,WINTER_LIGHT} from '../src3d/winter.js';

const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))};};
const quiet={info(){}};

test('one flag turns the snow, the grass and the light, and is saved',()=>{
  const storage=memory(),style={winter:{value:0}},grass={visible:true},told=[];
  globalThis.localStorage=storage;
  const w=createWinter({style,hidden:[grass],onChange:(on,source)=>told.push([on,source]),log:quiet});
  assert.equal(w.on,false);assert.deepEqual(told,[[false,'load']],'the page hears the flag it loaded with');
  w.set(true);
  assert.equal(style.winter.value,1);assert.equal(grass.visible,false);assert.deepEqual(told.at(-1),[true,'play']);
  assert.deepEqual(loadWinter('',storage),{on:true,source:'saved'});
  w.toggle();
  assert.equal(style.winter.value,0);assert.equal(grass.visible,true);
  assert.deepEqual(loadWinter('',storage),{on:false,source:'saved'});
});

test('the url overrides the saved flag for one load',()=>{
  const storage=memory();storage.setItem('tumbler.winter','1');
  assert.deepEqual(loadWinter('?winter=0',storage),{on:false,source:'url'});
  assert.deepEqual(loadWinter('?winter=1',memory()),{on:true,source:'url'});
  assert.deepEqual(loadWinter('?winter=maybe',storage),{on:true,source:'saved'});
});

test('winter keeps each preset\'s sun direction and wind phase',()=>{
  const golden={direction:[-.64,.48,-.55],color:'#ffdda2',windPhase:'evening',intensity:2};
  assert.equal(winterLight(golden,'golden',false),golden);
  const w=winterLight(golden,'golden',true);
  assert.deepEqual(w.direction,golden.direction);assert.equal(w.windPhase,'evening');assert.equal(w.color,WINTER_LIGHT.golden.color);
});

test('snow caps skip see-through materials',()=>{
  const solid={userData:{}},glass={transparent:true,userData:{}};
  const root={traverse:f=>[{material:solid},{material:[glass]}].forEach(f)};
  assert.equal(markSnowCaps([root,null]),1);
  assert.equal(solid.userData.snowCap.value,1);assert.equal(glass.userData.snowCap,undefined);
});
