// The menu is the pause. Run: node --test client/web/tests/pause.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {menu} from './helpers/menu.mjs';
import {pausePlay,playNow} from '../src3d/play-clock.js';

test('the play clock stands still while paused, and runs on from there',t=>{
  let wall=1000;t.mock.method(performance,'now',()=>wall);
  assert.equal(playNow(),1000);pausePlay(true);wall=9000;assert.equal(playNow(),1000);pausePlay(true);wall=9500;assert.equal(playNow(),1000,'asked twice');
  pausePlay(false);assert.equal(playNow(),1000);wall=9600;assert.equal(playNow(),1100);pausePlay(false);assert.equal(playNow(),1100);
});

test('drawFrame steps nothing while the menu is open, and says so first',()=>{
  const main=readFileSync(new URL('../src3d/main.js',import.meta.url),'utf8');
  assert.match(main,/function drawFrame\(time,delta\)\{\s*if\(playerUI\.isOpen\)delta=0;/);
});

test('in play the menu opens on the map, stops the game, and gives it back',async t=>{
  const m=await menu(t);m.key('KeyM');
  assert.ok(m.ui.isOpen);assert.ok(m.navigation.suspended);assert.deepEqual(m.log,['paused:menu']);assert.ok(m.button('Map'));
  m.key('Escape');assert.ok(!m.ui.isOpen);assert.ok(!m.navigation.suspended);assert.deepEqual(m.log,['paused:menu','resumed','glide']);
});

test('over a scene it opens without a map, its keys do not reach the scene, and the scene keeps him afterwards',async t=>{
  const m=await menu(t);let heard=0;window.addEventListener('keydown',()=>{heard++;},true);
  m.navigation.suspend(true);m.key('KeyM');assert.ok(m.ui.isOpen);assert.equal(m.button('Map'),undefined);
  heard=0;m.key('KeyE');m.key('KeyE',{metaKey:true});assert.equal(heard,0);
  m.key('Escape');assert.ok(!m.ui.isOpen);assert.ok(m.navigation.suspended,'the scene still has him');assert.ok(!m.log.includes('glide'),'the camera is the scene\'s');
  // A scene that ends behind the menu lets go of its own hold, not the menu's.
  m.key('KeyM');m.navigation.suspend(false);assert.ok(m.navigation.suspended);m.key('Escape');assert.ok(!m.navigation.suspended);
});

test('it opens by itself when the page is hidden or the controller in use goes, not behind a card',async t=>{
  let covered=false;const m=await menu(t,{covered:()=>covered});
  const hide=()=>{document.hidden=true;document.dispatchEvent(new Event('visibilitychange'));document.hidden=false;document.dispatchEvent(new Event('visibilitychange'));};
  covered=true;hide();m.key('KeyM');assert.ok(!m.ui.isOpen);covered=false;
  hide();assert.ok(m.ui.isOpen,'and stays open on return');m.key('Escape');
  const gone=()=>{m.page.pads=[];window.dispatchEvent(new Event('gamepaddisconnected'));m.frame();};
  m.pad();m.frame();m.key('KeyX');gone();assert.ok(!m.ui.isOpen,'he was on the keyboard');
  m.tap(0);gone();assert.ok(m.ui.isOpen);assert.deepEqual(m.log.filter(l=>l.startsWith('paused')),['paused:hidden','paused:pad_lost']);
});
