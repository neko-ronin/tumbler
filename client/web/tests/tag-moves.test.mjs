// Tag moves acted out (tag-moves.js) against the rules' own moves (shared/npc/tag.js): each starts where the bodies
// stood, never jumps between frames, ends exactly where the rules put them, and the two bodies really meet.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {createFolkWorld,createFolk,setController,tag} from '../../../shared/npc/folk.js';
import {act} from '../src3d/tag-moves.js';
const read=p=>JSON.parse(readFileSync(new URL(`../../../${p}`,import.meta.url)));
const config=read('shared/npc/folk.json'),models=read('shared/geometry/cat-folk/models.json'),flight=read('shared/activities/flight.json');
const walk={...read('shared/characters/player.json').walk,climb:undefined},worldmap=read('shared/world/worldmap.json'),placement=read('shared/world/out/placement.json');
const height=(x,y)=>Math.abs(x)>2500||Math.abs(y)>2500?NaN:30+.02*x;
const info={player:{height_m:1.12,hip_m:.45},rowan:{height_m:1.58,hip_m:.59},pip:{height_m:1.05,hip_m:.28},kiri:{height_m:1.49,hip_m:.55}};

function staged(tagger,tagged,kind,gap=2){
  const w=createFolkWorld({config,worldmap,placement,flight,walk,height});createFolk(w,models,{seed:3});
  for(const c of w.cats)setController(w,c,'agent');
  const first=w.cats.find(c=>c.id===(tagger==='player'?tagged:tagger)),s=first.body.state;
  const put=(id,x,y,heading)=>{if(id==='player'){w.player={x,y,z:height(x,y),heading,speed:0};return;}
    const c=w.cats.find(k=>k.id===id);c.plan=[];c.activity='chase';c.step={kind:'chase',activity:'chase'};c.body.state={...c.body.state,x,y,z:height(x,y),heading:heading+.8};};
  put('player',s.x+20,s.y+3,0);put(tagger,s.x,s.y,0);put(tagged,s.x+gap*.8,s.y+gap*.6,Math.PI);
  tag.start(w,first);for(const id of [tagger,tagged])if(id!=='player'&&!w.tag.cats.includes(id))w.tag.cats.push(id);
  tag.startMove(w,tagger,tagged,kind);const m=w.tag.move;m.world=w;return m;
}
const CASES=[['rowan','player','tap'],['player','rowan','tap'],['rowan','kiri','pounce'],['player','rowan','bump'],['rowan','player','bump'],
  ['rowan','player','tumble'],['rowan','kiri','tumble'],['pip','player','head_bite'],['pip','rowan','head_bite']];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

for(const [tagger,tagged,kind] of CASES)test(`${kind}: ${tagger} tags ${tagged}, continuous from where they stood to where the rules leave them`,()=>{
  const m=staged(tagger,tagged,kind),dt=1/120;
  for(const id of [tagger,tagged]){
    let prev=null,t=0;
    for(;t<=m.seconds+1e-9;t+=dt){
      m.t=Math.min(t,m.seconds);const p=act(m,id,info,height);
      assert.ok([p.x,p.y,p.z,p.yaw].every(Number.isFinite),`${id} finite at ${t}`);
      if(prev){
        const step=Math.hypot(p.x-prev.x,p.y-prev.y,p.z-prev.z);
        assert.ok(step<.15,`${id} jumps ${step.toFixed(2)} m at ${t.toFixed(3)} s`);   // 18 m/s: a leap, never a teleport
        assert.ok(Math.abs(wrap(p.yaw-prev.yaw))<.2,`${id} snaps round at ${t.toFixed(3)} s`);
      }else{
        assert.ok(Math.hypot(p.x-m.from[id][0],p.y-m.from[id][1])<.02,`${id} starts where it stood`);
        assert.ok(Math.abs(wrap(p.yaw-m.yaw0[id]))<.02,`${id} starts facing as it was`);
      }
      prev=p;
    }
    m.t=m.seconds;const end=act(m,id,info,height);
    assert.ok(Math.hypot(end.x-m.land[id][0],end.y-m.land[id][1])<.02,`${id} ends on its landing spot`);
    assert.ok(Math.abs(end.z-height(...m.land[id]))<.03,`${id} ends on the ground`);
    assert.ok(Math.abs(wrap(end.yaw-m.yaw[id]))<.02,`${id} ends facing as the rules have it`);
    assert.ok(Math.abs(end.bank)+Math.abs(end.pitch)<.02&&Math.abs(wrap(end.twist))<.02,`${id} ends upright`);
  }
  // They meet: some moment brings the two within touching distance.
  let closest=Infinity;
  for(let t=0;t<=m.seconds;t+=dt){m.t=t;const a=act(m,tagger,info,height),b=act(m,tagged,info,height);closest=Math.min(closest,Math.hypot(a.x-b.x,a.y-b.y));}
  assert.ok(closest<(kind==='bump'?.5:.7),`they come within ${closest.toFixed(2)} m`);
});

test('he tags with a touch or a hip bump only: no leaps, rolls or bites from the player',()=>{
  const seen=new Set();
  const w=staged('player','rowan','tap').world;
  for(let i=0;i<60;i++){const k=tag.pickMove(w,'player','rowan');seen.add(k);w.tag.recent.push(k);}
  assert.deepEqual([...seen].sort(),['bump','tap']);
});

test('a bone layer blends: a part weight goes part of the way, and a forearm aims its paw',async()=>{
  const {readFileSync}=await import('node:fs'),T=await import('../vendor/three.module.min.js'),{parseGLB,buildAssetMeshes}=await import('../src3d/glb.js'),{createBoneLayer}=await import('../src3d/tag-moves.js');
  for(const path of ['cat-ronin/ronin.glb','cat-folk/cinematic/juno.glb']){
    const root=buildAssetMeshes(parseGLB(readFileSync(new URL('../../../shared/geometry/'+path,import.meta.url))));root.updateMatrixWorld(true);
    const layer=createBoneLayer(root),find=n=>{let b;root.traverse(x=>{if(!b&&x.isBone&&x.name===n)b=x;});return b;};
    for(const name of ['upper_arm.L','forearm.L','forearm.R']){
      const bone=find(name),rest=bone.quaternion.clone(),turn=w=>{layer.apply({[name]:{aim:[.2,.3,1],w}});const a=rest.angleTo(bone.quaternion);layer.restore();root.updateMatrixWorld(true);return a;};
      const full=turn(1);assert.ok(full>.3,`${path} ${name} ${full}`);assert.ok(Math.abs(turn(.5)-full/2)<.02,`${path} ${name}: half way`);
    }
  }
});
