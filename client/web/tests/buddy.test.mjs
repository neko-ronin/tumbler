import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBuddy,tell,stepBuddy,observe} from '../../../shared/npc/buddy.js';
import {perform} from '../../../shared/npc/visemes.js';
import {saveMinds,loadMinds} from '../../../shared/npc/memory.js';
import {moodOf} from '../../../shared/npc/mind.js';

const read=p=>JSON.parse(readFileSync(new URL('../../../'+p,import.meta.url)));
const config=read('shared/npc/buddy.json'),walk=read('shared/characters/player.json').walk,bible=read(config.bible),story=read(config.story);
const lines=intent=>bible.lines.filter(l=>l.intent===intent);
const flat=()=>0,world={height:flat,floorHeight:flat,waterAt:()=>null,hitTest:Object.assign(()=>null,{})};
const seeded=()=>{let n=1;return ()=>(n=n*16807%2147483647)/2147483647;};
const still={mode:'ground',x:0,y:0,z:0,heading:0,speed:0,grounded:true};
function run(b,seconds,player,w=world,each=()=>{}){for(let t=0;t<seconds;t+=1/60){stepBuddy(b,1/60,typeof player==='function'?player(t):player,w);each(b,t);}return b;}
const gap=(b,p)=>Math.hypot(b.state.x-p.x,b.state.y-p.y);

test('he turns up out of view, comes to Ronin, says hello and settles beside him',()=>{
  const b=createBuddy({config,bible,walk,random:seeded()}),w={...world,seen:x=>x>-1};let said=null,first=null;
  run(b,14,still,w,b=>{first??=b.state&&{...b.state};said??=b.said?.text;});
  assert.ok(first.x<-1,'he appears where nobody looks');assert.ok(lines('greet').some(l=>l.text===said));
  assert.ok(gap(b,still)>.8&&gap(b,still)<2.6,`beside him, not on him: ${gap(b,still)}`);assert.ok(b.state.speed<.1);
});

test('he keeps up at every pace, on foot, and rolls now and then on a long run',()=>{
  for(const [speed,rolls] of [[1.6,false],[3.5,false],[9,true]]){
    const b=createBuddy({config,bible,walk,random:seeded()});run(b,8,still);let worst=0,rolled=0,n=0;const at=t=>({...still,x:speed*t,speed});
    run(b,60,at,world,(b,t)=>{if(t>6){worst=Math.max(worst,gap(b,at(t)));rolled+=b.rolling;n++;}});
    assert.ok(worst<6,`${speed} m/s: ${worst.toFixed(1)} m behind`);assert.ok(rolls?rolled>0&&rolled<n*.35:!rolled,`${speed} m/s: rolled ${rolled} of ${n}`);
  }
});

test('left far behind he rejoins unseen, and never by a jump that is on screen',()=>{
  const b=createBuddy({config,bible,walk,random:seeded()});run(b,8,still);const there={...still,x:400};let last={...b.state},jumped=null;
  run(b,1,there,{...world,seen:()=>true},b=>{if(Math.hypot(b.state.x-last.x,b.state.y-last.y)>2)jumped=true;last={...b.state};});
  assert.equal(jumped,null,'watched, he does not blink across');
  run(b,8,there);assert.ok(gap(b,there)<4);
});

test('Ronin flying off leaves him waiting, looking up, and he is there again after',()=>{
  const b=createBuddy({config,bible,walk,random:seeded()});run(b,10,still);const x=b.state.x;
  run(b,10,t=>({...still,mode:'away',flying:true,x:t*12,z:t*4}));assert.ok(Math.abs(b.state.x-x)<1);assert.ok(b.look.z>20);
  const down={...still,x:120};let back=null;run(b,14,down,world,b=>{if(lines('second_visit').some(l=>l.text===b.said?.text))back=b.said.text;});
  assert.ok(gap(b,down)<4);assert.ok(back,'he says something about it');
});

test('left standing he fidgets, sits, then naps, and wakes when Ronin goes',()=>{
  const b=createBuddy({config,bible,walk,random:seeded()}),seen=new Set();run(b,120,still,world,b=>seen.add(b.act.clip));
  assert.ok(seen.has('sit_lookaround')&&seen.has('nap')&&seen.size>5,[...seen].join());assert.equal(b.act.clip,'nap');
  run(b,2,t=>({...still,x:t*3,speed:3}));assert.equal(b.act.clip,'travel');
});

test('water he swims in',()=>{
  const w={...world,height:x=>x>5?null:0,floorHeight:x=>x>5?-3:0,waterAt:x=>x>5?{surface_z:0,depth:3,flow:[0,0]}:null};
  const b=createBuddy({config,bible,walk,random:seeded()});run(b,8,still,w);let swam=false;run(b,12,t=>({...still,x:Math.min(16,t*2),speed:t<8?2:0}),w,b=>swam||=b.act.clip==='swim_paddle');
  assert.ok(swam);assert.equal(b.state.mode,'swim');
});

test('every clip he asks for is in the model, and every line can be spoken',()=>{
  const glb=readFileSync(new URL('../../../shared/geometry/hedgehog/hedgehog.glb',import.meta.url)),json=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)));
  const clips=new Set(json.animations.map(a=>a.name)),source=readFileSync(new URL('../../../shared/npc/buddy.js',import.meta.url),'utf8');
  for(const [,name] of source.matchAll(/(?:show|perform)\((?:b,)?'(\w+)'/g))if(name!=='travel')assert.ok(clips.has(name),name);
  for(const clip of Object.keys(config.mind.fidgets))assert.ok(clips.has(clip),clip);
  for(const l of [...bible.lines,...story.beats.flatMap(b=>b.lines)])assert.ok(perform(l.text,l).seconds>.4,l.text);
});

test('his story plays a beat at a time, in order, once, and only where it belongs',()=>{
  const home={...config,home:{...config.home,xy_m:[0,0]}},b=createBuddy({config:home,bible,story,walk,random:seeded()}),heard=[];
  const at=(seconds,facts,where=still)=>run(b,seconds,where,{...world,facts},b=>{for(const e of b.events)if(e.event==='buddy_said'&&e.moment.startsWith('story_'))heard.push(e.moment.slice(6));});
  const away={...still,x:300},order=()=>heard.filter((id,i)=>heard[i-1]!==id);
  at(420,[],away);assert.ok(!heard.includes('our_door')&&heard.includes('no_sirens'),heard.join());
  run(b,60,away,{...world,facts:['night'],busy:true},b=>assert.ok(!b.events.some(e=>e.moment==='story_dark_on_purpose'),'not over someone else'));
  at(900,['night'],still);at(900,['news_told','festival_over'],away);assert.ok(!heard.includes('asked'),'no asking to a festival that is over');at(400,['news_told'],away);
  assert.deepEqual([...order()].sort(),story.beats.map(x=>x.id).sort());assert.equal(order().length,story.beats.length,'each once');
  assert.ok(order().indexOf('keeping_watch')>Math.max(order().indexOf('our_door'),order().indexOf('dark_on_purpose')));
  for(const {id,needs} of story.beats)for(const a of needs.after??[])assert.ok(story.beats.some(x=>x.id===a&&a!==id),a);
});

test('a scare passes: his mood comes back up, his needs stay in range, and what he lacks shows',()=>{
  const b=createBuddy({config,bible,walk,random:seeded()});run(b,20,still);const before=moodOf(b).valence;
  run(b,.5,{...still,jumpPhase:'tumble'});assert.ok(moodOf(b).valence<before);run(b,150,still);assert.ok(moodOf(b).valence>=before-.05,'sunny again');
  run(b,300,t=>({...still,x:9*t,speed:9}));for(const v of Object.values(b.needs))assert.ok(v>=0&&v<=1);
  const picks=low=>{const c=createBuddy({config,bible,walk,random:seeded()});let n=0;for(let i=0;i<12;i++){Object.assign(c.needs,{energy:1,fun:1,thrill:1,purpose:1,[low]:0});c.still=0;run(c,14,still,world,c=>{Object.assign(c.needs,{[low]:0});n+=c.act.clip==='read_journal';});}return n;};
  assert.ok(picks('purpose')>picks('energy')*2,'short of purpose he writes in his journal');
  const seen=observe(b);assert.match(seen.situation,/You are Kuri\./);assert.doesNotThrow(()=>JSON.stringify(seen));
});

test('he remembers across a save, beats told included, and a damaged save does not stop him',()=>{
  const a=createBuddy({config,bible,story,walk,random:seeded()});run(a,400,still);assert.ok(a.mind.memory.first.story_no_sirens!==undefined);
  const saved=JSON.parse(JSON.stringify(saveMinds({time:a.time,cats:[],buddy:a}))),b=createBuddy({config,bible,story,walk,random:seeded()});
  loadMinds({time:0,cats:[],buddy:b},saved);assert.deepEqual(b.mind.memory.said,a.mind.memory.said);
  run(b,400,still,world,b=>assert.ok(!b.events.some(e=>e.moment==='story_no_sirens'),'not told twice'));
  const c=createBuddy({config,bible,story,walk,random:seeded()});loadMinds({time:0,cats:[],buddy:c},{time:1,cats:{kuri:{known:4,memory:'x'}}});run(c,30,still);assert.ok(c.met);
});

test('given a post he holds it: put there at a cut, facing his way, whatever Ronin does; and follows again after',()=>{
  const b=createBuddy({config,bible,walk,random:seeded()}),post={x:30,y:4,heading:1,cut:true};
  run(b,20,t=>({...still,x:t*2,speed:2}),{...world,post});assert.ok(gap(b,post)<.5);assert.ok(Math.abs(b.state.heading-1)<.1);assert.equal(b.said,null,'he does not chat from it');
  run(b,8,still,{...world,post:{x:24,y:4,heading:2,clip:'sit'}});assert.ok(Math.hypot(b.state.x-24,b.state.y-4)<.5,'he walks to the next');assert.equal(b.act.clip,'sit');
  tell(b,{text:'Oh. It is only warm.'});assert.match(b.said.text,/only warm/);
  run(b,15,still);assert.ok(gap(b,still)<4,'and follows again');
});
