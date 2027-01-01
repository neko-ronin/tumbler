// The settings view, with a keyboard and with a controller. Run: node --test client/web/tests/settings-view.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';
import {menu} from './helpers/menu.mjs';
import {ACCESS,GROUPS} from '../src3d/settings.js';
import {savePanel} from '../src3d/save.js';

const saves={notice:null,version:1,kept:null,cleared:0,clear(){this.cleared++;return true;}};
const open=async(t,options)=>{const m=await menu(t,options);m.key('KeyM');m.key('BracketRight');m.key('BracketRight');return m;};
const setting=(m,id)=>[...document.body.all()].find(n=>n.id===`setting-${id}`);

for(const [view,groups,turns] of [['Settings',GROUPS,0],['Accessibility',ACCESS,1]])test(`${view}: every setting is a row with a name, reached by going down, and the way out is in the bar above`,async t=>{
  const m=await open(t),names=[];for(let i=0;i<turns;i++)m.key('BracketRight');
  for(let i=0;i<40;i++){const row=[...document.body.all()].find(n=>n.names.has('setting')&&n.contains(m.now)),name=row?.querySelector('.setting-words').textContent;if(name&&!names.includes(name))names.push(name);m.key('ArrowDown');}
  for(const {label} of groups.flatMap(g=>g.settings))assert.ok(names.some(n=>n.startsWith(label)),`${label}: ${names}`);
  for(let i=0;i<40;i++)m.key('ArrowUp');assert.equal(m.now.textContent,view);
  while(m.now.textContent!=='Close'&&m.now.textContent!=='Map')m.key('ArrowRight');assert.equal(m.now.textContent,'Close');m.key('Enter');assert.ok(!m.ui.isOpen);
});

test('left and right move a slider and stop at its ends; a choice and a switch take one press',async t=>{
  const m=await open(t),volume=setting(m,'volume');assert.equal(m.now,volume);
  m.key('ArrowRight');assert.equal(m.settings.get('volume'),100);m.key('ArrowLeft');assert.equal(m.settings.get('volume'),90);assert.equal(volume.getAttribute('aria-valuetext'),'90%');
  for(let i=0;i<20;i++)m.key('ArrowLeft');assert.equal(m.settings.get('volume'),0);
  // The mouse and the browser's own slider keys come in as `input`.
  volume.value='30';volume.dispatchEvent(new Event('input'));assert.equal(m.settings.get('volume'),30);
  const invert=setting(m,'invertLook');invert.focus();m.key('Space');assert.equal(m.settings.get('invertLook'),true);assert.equal(invert.getAttribute('aria-checked'),'true');
  m.key('Space',{repeat:true});assert.equal(m.settings.get('invertLook'),true,'held, it does not flicker');
  m.key('ArrowDown');assert.equal(m.now.textContent,'Full');m.key('ArrowRight');m.key('Enter');assert.equal(m.settings.get('motion'),'subtle');
  assert.equal(m.now.getAttribute('aria-pressed'),'true');
  m.button('Reset settings').click();assert.deepEqual(['volume','invertLook','motion'].map(m.settings.get),[100,false,'full']);assert.equal(volume.value,100);
});

test('reduced motion is a switch in the accessibility view, off at first; the reset in Settings reaches it',async t=>{
  const m=await open(t);m.key('BracketRight');const still=setting(m,'reducedMotion');assert.equal(m.now,still);assert.equal(still.textContent,'Off');
  m.key('Enter');assert.equal(m.settings.get('reducedMotion'),true);assert.equal(still.getAttribute('aria-checked'),'true');
  m.key('BracketLeft');m.button('Reset settings').click();assert.equal(m.settings.get('reducedMotion'),false);assert.equal(still.textContent,'Off');
});

test('the same on a controller',async t=>{
  const m=await menu(t);m.tap(9);assert.ok(m.ui.isOpen);m.tap(5);m.tap(5);assert.equal(m.now,setting(m,'volume'));
  m.tap(14);assert.equal(m.settings.get('volume'),90);m.tap(13);assert.equal(m.now,setting(m,'music'));
  const stick=m.pad();stick.axes[1]=1;m.frame();m.frame();assert.equal(m.now,setting(m,'windWater'),'one step a push');
  setting(m,'vibration').focus();m.tap(0);assert.equal(m.settings.get('vibration'),false);
  m.tap(1);assert.ok(!m.ui.isOpen);
});

test('the browser keeps the keys the menu has no use for',async t=>{
  const m=await open(t);for(const code of ['Tab','F5','F12'])assert.equal(m.key(code).defaultPrevented,false,code);
  assert.equal(m.key('KeyR',{metaKey:true}).defaultPrevented,false);assert.ok(m.key('ArrowDown').defaultPrevented);assert.ok(m.ui.isOpen);
});

test('the saved game is here, and starting over still asks twice',async t=>{
  let reloads=0;const m=await open(t,{savedGame:()=>savePanel({saves,current:()=>'{}',reload:()=>{reloads++;}})});
  const over=m.button('Start over');over.focus();m.key('Enter');assert.equal(saves.cleared,0);assert.equal(over.textContent,'Press again to erase this game');
  m.key('Enter');assert.equal(saves.cleared,1);assert.equal(reloads,1);
});
