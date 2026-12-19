// The saved game in the browser: nothing the player had is ever lost. Run: node --test client/web/tests/save.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {createSaves,KEY,KEPT} from '../src3d/save.js';
import {createStory} from '../../../shared/story/state.js';import {writeSave} from '../../../shared/story/save.js';
const intro=JSON.parse(readFileSync(new URL('../../../shared/story/intro.json',import.meta.url))),log={};
const good=writeSave({time_s:12,story:createStory(intro)},intro);
const store=(data={},full=false)=>({data,getItem:k=>data[k]??null,setItem(k,v){if(full)throw Object.assign(new Error(),{name:'QuotaExceededError'});data[k]=v;},removeItem(k){delete data[k];}});
const open=storage=>createSaves({intro,storage,log});

test('a good save loads; none at all starts fresh without a word',()=>{
  assert.equal(open(store({[KEY]:good})).loaded.time_s,12);
  const s=open(store());assert.deepEqual([s.loaded,s.notice,s.kept],[null,null,null]);assert.ok(s.write(good));
});
test('an unreadable save is set aside, explained, and never written over, even a second one',()=>{
  const storage=store({[KEY]:'{bad'}),s=open(storage);
  assert.match(s.notice,/damaged/);assert.equal(s.kept,'{bad');s.write(good);assert.equal(storage.data[KEPT],'{bad');
  storage.data[KEY]='{worse';assert.equal(open(storage).kept,'{worse');assert.equal(storage.data[KEPT],'{bad');
});
test('if it cannot be set aside it stays put and this visit is not saved over it',()=>{
  const storage=store({[KEY]:'{bad'},true),s=open(storage);assert.match(s.notice,/will not be saved/);assert.equal(s.write(good),false);assert.equal(storage.data[KEY],'{bad');
});
test('a file is checked before it replaces the game, and the old game cannot then save over it',()=>{
  const storage=store({[KEY]:good}),s=open(storage),other=writeSave({time_s:99,story:createStory(intro)},intro);
  assert.match(s.replace('{"a":1}'),/not a save/);assert.equal(storage.data[KEY],good);
  assert.equal(s.replace(other),null);s.write(good);assert.equal(open(storage).loaded.time_s,99);
});
test('starting over leaves no game and no winter behind',()=>{
  const storage=store({[KEY]:good,'tumbler.winter':'1'}),s=open(storage);assert.ok(s.clear());s.write(good);assert.deepEqual(storage.data,{});
});
test('a browser without storage still plays',()=>{
  const s=createSaves({intro,storage:{getItem(){throw new Error();},setItem(){throw new Error();}},log});assert.equal(s.loaded,null);assert.equal(s.write(good),false);
});
