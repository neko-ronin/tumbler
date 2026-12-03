import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from '../vendor/three.module.min.js';
import {parseGLB,makeMaterialFor,mergePrimitives} from '../src3d/glb.js';
import {buildRedwoodSprays,rasterSprayAtlas} from '../../../shared/geometry/tree-design/redwood-sprays.js';
import {CROWN_SPREAD,VILLAGE_CROWN_SPREAD,VILLAGE_DROOP,browserTreeStages,fittedTreeGeometry,buildAdoptedRedwoods,retainedVillagePrimitive,releaseCrownSources} from '../src3d/redwood-rendering.js';
import {TREE_BUDGETS,preferredTreeLod,allocateTreeLods,treeTransitionDraws,treeBudgetsForQuality} from '../src3d/tree-budget.js';
import {setTreeLighting} from '../src3d/tree-surface.js';
import {style} from '../src3d/style.js';
import {buildPlacements} from '../src3d/placements.js';
const root=new URL('../../../',import.meta.url),plan=JSON.parse(readFileSync(new URL('shared/geometry/tree-design/adopted-redwoods.json',root)));
const read=path=>parseGLB(readFileSync(new URL('shared/geometry/'+path,root)));
const crowns=Object.fromEntries(plan.stages.map(s=>[s.asset,read(s.asset)]));
const bounds=primitives=>{const box=new T.Box3();for(const p of primitives)box.union(p.geometry.boundingBox.clone().applyMatrix4(p.local));return box;};

test('adoption binds the approved studio revision and recorded neutral silhouette sources',()=>{
  assert.equal(plan.source.studioRevision,2349);
  assert.deepEqual(plan.stages.map(s=>s.representation),['mesh','mesh','lattice','multiview']);
  assert.deepEqual(browserTreeStages(plan.stages,'giant').map(s=>s.representation),['mesh','mesh','slices','slices']);
  for(const [path,hash]of Object.entries(plan.silhouette.sourceSHA256)){
    assert.equal(createHash('sha256').update(readFileSync(new URL('shared/geometry/'+path,root))).digest('hex'),hash,path);
  }
  assert.equal(plan.targets['redwood/mountain_pine.glb'],'pine');assert.equal(plan.targets['redwood/silver_fir.glb'],'fir');
});
test('leaf cards retain normalized packed UVs and portable glTF alpha masks',()=>{
  for(const crown of Object.values(crowns)){
    assert.equal(crown.images.length,1);
    for(const p of crown.primitives){
      assert.ok(p.geometry.index.count>0,'no empty glTF accessors or primitives');
      const uv=p.geometry.attributes.uv;assert.ok(uv.normalized);assert.ok(uv.array instanceof Uint16Array);
      for(let i=0;i<uv.count;i++)assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1&&uv.getY(i)>=0&&uv.getY(i)<=1,'packed UVs must decode into the atlas, not clamp to its transparent border');
      if(p.materialName.includes('spray')){
        assert.equal(p.alphaMode,'MASK');assert.equal(p.imageIndex,0);const m=makeMaterialFor(p);
        assert.equal(m.alphaTest,.3);assert.equal(m.transparent,false);assert.equal(m.depthWrite,true);assert.equal(m.alphaToCoverage,true);m.dispose();
      }
    }
  }
  assert.equal(plan.stages[1].asset,plan.stages[2].asset);assert.equal(plan.stages[1].asset,plan.stages[3].asset,'far captures reuse the same bough source');
});
test('every adopted wood and leaf vertex uses the original species palette without studio color overrides',()=>{
  for(const [path,type]of Object.entries(plan.targets)){
    const source=read(path),palette=source.primitives.filter(p=>/^(redwood|conifer)_bark$/.test(p.materialName)||/foliage/.test(p.materialName)).map(p=>p.baseColorFactor);
    for(const stage of plan.stages.slice(0,2)){
      const g=fittedTreeGeometry(source,crowns[stage.asset],stage,type==='village',plan.silhouette.taper,plan.silhouette.retainedBoleIndexCount),c=g.attributes.color;
      for(const id of new Set(g.index.array))assert.ok(palette.some(p=>[0,1,2].every(a=>Math.abs(c.getComponent(id,a)-p[a])<1e-7)),path+' source palette must remain exact');
      g.dispose();
    }
  }
});
test('the near hybrid and middle cards share one scaffold and physically porous needle contours',()=>{
  const a=buildRedwoodSprays(plan.geometryRecipe,0),b=buildRedwoodSprays(plan.geometryRecipe,1);
  assert.equal(a.structure.primaryBranches,b.structure.primaryBranches);assert.equal(a.structure.sprays,b.structure.sprays);
  assert.ok(a.leafKind.includes(1)&&a.leafKind.includes(2),'near leaves mix explicit blades and curved sprays');
  assert.ok(!b.leafKind.includes(1)&&b.leafKind.includes(2),'middle carriers keep the complete needle silhouette in alpha');
  assert.ok(b.structure.triangles<a.structure.triangles/6);
  const atlas=rasterSprayAtlas();let transparent=0,opaque=0;
  for(let i=3;i<atlas.pixels.length;i+=4){transparent+=atlas.pixels[i]===0;opaque+=atlas.pixels[i]>200;}
  assert.ok(transparent>atlas.width*atlas.height*.4&&opaque>atlas.width*atlas.height*.1,'actual needle gaps remain open instead of filling a bough hull');
});
test('all adopted species keep their original crown footprint, bare bole and height at every spatial LOD',()=>{
  for(const [path,type]of Object.entries(plan.targets)){
    const source=read(path),crown=bounds(source.primitives.filter(p=>/foliage/.test(p.materialName))),whole=bounds(source.primitives);
    const original=source.primitives.map(p=>p.geometry.attributes.position.array.slice());
    for(const lod of [0,1]){
      const stage=plan.stages[lod],g=fittedTreeGeometry(source,crowns[stage.asset],stage,type==='village',plan.silhouette.taper,plan.silhouette.retainedBoleIndexCount);
      const p=g.attributes.position,k=g.attributes.leafKind,seen=new T.Box3();
      for(let i=0;i<p.count;i++)if(k.getX(i)>.5)seen.expandByPoint(new T.Vector3(p.getX(i),p.getY(i),p.getZ(i)));
      // Leaves can be slightly inside a retained solid branch extremum; no
      // silhouette dimension or dwelling clearance is allowed to expand.
      for(let a=0;a<3;a++){
        // Drawn crowns spread sideways; the village giants spread further.
        const k=a===1?1:type==='village'?VILLAGE_CROWN_SPREAD:CROWN_SPREAD;
        // Village limbs droop below the source crown base, only beyond the dwelling radius.
        const droop=a===1&&type==='village'?VILLAGE_DROOP.dropM:0;
        // Village taper relief keeps limbs within the crown's widest reach (checked radially below).
        if(type!=='village'||a===1){
          assert.ok(seen.min.getComponent(a)>=crown.min.getComponent(a)*k-droop-1e-4,path+' crown minimum');
          assert.ok(seen.max.getComponent(a)<=crown.max.getComponent(a)*k+1e-4,path+' crown maximum');
        }
        assert.ok(seen.getSize(new T.Vector3()).getComponent(a)>crown.getSize(new T.Vector3()).getComponent(a)*.78,path+' crown size');
      }
      if(type==='village'){
        const reach=VILLAGE_CROWN_SPREAD*Math.hypot(Math.max(-crown.min.x,crown.max.x),Math.max(-crown.min.z,crown.max.z));
        for(let i=0;i<p.count;i++)if(k.getX(i)>.5){const r=Math.hypot(p.getX(i),p.getZ(i));
          assert.ok(r<=reach+1e-3,path+' foliage stays within the crown reach');
          if(r<VILLAGE_DROOP.clearM)assert.ok(p.getY(i)>=crown.min.y-1e-4,path+' foliage stays above the dwellings inside the clearance radius');}
      }
      assert.ok(g.index,'retain indexed needle topology instead of expanding every triangle');
      assert.ok(g.boundingBox.max.y<=whole.max.y+.001,path+' tree height');g.dispose();
    }
    source.primitives.forEach((p,i)=>assert.deepEqual(p.geometry.attributes.position.array,original[i],path+' original geometry stays byte-identical'));
    if(type==='village'){
      const retained=source.primitives.filter(retainedVillagePrimitive);
      assert.ok(retained.some(p=>/bark/.test(p.materialName)),'occupied bole remains');
      assert.ok(retained.some(p=>!/bark/.test(p.materialName)),'dwellings, stairs and collars remain');
      assert.ok(retained.every(p=>!/foliage|branch_bark/.test(p.materialName)));
    }
  }
});
test('dense flights preserve every visible tree while bounding actual geometry, including both sides of transitions',()=>{
  const trees=Array.from({length:900},(_,id)=>({id,priority:1000-id,pixels:2000-id*1.8,clearance:id*.3,
    previous:-1,costs:[771000,106000,6500,2]}));
  for(const [now,factor]of [[0,1],[50,.6],[140,.3],[500,1.4],[700,.8],[1000,0]]){
    for(const tree of trees)tree.pixels=(2000-tree.id*1.8)*factor;
    const allocation=allocateTreeLods(trees),result=treeTransitionDraws(allocation,TREE_BUDGETS,now);
    assert.equal(allocation.result.length,trees.length,'no distance/population deletion');
    const actual=[0,0,0,0],coverage=new Map();
    for(const draw of result.draws){actual[draw.lod]+=draw.tree.costs[draw.lod];coverage.set(draw.tree.id,(coverage.get(draw.tree.id)??0)+draw.hi-draw.lo);}
    assert.deepEqual(result.used,actual,'reported costs count every submitted triangle, even fading geometry');
    for(let lod=0;lod<3;lod++)assert.ok(actual[lod]<=TREE_BUDGETS[lod],`LOD ${lod} cannot overspend`);
    for(const weight of coverage.values())assert.ok(Math.abs(weight-1)<1e-10,'complementary coverage one');
    assert.equal(coverage.size,trees.length);
  }
  assert.equal(preferredTreeLod(155,1),1,'hysteresis keeps a middle mesh at the edge');
});

test('village adoption shares redwood bark while retaining every occupied part, pane and placement',()=>{
  const placement=JSON.parse(readFileSync(new URL('shared/world/out/placement.json',root))),instances=placement.instances.filter(i=>plan.targets[i.asset]==='village');
  const assets=Object.fromEntries([...new Set(instances.map(i=>i.asset))].map(path=>[path,read(path)]));
  const before=buildPlacements({instances},assets),after=buildPlacements({instances},assets,{crownAssets:new Set(Object.keys(plan.targets))});
  assert.equal(after.stats.instances,before.stats.instances);assert.equal(after.stats.parts,before.stats.parts);
  for(const mesh of after.group.children){
    const bark=mesh.name.endsWith(':bark'),original=before.group.children.find(m=>m.name===mesh.name.replace(/:bark$/,':opaque'));
    assert.ok(original);assert.equal(mesh.count,original.count);
    assert.deepEqual(mesh.instanceMatrix.array,original.instanceMatrix.array,'occupied transforms remain byte-identical');
    const [path,partKind]=mesh.name.split('#'),[part,kind]=partKind.split(':');
    const primitives=assets[path].primitives.filter(p=>p.part===part&&(bark?p.materialName==='redwood_bark':!/foliage|branch_bark/.test(p.materialName)&&p.materialName!=='redwood_bark'));
    const expected=mergePrimitives(primitives,bark?'opaque':kind);
    for(const name of ['position','normal','color'])assert.deepEqual(mesh.geometry.attributes[name].array,expected.geometry.attributes[name].array,'all source surfaces retain their exact geometry and palette');
    assert.equal(mesh.receiveShadow,true);assert.equal(mesh.castShadow,kind!=='glass');
    if(bark)assert.equal(mesh.material.userData.treeRedBark,true,'the occupied bole uses the same redwood light response');
    else assert.equal(mesh.material.type,original.material.type,'dwelling and glass material paths remain intact');
    expected.geometry.dispose();expected.material.dispose();
  }
  assert.ok(after.stats.sourceTriangles<before.stats.sourceTriangles,'generic placements do not draw a second crown');
});

test('adaptive tree quality reduces submitted geometry while retaining a full-detail priority tree and complete coverage',()=>{
  const trees=Array.from({length:180},(_,id)=>({id,priority:10000-id,pixels:1000-id*2,clearance:id,previous:-1,costs:[770848,105636,6472,2]}));
  let previous=Infinity;
  for(const quality of [1,.9,.8,.7,.65]){
    const budgets=treeBudgetsForQuality(quality),allocation=allocateTreeLods(trees,budgets);
    assert.equal(allocation.result[0].lod,0,'the priority tree keeps its approved full-detail mesh');
    const count=allocation.used.reduce((a,b)=>a+b);assert.ok(count<=previous);previous=count;
    assert.ok(allocation.used.every((cost,lod)=>lod===3||cost<=budgets[lod]));
    assert.equal(allocation.result.length,trees.length,'adaptive quality never removes an individual');
  }
});

const renderer={capabilities:{maxTextureSize:8192},autoClear:true,getRenderTarget:()=>null,getClearColor:c=>c.set(0),getClearAlpha:()=>1,
  getViewport:v=>v.set(0,0,1200,800),getScissor:v=>v.set(0,0,1200,800),getScissorTest:()=>false,getSize:v=>v.set(1200,800),
  setRenderTarget(){},setClearColor(){},setScissor(){},setViewport(){},setScissorTest(){},clear(){},render(){},initRenderTarget(){}};

test('walking defers ridge rays behind the camera and checks them after a turn',()=>{
 const asset='redwood/giant_redwood.glb',assets={[asset]:read(asset),...crowns};
 const instances=[-400,400].map((x,id)=>({id,asset,position_m:[x,0,0],yaw_deg:0,scale:[1,1,1]}));
 const checked=[];
 const forest=buildAdoptedRedwoods({instances},assets,renderer,plan,{climbOnly:true,
  ridge:{walking:()=>true,aggressive:()=>true,hiddenWalking(_,centre){checked.push(Math.sign(centre.x));return false;}}});
 const camera=new T.PerspectiveCamera(62,1.5,.1,10000);
 camera.position.set(0,45,0);
 const view=x=>{camera.lookAt(x,45,0);forest.update(camera);};
 try{
  view(400);
  assert.deepEqual(checked,[1]);
  assert.equal(forest.stats.lodCounts.reduce((sum,count)=>sum+count,0),1);
  view(-400);
  assert.deepEqual(checked,[1,-1]);
  assert.equal(forest.stats.lodCounts.reduce((sum,count)=>sum+count,0),1);
 }finally{forest.dispose();}
});

test('stationary camera advances an active fade without reselecting trees',()=>{
 const asset='redwood/giant_redwood.glb',assets={[asset]:read(asset),...crowns};
 const instances=[{id:'tree',asset,position_m:[0,0,0],yaw_deg:0,scale:[1,1,1]}];
 const forest=buildAdoptedRedwoods({instances},assets,renderer,plan,{climbOnly:true});
 const camera=new T.PerspectiveCamera(62,1.5,.1,10000);
 const descriptor=Object.getOwnPropertyDescriptor(performance,'now');let time=1000;
 Object.defineProperty(performance,'now',{configurable:true,value:()=>time});
 const view=z=>{camera.position.set(0,60,z);camera.lookAt(0,60,0);forest.update(camera);};
 try{
  view(120);
  time+=100;
  view(750);
  assert.equal(forest.stats.transitioning,1);
  const selection=forest.stats.selectionTime;
  const outgoing=forest.group.children.find(mesh=>mesh.name.startsWith('studio_lod0_')&&mesh.count===1);
  assert.equal(outgoing.geometry.attributes.forestInterval.getX(0),0);
  time+=190;
  forest.update(camera);
  assert.equal(forest.stats.selectionTime,selection);
  assert.equal(outgoing.geometry.attributes.forestInterval.getX(0),.5);
  time+=190;
  forest.update(camera);
  assert.equal(forest.stats.transitioning,0);
  assert.equal(outgoing.count,0);
 }finally{if(descriptor)Object.defineProperty(performance,'now',descriptor);else delete performance.now;forest.dispose();}
});

test('frozen distance pools keep tall crowns spatial and refresh the card split with camera distance',()=>{
 const asset='redwood/giant_redwood.glb',assets={[asset]:read(asset),...crowns};
 const instances=[1,.35].map((scale,id)=>({id,asset,position_m:[20+id*8,20,0],yaw_deg:0,scale:[scale,scale,scale]}));
 const forest=buildAdoptedRedwoods({instances},assets,renderer,plan,{climbOnly:true});
 const camera=new T.PerspectiveCamera(62,1.5,.1,30000),height=forest.stats.meanTreeHeightM/.675;
 const z=height*800/(2*Math.tan(Math.PI*62/360)*11);
 function view(distance,eyeY=height*.5){camera.position.set(20,eyeY,distance);camera.lookAt(20,height*.5,0);camera.updateMatrixWorld();forest.update(camera);}
 try{
  view(z);
  assert.equal(forest.stats.frozenTrees,2);
  assert.deepEqual(forest.stats.lodCounts,[0,0,1,1]);
  assert.deepEqual(forest.stats.trianglesByLod,[0,0,58,2]);
  view(z*2);
  assert.deepEqual(forest.stats.lodCounts,[0,0,0,2]);
  view(z*2,-z);
  assert.deepEqual(forest.stats.lodCounts,[0,0,2,0],'a below-crown view retains the spatial stage');
  view(z*.2);
  assert.equal(forest.stats.frozenTrees,0);
  assert.equal(forest.group.children.filter(m=>m.name.startsWith('studio_lod3_')).reduce((sum,m)=>sum+m.count,0),0);
 }finally{forest.dispose();}
});

test('promoted climb foliage prepares nearby boughs and draws only visible needles',()=>{
  const asset='redwood/giant_redwood.glb';
  const forest=buildAdoptedRedwoods({instances:[{id:'hero',asset,position_m:[0,0,0],yaw_deg:0,scale:[1,1,1]}]},
    {[asset]:read(asset),...crowns},renderer,plan,{climbOnly:true});
  const detail=forest.group.getObjectByName('Climbing needle detail');
  const camera=new T.PerspectiveCamera(62,1,.05,2000);
  const geometry=forest.group.children.find(m=>m.name.startsWith('studio_lod0_')).geometry;
  const id=geometry.index.array.find(index=>geometry.attributes.needleCard.getX(index)>0);
  const target=new T.Vector3().fromBufferAttribute(geometry.attributes.position,id);
  camera.position.copy(target).add(new T.Vector3(0,0,3));
  camera.lookAt(target);
  const real=performance.now.bind(performance);
  let time=real();
  const clock=Object.getOwnPropertyDescriptor(performance,'now');
  Object.defineProperty(performance,'now',{configurable:true,value:()=>time+=260});
  try{
    forest.update(camera,target,'hero:trunk');
    for(let i=0;i<12;i++)forest.update(camera,target,'hero:trunk');
    assert.equal(forest.stats.costsByAsset[asset][0],24712);
    assert.ok(forest.stats.needleDetail.visibleBoughs>0);
    assert.ok(forest.stats.needleDetail.visibleBoughs<=12);
    assert.ok(forest.stats.needleDetail.triangles<10000);
    assert.ok(detail.children.some(mesh=>mesh.geometry.index.count>0));
    camera.position.copy(target).add(new T.Vector3(0,0,30));
    camera.lookAt(camera.position.clone().add(new T.Vector3(0,0,5)));
    forest.update(camera,target,'hero:trunk');
    assert.ok(forest.stats.needleDetail.preparedBoughs>0);
    assert.equal(forest.stats.needleDetail.visibleBoughs,0);
    assert.equal(forest.stats.needleDetail.triangles,0);
    forest.update(camera,target,null);
    assert.equal(forest.stats.needleDetail.triangles,0);
    assert.equal(detail.children.length,0);
  }finally{
    if(clock)Object.defineProperty(performance,'now',clock);else delete performance.now;
    forest.dispose();
  }
});

test('the in-game review creates fixed instances from every prepared stage',()=>{
  const asset='redwood/giant_redwood.glb';
  const forest=buildAdoptedRedwoods({instances:[{id:'hero',asset,position_m:[0,0,0],yaw_deg:0,scale:[1,1,1]}]},
    {[asset]:read(asset),...crowns},renderer,plan,{climbOnly:true});
  try{
    for(const [lod,triangles] of forest.stats.costsByAsset[asset].entries()){
      const {mesh,triangles:count}=forest.makeReviewTree(asset,lod);
      const live=forest.group.children.find(candidate=>candidate.name.startsWith('studio_lod'+lod+'_'));
      assert.equal(count,triangles);
      assert.equal(mesh.geometry.index,live.geometry.index);
      assert.equal(mesh.material,live.material);
      assert.notEqual(mesh.geometry.attributes.forestInterval,live.geometry.attributes.forestInterval);
      assert.equal(mesh.geometry.attributes.forestInterval.getY(0),1);
    }
    assert.equal(forest.makeReviewTree(asset,4),null);
  }finally{forest.dispose();}
});

test('octahedral LOD 3 rebakes color, depth and normal channels for the live shader',()=>{
 const asset='redwood/giant_redwood.glb',assets={[asset]:read(asset),...crowns};
 const instances=[{asset,position_m:[0,0,0],yaw_deg:0,scale:[1,1,1]}];
 const forest=buildAdoptedRedwoods({instances},assets,renderer,plan,{climbOnly:true});
 try{
  const {material}=forest.group.children.find(mesh=>mesh.name.startsWith('studio_lod3_'));
  const shader={uniforms:{},vertexShader:'',fragmentShader:''};
  material.onBeforeCompile(shader);
  const color=material.map,depth=shader.uniforms.uOctDepth.value;
  assert.ok(depth.isDepthTexture);
  const normal=shader.uniforms.uOctNormal.value;
  assert.ok(normal.isRenderTargetTexture);
  forest.rebuildImpostors();
  assert.notEqual(shader.uniforms.uOctNormal.value,normal);
  assert.notEqual(material.map,color);
  assert.notEqual(shader.uniforms.uOctDepth.value,depth,'existing uniforms follow the replacement depth atlas');
  assert.equal(shader.uniforms.uOctDepth.value.isDepthTexture,true);
 }finally{forest.dispose();}
});

test('reevaluating unchanged beauty instances does not queue another GPU upload',()=>{
 const path='redwood/giant_redwood.glb',assets={[path]:read(path),...crowns};
 const instance={id:'tree',asset:path,position_m:[0,0,0],yaw_deg:10,scale:[1,1,1]};
 const forest=buildAdoptedRedwoods({instances:[instance]},assets,renderer,plan);
 const camera=new T.PerspectiveCamera(62,1.5,.1,10000);
 camera.position.set(0,100,150);camera.lookAt(0,70,0);
 try{
  forest.update(camera);
  const mesh=forest.group.children.find(mesh=>mesh.name.startsWith('studio_lod')&&mesh.count===1);
  assert.ok(mesh);
  const attributes=[mesh.instanceMatrix,mesh.geometry.attributes.forestInterval];
  const versions=attributes.map(attribute=>attribute.version);
  assert.ok(versions.every(version=>version>0));
  assert.deepEqual(attributes.map(attribute=>attribute.updateRanges),[[{start:0,count:16}],[{start:0,count:2}]]);
  for(const attribute of attributes)attribute.clearUpdateRanges();
  forest.setQuality(1);
  forest.update(camera);
  assert.equal(mesh.count,1);
  assert.deepEqual(attributes.map(attribute=>attribute.version),versions);
  assert.ok(attributes.every(attribute=>attribute.updateRanges.length===0));
 }finally{forest.dispose();}
});

test('distant batching reduces submissions while retaining every selected transform, fade interval and shadow caster',()=>{
 const path='redwood/giant_redwood.glb',assets={[path]:read(path),...crowns};
 const records=Array.from({length:144},(_,id)=>({id:String(id),asset:path,position_m:[id%12*140-770,Math.floor(id/12)*140-770,id%3],yaw_deg:id*23,scale:[1,1,1]}));
 const placement={instances:records},reference=buildAdoptedRedwoods(placement,assets,renderer,plan,{distantTileCells:1}),batched=buildAdoptedRedwoods(placement,assets,renderer,plan);
 const camera=new T.PerspectiveCamera(62,1.5,.1,10000),descriptor=Object.getOwnPropertyDescriptor(performance,'now');let clock=1000;
 Object.defineProperty(performance,'now',{configurable:true,value:()=>clock});
 const draws=forest=>{const result=[],matrix=new T.Matrix4();for(const mesh of forest.group.children){const lod=mesh.name.match(/studio_lod(\d)_/)?.[1];if(lod===undefined)continue;
  for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);result.push([lod,Array.from(matrix.elements),[mesh.geometry.attributes.forestInterval.getX(i),mesh.geometry.attributes.forestInterval.getY(i)]]);}}
  return result.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));};
 try{
  for(const [eye,target]of [[[0,220,5000],[0,80,0]],[[0,150,1700],[0,80,0]],[[0,100,250],[0,70,-300]],[[0,100,250],[0,100,3000]]]){
   camera.position.set(...eye);camera.lookAt(...target);camera.updateMatrixWorld();clock+=1000;
   reference.update(camera,new T.Vector3());batched.update(camera,new T.Vector3());
   assert.deepEqual(draws(batched),draws(reference),'batching must preserve the actual GPU matrices and per-instance coverage');
   for(const key of ['lodCounts','trianglesByLod','culled','shadowProxies','shadowRevision'])assert.deepEqual(batched.stats[key],reference.stats[key],key);
   assert.equal(batched.stats.tiles,reference.stats.tiles,'selection keeps the original spatial granularity');
   if(eye[2]===5000){
    const count=f=>f.group.children.filter(m=>/studio_lod[23]_/.test(m.name)&&m.visible&&m.count>0).length;
    assert.ok(count(batched)<count(reference)*.35,'distant trees must share submissions across selection tiles');
   }
  }
  const disposed=new Map();for(const m of batched.group.children)m.geometry.addEventListener('dispose',()=>disposed.set(m.geometry,(disposed.get(m.geometry)??0)+1));
  batched.dispose();for(const count of disposed.values())assert.equal(count,1,'shared draw pools release their geometry once');
 }finally{reference.dispose();if(batched.group.children.length)batched.dispose();if(descriptor)Object.defineProperty(performance,'now',descriptor);else delete performance.now;}
});

test('the real four-stage path casts fitted spatial shadows independent of beauty selection',()=>{
  const path='redwood/giant_redwood.glb',assets={[path]:read(path),...crowns};
  const records=Array.from({length:25},(_,id)=>({id:String(id),asset:path,position_m:[(id%5)*18-36,Math.floor(id/5)*18,0],yaw_deg:id*23,scale:[1,1,1]}));
  records.push({...records[0],id:'upsun',position_m:[460,0,210],scale:[1.3,.8,1.1]});
  const forest=buildAdoptedRedwoods({instances:records},assets,renderer,plan),camera=new T.PerspectiveCamera(62,1.5,.1,5000);
  camera.position.set(0,80,80);camera.lookAt(0,65,-40);camera.updateMatrixWorld();forest.update(camera,new T.Vector3(0,0,0));
  const costs=forest.stats.costsByAsset[path];assert.ok(costs[0]===costs[1]&&costs[1]>costs[2]*4&&costs[3]<costs[2]);
  const spatial=forest.group.children.filter(m=>/studio_lod[23]_/.test(m.name));
  assert(spatial.every(m=>m.material===spatial[0].material),'budget handoffs share the same captured foliage and light');
  const middle=spatial.find(m=>m.name.includes('studio_lod2_')).geometry;
  const distant=spatial.find(m=>m.name.includes('studio_lod3_')).geometry;
  const cards=g=>{
    const ids=g.index.array,tiles=g.attributes.sliceTile,faces=[];
    for(let i=0;i<ids.length;i+=3){
      if(tiles.getX(ids[i])<0)continue;
      for(const id of ids.slice(i,i+3)){
        for(const a of Object.values(g.attributes)){
          if(!a.isInstancedBufferAttribute)for(let k=0;k<a.itemSize;k++)faces.push(a.getComponent(id,k));
        }
      }
    }
    return faces;
  };
  assert.deepEqual(cards(distant),cards(middle),'every indexed canopy triangle survives the distant wood reduction');
  const woodVertices=new Set(distant.index.array.filter(id=>distant.attributes.sliceTile.getX(id)<0));
  assert.ok(woodVertices.size>0&&woodVertices.size<=25,'the far bole uses at most three eight-sided rings and a tip');
  const full=forest.group.children.find(m=>m.name.includes('studio_lod1_')).geometry,far=middle;
  const base=g=>{const p=g.attributes.position,low=g.boundingBox.min.y,result=new Set();for(const id of g.index?.array??Array.from({length:p.count},(_,i)=>i))if(p.getY(id)<=low+.001)result.add([p.getX(id),p.getY(id),p.getZ(id)].join(','));return result;};
  assert.deepEqual(base(far),base(full),'LOD 2 retains every original ground-level vertex exactly');
  assert.equal(distant.boundingBox.min.y,far.boundingBox.min.y,'the far bole stays on the same ground plane');
  const capture=forest.stats.capturesByAsset[path][2];
  assert.equal(capture.capturedTriangles+capture.retainedWoodTriangles,capture.sourceTriangles,'all fine branches and needles participate in the distant source capture');
  const proxy=forest.group.children.find(m=>m.name.includes('canopy_shadow'));
  assert.ok(proxy.castShadow&&proxy.customDepthMaterial);
  assert.equal(proxy.geometry.attributes.position,far.attributes.position,'casters share the current canopy and wood vertices');
  assert.equal(proxy.geometry.index,far.index,'casters share the current canopy and wood indices');
  assert.equal(forest.shadowCrowns.get(path).isEmpty(),false);
  const sun=new T.DirectionalLight();
  Object.assign(sun.shadow.camera,{left:-320,right:320,bottom:-320,top:320,far:1800});
  sun.shadow.camera.updateProjectionMatrix();
  sun.position.set(900,450,0);sun.updateMatrixWorld();sun.shadow.updateMatrices(sun);
  forest.updateShadowCasters(sun.shadow.getFrustum());
  assert.equal(forest.stats.shadowProxies,records.length,'the grazing sun sees the upslope caster outside the old 380 m radius');
  assert.equal(forest.stats.shadowTriangles,records.length*costs[2]);
  const casterMatrices=proxy.instanceMatrix.array.slice();
  const revision=forest.stats.shadowRevision,first=forest.stats.lodCounts.reduce((a,b)=>a+b,0);assert.ok(first>0);
  camera.lookAt(0,80,400);camera.updateMatrixWorld();forest.update(camera,new T.Vector3(0,0,0));
  assert.ok(forest.stats.culled>0,'rotation culls trees without requiring translation');
  assert.equal(forest.stats.shadowRevision,revision,'beauty culling does not remove ground-shadow casters');
  assert.deepEqual(proxy.instanceMatrix.array,casterMatrices);
  camera.position.set(0,80,1500);camera.lookAt(0,70,0);camera.updateMatrixWorld();forest.update(camera,camera.position);
  assert.equal(forest.stats.lodCounts[1],0,'the distant view needs no middle mesh before the character approaches');
  assert.equal(forest.stats.shadowProxies,records.length,'beauty distance cannot retire active shadow casters');
  forest.update(camera,new T.Vector3(0,0,0));
  assert.ok(forest.stats.lodCounts[1]>0,'character approach refreshes nearby detail even while the camera holds still');
  assert.ok(forest.group.children.filter(m=>m.name.includes('lod')).every(m=>!m.castShadow));
  assert.ok(forest.group.children.every(m=>m.visible===(m.count>0)),'empty beauty and shadow allocations stay out of render processing');
  forest.dispose();
});


test('prototype release preserves fitted geometry, future rebakes and all original world assets',()=>{
  const path='redwood/giant_redwood.glb',original=read(path),assets={...crowns,[path]:original};
  const forest=buildAdoptedRedwoods({instances:[{id:'hero',asset:path,kind:'forest_tree',position_m:[0,0,0],yaw_deg:0,scale:[1,1,1]}]},assets,renderer,plan);
  const bytes=releaseCrownSources(assets,plan);assert(bytes>0);assert.equal(assets[path],original);assert(plan.stages.every(s=>!assets[s.asset]));
  assert.equal(forest.group.children.find(m=>m.name.includes('lod0')).geometry.index.count/3,49440);
  const proxy=forest.group.children.find(m=>m.customDepthMaterial);
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <alphatest_fragment>'};
  proxy.customDepthMaterial.onBeforeCompile(shader);
  const atlas=shader.uniforms.uSliceShadowMap,originalMap=atlas.value,previous=style.sun.value.clone();
  style.sun.value.set(1,.5,0).normalize();
  try {
    forest.rebuildImpostors(style.sun.value);
    assert.notEqual(atlas.value,originalMap,'compiled depth material follows the replacement atlas');
    assert.equal(atlas.value,forest.group.children.find(m=>m.name.includes('studio_lod2_')).material.map);
  }finally{style.sun.value.copy(previous);forest.dispose();}
});


test('changing only light color rebakes cached cards, while unchanged lighting reuses them',()=>{
  let draws=0;const counted={...renderer,render(){draws++;}},path='redwood/giant_redwood.glb';
  const forest=buildAdoptedRedwoods({instances:[{id:'hero',asset:path,kind:'forest_tree',position_m:[0,0,0],yaw_deg:0,scale:[1,1,1]}]}, {[path]:read(path),...crowns},counted,plan);
  const before=draws;setTreeLighting({sun:'#ffc18d',fill:'#9baccd',intensity:1.6,ambient:1.55});forest.rebuildImpostors(style.sun.value);assert(draws>before,'a color change at the same sun angle cannot retain stale captures');
  const after=draws;forest.rebuildImpostors(style.sun.value);assert.equal(draws,after);setTreeLighting();forest.dispose();
});
