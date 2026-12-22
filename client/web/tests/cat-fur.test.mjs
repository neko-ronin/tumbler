import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {scatterLocks,createCatFur} from '../src3d/cat-fur.js';
import {createFurFrame,keepCode,keepCoverage,markCat} from '../src3d/cat-fur-frame.js';

test('locks root on the skin, lie along it, and stay off bare places',()=>{
  const sphere=new T.SphereGeometry(.2,24,16),rest=new T.Matrix4().makeTranslation(0,1,0),bare=p=>p.z>.1;
  const g=scatterLocks(sphere,rest,{density:4000,bare,nose:new T.Vector3(0,1,.2),headY:2}),p=new T.Vector3(),n=new T.Vector3(),d=new T.Vector3();
  const area=4*Math.PI*.04;assert.ok(g.userData.locks>area*4000*.5&&g.userData.locks<area*4000);
  for(let i=0;i<g.attributes.position.count;i+=4){
    p.fromBufferAttribute(g.attributes.position,i);n.fromBufferAttribute(g.attributes.normal,i);d.fromBufferAttribute(g.attributes.aGroom,i);
    assert.ok(Math.abs(p.length()-.2)<.005);assert.ok(p.z<=.1001);assert.ok(Math.abs(d.dot(n))<.03);assert.ok(Math.abs(d.length()-1)<1e-4);
    assert.ok(Math.abs(g.attributes.uv.getY(i)-(1-Math.acos(p.y/p.length())/Math.PI))<.02,'a lock takes its colour from where it grows');
  }
});
test('locks at the outline: limbs fray in the frame instead of growing locks, and the Ronin wears his shorter, and the fur as shipped comes back clean',()=>{
  const cat=()=>{const root=new T.Group();for(const name of ['head','paw.L','cat_tail']){const bone=new T.Group();bone.name=name;const m=new T.Mesh(new T.SphereGeometry(.1,12,8),new T.MeshStandardMaterial({name:'fur'}));bone.add(m);root.add(bone);}return root;};
  const ronin=cat(),folk=cat(),fur=createCatFur([ronin,folk],{ronin});fur.set('fins');
  for(const root of [ronin,folk])for(const bone of root.children){const mesh=bone.children[0],limb=bone.name!=='head';
    assert.equal('TUMBLER_FRAYED' in mesh.material.defines,limb,bone.name);
    assert.equal(mesh.children.some(c=>c.name==='cat_fur'),!limb,`${bone.name} grows locks`);
    if(!limb){const key=mesh.children[0].material.customProgramCacheKey();assert.match(key,root===ronin?/:0\.6:/:/:1:/);}}
  fur.set('');assert.ok(ronin.children.every(b=>!('TUMBLER_FRAYED' in (b.children[0].material.defines??{}))&&!b.children[0].children.length));
});
test('grass keeps its soft coverage while fur is drawn, writes no fur code, and is drawn before the cats',()=>{
  const grass=new T.MeshToonMaterial({alphaToCoverage:true}),scene=new T.Scene(),cat=new T.Mesh(new T.BufferGeometry(),new T.MeshToonMaterial());scene.fog=new T.Fog(0,1,1000);
  keepCoverage(grass);markCat(cat);
  assert.ok('TUMBLER_SOFT' in grass.defines);
  assert.match(T.ShaderChunk.opaque_fragment,/ALPHA_TO_COVERAGE \) && ! defined\( TUMBLER_SOFT \)/,'the all-or-nothing cut skips it');
  const opaque=new T.WebGLRenderTarget(1,1),frame=createFurFrame({extensions:{has:()=>true},getDrawingBufferSize:v=>v.set(2,2)},scene,new T.PerspectiveCamera(),opaque);
  const masks=[],renderer={getContext:()=>({colorMask:(...m)=>masks.push(m)})},blade=new T.Mesh(new T.BufferGeometry(),grass);keepCode(blade);
  const draw=()=>{masks.length=0;blade.onBeforeRender(renderer);blade.onAfterRender(renderer);return masks;};
  frame.begin();
  assert.deepEqual(draw(),[[true,true,true,false],[true,true,true,true]],'alpha masked off for the grass alone');
  assert.equal(grass.blending,T.NormalBlending,'never by blending: that costs a quarter of a grassy frame');
  frame.end();assert.deepEqual(draw(),[],'other passes write alpha as they always did');
  assert.ok(cat.renderOrder>0,'a cat behind grass writes its code only where it is seen');
  frame.dispose();
});
