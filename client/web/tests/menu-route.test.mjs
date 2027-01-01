// Every button of the map's page, without a mouse. Run: node --test client/web/tests/menu-route.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';
import {menu} from './helpers/menu.mjs';

test('the page behind the menu is out of reach while it is open, and he has the canvas back after',async t=>{
  const m=await menu(t);m.key('KeyM');assert.equal(m.world.inert,true);m.key('KeyM');assert.equal(m.world.inert,false);assert.equal(m.now,m.canvas);
  // A scene's own button had the focus: it has it again.
  const skip=document.createElement('button');document.body.append(skip);skip.focus();m.navigation.suspend(true);m.key('KeyM');assert.notEqual(m.now,skip);m.key('Escape');assert.equal(m.now,skip);
});

test('the chosen place has the focus; Enter goes there',async t=>{
  const m=await menu(t);m.key('KeyM');assert.equal(m.now.ariaLabel,'tree-village');
  m.key('ArrowDown');const place=m.now.ariaLabel;assert.notEqual(place,'tree-village');
  m.key('Enter');assert.ok(m.log.includes(`travel:${place}`));assert.ok(!m.ui.isOpen);
});

for(const [name,right,left,down,up,press] of [['keys','ArrowRight','ArrowLeft','ArrowDown','ArrowUp','Enter'],['a controller',15,14,13,12,0]])test(`the panel beside the map, by ${name}: every button, and back`,async t=>{
  let left_=0,learned=0;const m=await menu(t,{learnParakite:()=>{learned++;return true;},festivalExit:()=>({label:'Exit festival',about:'',go(){left_++;}})});
  const go=k=>typeof k==='number'?m.tap(k):m.key(k),open=()=>go(typeof press==='number'?9:'KeyM'),into=()=>{for(let i=0;i<9&&m.now.names.has('place');i++)go(right);};
  open();into();assert.equal(m.now.textContent,'Learn speedflying with Juno');
  go(up);assert.equal(m.now.textContent,'Exit festival');go(up);assert.equal(m.now.textContent,'Map');for(let i=0;i<4;i++)go(right);assert.equal(m.now.textContent,'Close');
  for(let i=0;i<5;i++)go(left);assert.ok(m.now.names.has('place'),'left of the panel is the map');
  into();go(press);assert.equal(learned,1);assert.ok(!m.ui.isOpen);assert.ok(!m.log.some(l=>l.startsWith('travel')));
  open();into();go(up);go(press);assert.equal(left_,1);
});

test('in a lesson the way out of it is in the menu, in place of the way in',async t=>{
  let out=0;const m=await menu(t,{learnParakite:()=>true,leaveLesson:()=>()=>{out++;}});m.tap(9);
  assert.equal(m.button('Learn speedflying with Juno'),undefined);for(let i=0;i<9&&m.now.names.has('place');i++)m.tap(15);
  assert.equal(m.now.textContent,'Leave tutorial');m.tap(0);assert.equal(out,1);assert.ok(!m.ui.isOpen);assert.ok(!m.navigation.suspended);
});
