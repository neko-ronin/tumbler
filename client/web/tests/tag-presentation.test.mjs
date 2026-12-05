// The game of tag, shown and heard (tag-presentation.js): the rules' feed is announced once per entry, the coming
// cat once, and the "it" marker rides over whoever is it, cat or player.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {createTagPresentation} from '../src3d/tag-presentation.js';

test('each announcement is voiced once; the marker follows who is it; a tuckered cat and the end are announced',()=>{
  const heard=[],scene=new T.Scene(),show=createTagPresentation({scene,sound:(kind,at,detail)=>heard.push(detail?.move?`${kind}:${detail.move}`:kind)});
  const player={x:0,y:0,z:0,height:1.2};
  const pip={id:'pip',name:'Pip',x:4,y:0,z:0,height:1},dot={id:'dot',name:'Dot',x:-6,y:2,z:0,height:1};
  const session={feed:[],cats:['pip'],it:'pip'};let seq=0;
  const say=(kind,data)=>session.feed.push({seq:++seq,kind,...data});
  const view=(over={})=>({session,ended:null,it:session.it,cats:session.cats.map(id=>({pip,dot})[id]),coming:[],left:300,tags:0,count:null,...over});
  const run=(v,seconds)=>{for(let t=0;t<seconds;t+=1/60)show.update(1/60,v,player);};

  run({session:null,ended:null,it:null,cats:[],coming:[{...pip,x:60}],left:null,tags:0,count:null},1);
  assert.deepEqual(heard,['coming'],'on its way, it is announced once');
  say('start',{by:'pip',it:'pip'});run(view(),1);
  assert.deepEqual(heard,['coming','start']);assert.ok(show.active&&show.marker.visible);
  assert.ok(Math.abs(show.marker.position.x-4)<.01,'over the cat while it is it');
  say('joining',{cat:'dot'});session.cats.push('dot');say('join',{cat:'dot'});run(view(),.5);
  assert.deepEqual(heard.slice(2),['joining','join']);
  say('tag',{tagger:'pip',tagged:'player',move:'head_bite',violent:true,dir:[-1,0]});session.it='player';say('it',{it:'player',by:'pip'});run(view(),1);
  assert.deepEqual(heard.slice(4),['tag:head_bite','you_it']);
  assert.ok(Math.abs(show.marker.position.x)<.01,'flown over to him');
  say('tag',{tagger:'player',tagged:'dot',move:'tumble',violent:true,dir:[-1,0]});session.it='dot';run(view(),1.2);
  assert.deepEqual(heard.slice(6),['tag:tumble','them_it']);
  say('quit',{cat:'pip',why:'tired'});session.cats=['dot'];run(view(),.5);
  assert.equal(heard.at(-1),'quit');
  say('end',{why:'everyone is tuckered out',tags:2});session.cats=[];
  run({session:null,ended:session,it:null,cats:[],coming:[],left:null,tags:2,count:null},.2);run(null,2);
  assert.equal(heard.filter(k=>k==='end').length,1);assert.equal(show.active,false);assert.equal(show.marker.visible,false);
  assert.equal(scene.children.length,1,'only the hidden marker: nothing bursts or lingers');
});
