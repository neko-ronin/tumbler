// A face put on the real cats. Run: node --test client/web/tests/face.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import * as T from '../vendor/three.module.min.js';
import {parseGLB,buildAssetMeshes} from '../src3d/glb.js';
import {meowSpan,createActor,MEOW_CLIP_S} from '../src3d/acting.js';
import {perform} from '../../../shared/npc/visemes.js';
import {MEOW_S} from '../../../shared/story/courier.js';
import {createFace,cutMouth} from '../src3d/face.js';
const shared=f=>new URL(`../../../shared/${f}`,import.meta.url),models=JSON.parse(fs.readFileSync(shared('geometry/cat-folk/models.json'))).models;
const load=f=>{const b=fs.readFileSync(shared(`geometry/${f}`)),root=buildAssetMeshes(parseGLB(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)));root.updateMatrixWorld(true);return root;};
const world=(face,mesh)=>{const at=mesh.geometry.attributes.position,out=[],v=new T.Vector3();mesh.updateWorldMatrix(true,false);for(let i=0;i<at.count;i++)out.push(v.fromBufferAttribute(at,i).applyMatrix4(mesh.matrixWorld).toArray());return out;};
const assets=[...['ume','tobu','pip'].map(id=>models.find(m=>m.id===id).cinematic.asset),'cat-folk/cinematic/hollis.meshopt.glb','cat-ronin/ronin.glb'];

for(const asset of assets)test(`${asset}: the mouth opens, shuts exactly as it was, and nothing outside the face moves`,()=>{
  const face=createFace(load(asset));assert.ok(face,'has a face');assert.ok(face.cuts>20,`${face.cuts} cuts`);assert.equal(face.pocket.visible,false);
  const skin=face.skin.geometry,still=skin.attributes.position.array.slice(),rest=world(face,face.skin);
  assert.ok(face.set({open:1}));assert.equal(face.pocket.visible,true);assert.equal(face.set({open:1}),false,'nothing changed, nothing done');
  const open=world(face,face.skin);let drop=0,far=0;
  rest.forEach((p,i)=>{const dy=open[i][1]-p[1];drop=Math.min(drop,dy);if(p[2]<rest[0][2]-9||Math.abs(p[0])>face.R)far=Math.max(far,Math.hypot(...open[i].map((v,k)=>v-p[k])));});
  assert.ok(drop<-.2*face.R&&drop>-.5*face.R,`the chin drops ${(drop/face.R).toFixed(2)} R`);assert.ok(far<1e-6);assert.ok(open.flat().every(Number.isFinite));
  const {start,count}=skin.attributes.position.updateRanges[0];assert.equal(start,0);assert.ok(count/3<skin.attributes.position.count*.75,'only the face is sent');
  for(const shape of [{round:1,open:.4},{wide:1},{smileL:1,smileR:1,knit:1,brow:1,pupil:1,tongue:1,frown:1}]){face.set(shape);assert.ok(world(face,face.skin).flat().every(Number.isFinite));}
  assert.ok(face.set({}));assert.deepEqual(skin.attributes.position.array,still);assert.equal(face.pocket.visible,false);
  // At rest the two sides of the cut lie on each other: no gap, and the pocket is behind the skin.
  const lids=[];face.root.traverse(n=>{if(n.isBone&&/^lid/.test(n.name))lids.push([n,n.quaternion.clone()]);});assert.ok(lids.length>=2);
  face.turn({lid:.2,lower:.1,ears:{L:[.2,.1],R:[.2,.1]}});assert.ok(lids.every(([b,q])=>b.quaternion.angleTo(q)>.05));face.restore();assert.ok(lids.every(([b,q])=>b.quaternion.angleTo(q)<1e-3));
});

test('a cut parts the skin without a hole: every new edge has a twin on the other side',()=>{
  const g=new T.PlaneGeometry(1,1,12,12),{geometry,lower,cuts}=cutMouth(g,i=>[g.attributes.position.getX(i),g.attributes.position.getY(i),1],()=>.013);
  assert.ok(cuts>0&&cuts%2===0);const p=geometry.attributes.position,on=[[],[]];
  for(let i=g.attributes.position.count;i<p.count;i++)on[+lower[i]].push(`${p.getX(i).toFixed(5)},${p.getY(i).toFixed(5)}`);
  assert.deepEqual(on[0].sort(),on[1].sort());
  let area=0;const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),ix=geometry.index;for(let t=0;t<ix.count;t+=3){[a,b,c].forEach((v,k)=>v.fromBufferAttribute(p,ix.getX(t+k)));const n=b.sub(a).cross(c.sub(a));assert.ok(n.z>=-1e-9,'no triangle turned over');area+=n.length()/2;}
  assert.ok(Math.abs(area-1)<1e-5);
});

test('a mouth is open for as long as its meow sounds, and the words wait for it',()=>{
  const wav=fs.readFileSync(new URL('../assets/audio/character/charge.wav',import.meta.url)),rate=wav.readUInt32LE(28),data=wav.indexOf('data');
  assert.ok(Math.abs(wav.readUInt32LE(data+4)/rate-MEOW_CLIP_S)<.01,'the shipped recording');
  assert.ok(meowSpan().seconds<=MEOW_S);assert.deepEqual(meowSpan({offset:0,length:.2,rate:2,delay:.3}),{delay:.3,seconds:.1});
});

test('an actor speaks, comes to rest and then asks for nothing; a listener stays quiet',()=>{
  const line=perform('Three parcels. Will you take them?'),a=createActor(),b=createActor();a.speak(line,0);b.hear(line,0);
  let open=0,heard=0,arm=0,last=1;for(let t=0;t<line.seconds+4;t+=1/60){const p=a.update(t,1/60),q=b.update(t,1/60);open=Math.max(open,p?.face.open??0);heard=Math.max(heard,q?.face.open??0);arm=Math.max(arm,...Object.values(p?.bones??{}).map(v=>v.w??0));last=p||q;}
  assert.ok(open>.5&&arm>.3);assert.equal(heard,0);assert.equal(last,null);assert.ok(a.idle&&b.idle);
  a.speak(line,10);for(let t=10;t<11;t+=1/60)a.update(t,1/60);a.hush();for(let t=11;t<13;t+=1/60)last=a.update(t,1/60);assert.equal(last,null,'cut short, it settles');
});

test('the inside of a mouth is closed all round but at the lips',()=>{
  const b=fs.readFileSync(new URL('../../../shared/geometry/cat-folk/cinematic/juno.glb',import.meta.url)),root=buildAssetMeshes(parseGLB(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)));root.updateMatrixWorld(true);
  const index=createFace(root).pocket.geometry.index.array,uses=new Map();
  for(let t=0;t<index.length;t+=3)for(let k=0;k<3;k++){const a=index[t+k],c=index[t+(k+1)%3],key=[Math.min(a,c),Math.max(a,c)].join();uses.set(key,(uses.get(key)??0)+1);}
  // The two sheets come first, 7 rows of 21 each; a sheet's first row is its lip. The corner of the lips is an edge between the two.
  const lip=i=>i<21||i>=147&&i<168,open=[...uses].filter(([k,n])=>n===1&&k.split(',').every(i=>+i<294)).map(([k])=>k.split(',').map(Number));
  assert.ok(open.length>=40);assert.ok(open.every(e=>e.every(lip)),'a gap at the sides or back');
});
