import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.min.js';
import {HeightGrid} from '../src3d/heights.js';
import {terrainTileLevels,buildTerrainLod,buildStreamingTerrain,buildBlockTerrain} from '../src3d/terrain-lod.js';
import {buildRockLod} from '../src3d/rock-lod.js';
import {parseGLB} from '../src3d/glb.js';
import {instanceMatrix} from '../src3d/world.js';
const gridFor=(n=65)=>new HeightGrid({resolution:n,quad_size_m:8,offset_xy_m:[0,0],values:Float32Array.from({length:n*n},(_,i)=>Math.sin(i%n*.19)*18+Math.cos(Math.floor(i/n)*.17)*15+(i%n)*.2)});

test('every terrain LOD covers the tile once and retains every source rim segment',()=>{
 const grid=gridFor();
 for(const size of [32,31,17]){
  const levels=terrainTileLevels(grid,0,0,size,size),n=size+1;
  for(const level of levels){
   const edges=new Map();let area=0;
   for(let i=0;i<level.index.count;i+=3){
    const ids=[0,1,2].map(k=>level.index.getX(i+k)),p=ids.map(id=>[id%n,Math.floor(id/n)]);
    const twice=(p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0]);
    assert.ok(twice>0,'all triangles face upward and have area');area+=twice/2;
    for(let k=0;k<3;k++){const a=ids[k],b=ids[(k+1)%3],key=[Math.min(a,b),Math.max(a,b)].join(',');edges.set(key,(edges.get(key)??0)+1);}
   }
   assert.equal(area,size*size);
   for(const [key,count]of edges){
    assert.ok(count<=2,'no overlapping faces');if(count===2)continue;
    const [a,b]=key.split(',').map(Number),ax=a%n,ay=Math.floor(a/n),bx=b%n,by=Math.floor(b/n);
    assert.ok((ax===bx&&(ax===0||ax===size))||(ay===by&&(ay===0||ay===size)),'only the outer rim is open');
    assert.equal(Math.abs(ax-bx)+Math.abs(ay-by),1,'a coarse neighbor retains every original rim segment');
   }
   assert.ok(Number.isFinite(level.error));
  }
  assert.ok(levels.at(-1).triangles<levels[0].triangles/5,'distant interior is substantially cheaper');
 }
});

test('terrain LOD uses only core samples, stays fine nearby, and reuses its GPU index buffer',()=>{
 const grid=gridFor(),terrain=buildTerrainLod(grid),camera=new T.PerspectiveCamera(62,1.6,.1,20000);
 const first=terrain.tiles[0],index=first.mesh.geometry.index;
 try{
  for(const {mesh}of terrain.tiles){const p=mesh.geometry.attributes.position;
   for(let i=0;i<p.count;i++)assert.ok(Math.abs(p.getY(i)-grid.sample(p.getX(i),-p.getZ(i)))<1e-6);
  }
  camera.position.set(100,40,-100);terrain.update(camera);assert.equal(first.level,0);
  camera.position.set(100,4000,4000);terrain.update(camera);
  assert.ok(terrain.stats.triangles<terrain.stats.sourceTriangles*.35);
  assert.ok(terrain.stats.maxProjectedError<=2.3);
  assert.equal(first.mesh.geometry.index,index,'LOD changes do not allocate orphaned GPU index buffers');
  camera.position.set(100,40,-100);terrain.update(camera);assert.equal(first.level,0);
  assert.equal(first.mesh.geometry.drawRange.count,first.levels[0].index.count);
 }finally{terrain.dispose();}
});

test('bank rocks keep spatial source geometry, source transforms and complementary LOD coverage',()=>{
 const path='waterside/river_rock.glb',asset=parseGLB(readFileSync(new URL('../../../shared/geometry/'+path,import.meta.url)));
 const records=[0,1,2].map(i=>({asset:path,position_m:[i*3,0,30],yaw_deg:i*17,scale:[1,1,1]}));
 const rocks=buildRockLod(records,{[path]:asset}),camera=new T.PerspectiveCamera(),m=new T.Matrix4();
 try{
  const levels=rocks.stats.levels[path];assert.ok(levels[1]<levels[0]&&levels[2]<levels[1]);
  for(const distance of [0,30,80,150,700]){
   camera.position.set(0,30,distance);rocks.update(camera);const coverage=new Map();
   for(const mesh of rocks.group.children){
    const box=mesh.geometry.boundingBox,size=box.getSize(new T.Vector3());assert.ok(size.x>0&&size.y>0&&size.z>0,'even the distant level is a volume');
    for(let i=0;i<mesh.count;i++){
     mesh.getMatrixAt(i,m);const record=records.find(r=>Math.abs(r.position_m[0]-m.elements[12])<.001);assert.ok(record);
     const expected=instanceMatrix(record.position_m,record.yaw_deg,record.scale,asset.primitives[0].local);
     m.elements.forEach((n,k)=>assert.ok(Math.abs(n-expected.elements[k])<1e-5));
     const interval=mesh.geometry.attributes.forestInterval,weight=interval.getY(i)-interval.getX(i),key=record.position_m[0];coverage.set(key,(coverage.get(key)??0)+weight);
    }
   }
   for(const r of records)assert.ok(Math.abs(coverage.get(r.position_m[0])-1)<1e-5,'one stone remains fully represented through each transition');
  }
 }finally{rocks.dispose();}
});

test('block terrain stitches to what a neighbour draws while rebuilds are queued, and settles',()=>{
 const grid=gridFor(129),camera=new T.PerspectiveCamera(62,1.6,.1,20000);
 const block=buildBlockTerrain(grid,{tileCells:64,blockCells:16,strides:[1,2,4,8,16],pixelError:1.5,nearM:60,buildsPerFrame:1,catchUpBuilds:1});
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),heightAt=(x,z)=>{ray.set(new T.Vector3(x,1e4,z),down);return ray.intersectObject(block.group,true)[0]?.point.y;};
 try{
  camera.position.set(-2000,3000,6000);camera.lookAt(512,0,-512);camera.updateMatrixWorld();block.update(camera,900,{flush:true});
  let checked=0,waiting=0;
  // Fly in; one tile is rebuilt per update while the rest wait at their drawn levels.
  for(let f=0;f<=12;f++){
   const u=f/12;camera.position.set(-2000+2100*u,3000-2960*u,6000-6100*u);camera.lookAt(512,0,-512);camera.updateMatrixWorld();
   const geometries=block.tiles.map(t=>t.mesh.geometry);block.update(camera,900);
   const built=block.tiles.find((t,i)=>t.mesh.geometry!==geometries[i]);if(!built)continue;
   for(const b of built.blocks)b.neighbours.forEach((n,side)=>{
    // Edges the rebuilt tile owns: it is the finer side against a block in another, already drawn tile.
    if(!n||n.tile===b.tile||b.level>=n.level)return;
    if(n.want!==n.level)waiting++;
    // Sides: 0 previous row, 1 next column, 2 next row, 3 previous column; sample just either side of the edge.
    for(let j=1;j<16;j+=.53){const row=side%2?b.row+j:b.row+(side===2?b.rows:0),col=side%2?b.col+(side===1?b.cols:0):b.col+j;
     const x=grid.offsetX+col*8,z=-(grid.offsetY+row*8),e=1e-3,a=side%2?heightAt(x+e,z):heightAt(x,z+e),c=side%2?heightAt(x-e,z):heightAt(x,z-e);
     assert.ok(Math.abs(a-c)<.01,`frame ${f}: crack ${Math.abs(a-c).toFixed(3)} m at ${x.toFixed(0)},${z.toFixed(0)}`);checked++;}
   });
  }
  assert.ok(checked>20&&waiting>0,`edges checked ${checked}, against a neighbour still waiting ${waiting}`);
  // Settles: at a still camera rebuilds stop within a few frames per tile (no ping-pong between tiles).
  let quiet=-1;for(let k=0;k<20;k++){const b0=block.stats.builds;block.update(camera,900);if(block.stats.builds===b0){quiet=k;break;}}
  assert.ok(quiet>=0,'a still view stops rebuilding');
  const settled=block.stats.builds;for(let k=0;k<3;k++)block.update(camera,900);
  assert.equal(block.stats.builds,settled,'a settled view rebuilds nothing');
 }finally{block.dispose();}
});

test('block terrain rebuilds faster just after a jump, and only then',()=>{
 const grid=gridFor(129),camera=new T.PerspectiveCamera(62,1.6,.1,20000);
 const block=buildBlockTerrain(grid,{tileCells:32,blockCells:16,strides:[1,2,4,8,16],pixelError:1.5,nearM:60,buildsPerFrame:1,catchUpBuilds:4});
 const go=(x,y,z)=>{camera.position.set(x,y,z);camera.lookAt(512,0,-512);camera.updateMatrixWorld();const b0=block.stats.builds;block.update(camera,900);return block.stats.builds-b0;};
 try{
  go(-2000,3000,6000);for(let k=0;k<60&&(block.stats.pending||go(-2000,3000,6000));k++);
  assert.equal(go(100,40,-100),4,'a jump rebuilds at the catch-up rate');assert.ok(block.stats.catchingUp);
  for(let k=0;k<60&&block.stats.catchingUp;k++)go(100,40,-100);
  assert.equal(block.stats.catchingUp,false,'catch-up ends once the queue is empty');
  let most=0;for(let k=0;k<30;k++)most=Math.max(most,go(100+k*3,40,-100-k*3));
  assert.ok(most<=1,`travelling stays at the travelling rate (${most})`);
 }finally{block.dispose();}
});

test('the refined granite source contains three closed, outward stone volumes',()=>{
 const asset=parseGLB(readFileSync(new URL('../../../shared/geometry/waterside/river_rock.glb',import.meta.url)));
 const g=asset.primitives.find(p=>p.materialName==='river_stone').geometry,p=g.attributes.position,edges=new Map(),parent=new Map(),faces=[];
 const key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(6)).join(',');
 const root=k=>{if(!parent.has(k))parent.set(k,k);if(parent.get(k)!==k)parent.set(k,root(parent.get(k)));return parent.get(k);};
 for(let i=0;i<(g.index?.count??p.count);i+=3){
  const ids=[0,1,2].map(k=>g.index?g.index.getX(i+k):i+k),keys=ids.map(key);
  parent.set(root(keys[1]),root(keys[0]));parent.set(root(keys[2]),root(keys[0]));
  for(let k=0;k<3;k++){const edge=[keys[k],keys[(k+1)%3]].sort().join('|');edges.set(edge,(edges.get(edge)??0)+1);}
  const [a,b,c]=ids.map(id=>new T.Vector3().fromBufferAttribute(p,id));
  assert.ok(new T.Vector3().crossVectors(b.clone().sub(a),c.clone().sub(a)).length()>1e-10,'no collapsed faces');
  faces.push({key:keys[0],volume:a.dot(new T.Vector3().crossVectors(b,c))/6});
 }
 assert.ok([...edges.values()].every(n=>n===2),'the stone shell has no open or nonmanifold edge');
 const volumes=new Map();for(const face of faces){const component=root(face.key);volumes.set(component,(volumes.get(component)??0)+face.volume);}
 assert.equal(volumes.size,3);assert.ok([...volumes.values()].every(v=>v>0),'all three closed shells face outward');
});

test('block terrain keeps the per-tile bound and samples, and costs no more than the tile LOD',()=>{
 const grid=gridFor(129),camera=new T.PerspectiveCamera(62,1.6,.1,20000),opts={tileCells:64,strides:[1,2,4,8,16],pixelError:1.5,nearM:60};
 const block=buildBlockTerrain(grid,{...opts,blockCells:16}),same=buildBlockTerrain(grid,{...opts,blockCells:64}),tile=buildStreamingTerrain(grid,opts);
 try{
  for(const {mesh}of block.tiles){const p=mesh.geometry.attributes.position,count=p.count;
   for(let i=0;i<count;i++){const y=grid.sample(p.getX(i),-p.getZ(i));assert.ok(Math.abs(p.getY(i)-y)<1e-4||Math.abs(p.getY(i)-y+24)<1e-4,'core sample or its skirt (float32)');}}
  for(const [x,y,z]of [[100,40,-100],[300,900,1500],[-2000,3000,6000]]){
   camera.position.set(x,y,z);camera.lookAt(512,0,-512);camera.updateMatrixWorld();
   for(const t of [block,same,tile])t.update(camera,900,{flush:true});
   // Equal-stride neighbours share vertices without a skirt; only stride changes add a few skirt triangles.
   assert.ok(block.stats.triangles<=tile.stats.triangles*1.02,`block ${block.stats.triangles} vs tile ${tile.stats.triangles}`);
   assert.equal(same.stats.triangles,tile.stats.triangles,'one block per tile reproduces the tile LOD');
   assert.ok(block.stats.maxProjectedError<=1.5*1.15+1e-9,`bounded error ${block.stats.maxProjectedError}`);
   for(const t of block.tiles)for(const b of t.blocks)if(b.distance<=60)assert.equal(b.level,0,'near zone stays at source resolution');
  }
  camera.position.set(100,40,-100);camera.lookAt(512,0,-512);camera.updateMatrixWorld();block.update(camera,900,{flush:true});tile.update(camera,900,{flush:true});
  // Watertight within and between tiles: across every block edge between different strides, the
  // surface just either side meets at one height (no T-junction crack for a skirt to show through).
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),heightAt=(x,z)=>{ray.set(new T.Vector3(x,1e4,z),down);return ray.intersectObject(block.group,true)[0]?.point.y;};
  let checked=0,betweenTiles=0;
  for(const t of block.tiles)for(const b of t.blocks)b.neighbours.forEach((n,side)=>{
   if(!n||n.want===b.want||side%3!==0)return;
   for(let j=1;j<16;j+=.37){
    const along=side===0?[grid.offsetX+(b.col+j)*8,b.row]:[grid.offsetX+b.col*8,b.row+j],x=side===0?along[0]:along[0],r=side===0?b.row:b.row+j;
    const z=-(grid.offsetY+r*8),e=1e-3,a=side===0?heightAt(x,z+e):heightAt(x+e,z),c=side===0?heightAt(x,z-e):heightAt(x-e,z);
    assert.ok(Math.abs(a-c)<.01,`crack ${Math.abs(a-c).toFixed(3)} m at ${x},${z}`);checked++;if(n.tile!==b.tile)betweenTiles++;
   }
  });
  assert.ok(checked>100&&betweenTiles>10,`mixed-stride edges exercised: ${checked}, between tiles ${betweenTiles}`);
  assert.ok(block.stats.triangles<tile.stats.triangles*.9,'a mixed near view is cheaper than the tile LOD');
  // Protected blocks (under draped trails) choose exactly as the streaming tile does. One spike pins
  // the first tile's worst error, so unprotected flat blocks beside it would go coarser.
  {const n=129,spiky=new HeightGrid({resolution:n,quad_size_m:8,offset_xy_m:[0,0],values:Float32Array.from({length:n*n},(_,i)=>(i%n)*.5+(i===5*n+5?40:0))});
   const b2=buildBlockTerrain(spiky,{...opts,blockCells:16}),t2=buildStreamingTerrain(spiky,opts),first=b2.tiles[0],points=[];
   try{
    for(let r=0;r<first.rows;r+=4)for(let c=0;c<first.cols;c+=4)points.push((first.col+c+.5)*8,0,-(first.row+r+.5)*8);
    assert.equal(b2.protect(points),first.blocks.length);
    camera.position.set(300,900,1500);camera.lookAt(512,0,-512);camera.updateMatrixWorld();b2.update(camera,900,{flush:true});t2.update(camera,900,{flush:true});
    assert.ok(t2.tiles[0].level<4,'the spike holds the tile fine');
    assert.ok(first.blocks.every(b=>b.level===t2.tiles[0].level),`protected blocks follow the tile: ${first.blocks.map(b=>b.level)} vs ${t2.tiles[0].level}`);
    assert.ok(b2.tiles[1].blocks.some(b=>b.level>t2.tiles[0].level),'unprotected flat ground still coarsens');
    // A lone protected block is never stitched: its in-tile neighbours stay at most as coarse.
    const b3=buildBlockTerrain(spiky,{...opts,blockCells:16});
    try{const lone=b3.tiles[0].blocks[5];b3.protect([(lone.col+.5)*8,0,-(lone.row+.5)*8]);b3.update(camera,900,{flush:true});
     assert.ok(lone.neighbours.every(n=>!n||n.level<=lone.level),`neighbours ${lone.neighbours.map(n=>n?.level)} vs ${lone.level}`);
     assert.ok(lone.neighbours.some(n=>n&&n.errors[lone.level+1]===0),'a neighbour was held back from coarsening');
     assert.ok(b3.tiles[0].blocks.some(b=>b.level>lone.level),'the rest of that tile still coarsens');
    }finally{b3.dispose();}
   }finally{b2.dispose();t2.dispose();}}
  camera.position.set(-2000,3000,6000);block.tiles[0].pinned=true;block.update(camera,900,{flush:true});
  assert.ok(block.tiles[0].blocks.every(b=>b.level===0),'a pinned tile keeps every block at source resolution');
  // A plane has no bilinear error, so only the near rule keeps its nearby blocks at source resolution.
  const n=129,plane=new HeightGrid({resolution:n,quad_size_m:8,offset_xy_m:[0,0],values:Float32Array.from({length:n*n},(_,i)=>(i%n)*.5)}),flat=buildBlockTerrain(plane,{...opts,blockCells:16});
  try{camera.position.set(100,40,-100);flat.update(camera,900,{flush:true});
   const near=flat.tiles.flatMap(t=>t.blocks).filter(b=>b.distance<=60),far=flat.tiles.flatMap(t=>t.blocks).filter(b=>b.distance>60);
   assert.ok(near.length&&near.every(b=>b.level===0),'near zone stays at source resolution on error-free ground');
   assert.ok(far.every(b=>b.level===4),'error-free ground beyond it takes the coarsest stride');
  }finally{flat.dispose();}
 }finally{block.dispose();same.dispose();tile.dispose();}
});
