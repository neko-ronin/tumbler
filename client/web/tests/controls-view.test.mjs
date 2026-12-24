// The controls view and the note on opening the menu. Run: node --test client/web/tests/controls-view.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GROUPS,createMenuHint,groupFor,nearestTowards} from '../src3d/controls-view.js';

test('every group is short, and every row names keys and controller buttons',()=>{
  assert.equal(new Set(GROUPS.map(g=>g.id)).size,GROUPS.length);
  for(const {id,rows} of GROUPS){
    assert.ok(rows.length>0&&rows.length<=8,`${id}: ${rows.length} rows`);
    for(const [action,keys,pad] of rows)assert.ok(action&&keys.length&&pad.length,`${id}: ${action}`);
  }
});

test('it opens on the group for what he is doing',()=>{
  const cases=[['walk',{},'move'],['walk',{mode:'swim'},'water'],['walk',{mode:'stair'},'climbing'],['walk',{mode:'climb'},'climbing'],
    ['walk',{mode:'climb',launchReady:true},'flying'],['parakite',{grounded:true},'flying'],['paramotor',{},'flying'],['gondola',{},'rides'],['wagon',{},'rides'],
    ['walk',{skates:true},'rides'],['walk',{sliding:true},'acrobatics'],['walk',{balance:{phase:'roll'}},'acrobatics'],['walk',{balance:{phase:'steady'}},'move'],['orbit',null,'move']];
  for(const [mode,state,group] of cases){assert.equal(groupFor(mode,state),group,`${mode} ${JSON.stringify(state)}`);assert.ok(GROUPS.some(g=>g.id===group));}
  assert.equal(groupFor('walk',{},{neighbour:true}),'neighbours');
  assert.equal(groupFor('walk',{},{armed:true}),'sword');
});

test('the note on the menu shows once, after the opening, waits out a conversation, and is not needed once he has opened it',()=>{
  const run=(hint,seconds,at)=>{let shown=0;for(let t=0;t<seconds;t+=.1)if(hint.step(.1,{playing:true,busy:false,menu:false,...at}))shown+=.1;return shown;};
  const hint=createMenuHint();
  assert.equal(run(hint,60,{playing:false}),0,'not behind the loading screen or during the opening');
  const first=run(hint,3);assert.ok(first>1.5);
  assert.equal(run(hint,60,{busy:true}),0,'not over a conversation');
  const rest=run(hint,60);assert.ok(rest>2&&Math.abs(first+rest-7)<.3,`${first+rest} s in all`);
  assert.equal(run(hint,60),0,'once');
  const opened=createMenuHint();opened.step(.1,{playing:false,busy:true,menu:true});assert.equal(run(opened,60),0);
});

test('focus goes to the nearest button that way, and stays put when there is none',()=>{
  const points=[[0,0],[0,40],[0,80],[300,10],[380,10]];
  assert.equal(nearestTowards(points,[0,0],[0,1]),1);assert.equal(nearestTowards(points,[0,0],[1,0]),3);
  assert.equal(nearestTowards(points,[300,10],[1,0]),4);assert.equal(nearestTowards(points,[0,0],[0,-1]),-1);assert.equal(nearestTowards(points,[0,0],[-1,0]),-1);
});

test('no card of controls during play: the page and the player UI have none',()=>{
  for(const file of ['../scene.html','../src3d/player-ui.js'])assert.doesNotMatch(readFileSync(new URL(file,import.meta.url),'utf8'),/key-card|card-folded/);
});
