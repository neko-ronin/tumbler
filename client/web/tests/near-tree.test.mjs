// The near tree's remodel (near-tree.js): the same leaves on closer-cut cards, and nothing moved far.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import * as T from '../vendor/three.module.min.js';
import {parseGLB} from '../src3d/glb.js';import {fittedTreeGeometry,climbTreeStages,halveTreeMesh} from '../src3d/redwood-rendering.js';
import {prepareClimbNeedles} from '../src3d/climb-needles.js';import {remodelNearTree,SPRAY_HULLS,VILLAGE,WILD} from '../src3d/near-tree.js';
const read=p=>readFileSync(new URL('../../../shared/geometry/'+p,import.meta.url)),plan=JSON.parse(read('tree-design/adopted-redwoods.json'));
const at=(a,i)=>new T.Vector3().fromBufferAttribute(a,i);
for(const [path,kind] of [['redwood/giant_redwood.glb','giant'],['redwood/redwood_canopy.glb','redwood'],['redwood/mountain_pine.glb','pine'],['redwood/silver_fir.glb','fir'],['arboreal/village_tree.glb','village']])test(`${kind}: every bough stays, close to where it was, for less`,()=>{
  const village=kind==='village',stage=climbTreeStages(plan.profiles[village?'giant':kind].stages,kind)[0],source=parseGLB(read(path)),{taper,retainedBoleIndexCount:most}=plan.silhouette,g=fittedTreeGeometry(source,parseGLB(read(stage.asset)),stage,village,taper,most);
  const bole=source.primitives.filter(p=>village?stage.includeBole&&p.materialName==='redwood_bark':!/foliage/.test(p.materialName)).reduce((n,p)=>n+Math.min(p.geometry.index?.count??p.geometry.attributes.position.count,most),0);
  halveTreeMesh(g,bole);const {cards}=prepareClimbNeedles(g,stage.recipe),n=remodelNearTree(g,bole,{profile:stage.recipe.leafProfile,may:village?VILLAGE:WILD}),{position,normal,uv,leafKind,needleCard}=n.attributes,ix=n.index.array;
  assert.deepEqual(Object.keys(n.attributes).sort(),Object.keys(g.attributes).sort(),'the material finds all it reads');
  assert.ok(ix.length<g.index.count*.7,`${ix.length/3} of ${g.index.count/3} triangles`);
  for(const v of position.array)assert.ok(Number.isFinite(v));
  // Each bough's needles keep their card number, so the modelled ones can still take its place by a climber.
  const rows=new Map();for(let i=0;i<position.count;i++)if(leafKind.getX(i)===2){const id=needleCard.getX(i);if(!rows.has(id))rows.set(id,[]);rows.get(id).push(i);}
  assert.equal(rows.size,cards.length);
  const moved=[];
  for(const card of cards){
    const ids=rows.get(card.id);assert.ok(ids.length===6||village&&ids.length===8,'one bend, or in the village both where one would not do');
    const edge=(u,v)=>{const j=Math.min(2,Math.floor(v*3)),find=(a,b)=>card.points[card.uv.findIndex(p=>Math.abs(p.x-a)<.01&&Math.abs(p.y-b/3)<.01)],side=a=>find(a,j).clone().lerp(find(a,j+1),v*3-j);return side(0).lerp(side(1),u);};
    for(const i of ids){const u=uv.getX(i)*4-card.variant%4,v=uv.getY(i)*4-2-Math.floor(card.variant/4);moved.push(at(position,i).distanceTo(edge(u,v)));}
  }
  moved.sort((a,b)=>a-b);if(process.env.SHOW)console.log(kind,'moved m: median',moved[moved.length>>1].toFixed(3),'95%',moved[Math.floor(moved.length*.95)].toFixed(3),'most',moved.at(-1).toFixed(3));assert.ok(moved[Math.floor(moved.length*.95)]<.12&&moved.at(-1)<.35,`card corners moved: 95% under ${moved[Math.floor(moved.length*.95)].toFixed(3)} m, most ${moved.at(-1).toFixed(3)} m`);
  // A limb given all its sides and bends is the source's own limb, flattened as the village crown's are: no fatter.
  const full=remodelNearTree(g,bole,{profile:stage.recipe.leafProfile,may:{bendM:0,thickM:0,thinM:0,cardM:0}}),from=full.userData.parts.bole*3,limbs=[...new Set(full.index.array.subarray(from,from+full.userData.parts.branches*3))].filter((_,i)=>i%9===0),wood=[...new Set(g.index.array.subarray(bole))].filter(i=>g.attributes.leafKind.getX(i)===0).map(i=>at(g.attributes.position,i));
  for(const i of limbs){const p=at(full.attributes.position,i);assert.ok(wood.some(q=>q.distanceToSquared(p)<.05**2),'within 5 cm of the source');}
  // Every face looks the way its light says.
  let wrong=0;for(let i=0;i<ix.length;i+=3){const [a,b,c]=[0,1,2].map(k=>at(position,ix[i+k])),light=[0,1,2].reduce((n,k)=>n.add(at(normal,ix[i+k])),new T.Vector3());if(b.sub(a).cross(c.sub(a)).dot(light)<0)wrong++;}
  assert.ok(wrong<ix.length/3*.002,`${wrong} faces turned away`);
  // It keeps the source's bounds, and stays inside them.
  assert.ok(n.boundingBox.equals(g.boundingBox));const held=n.boundingBox.clone().expandByScalar(.02);for(const i of ix)assert.ok(held.containsPoint(at(position,i)));
  // The foot of the trunk, where a walker stands, is the source's own.
  if(village)return;  // its trunk is drawn apart (placements.js)
  const foot=(q,count)=>new Set(Array.from(q.index.array.subarray(0,count),i=>at(q.attributes.position,i)).filter(p=>p.y<8).map(p=>p.toArray().join()));assert.deepEqual(foot(n,n.userData.parts.bole*3),foot(g,bole));
});
test('a hull reaches no further than its card',()=>{for(const list of Object.values(SPRAY_HULLS)){assert.equal(list.length,8);for(const h of list){assert.ok(h.slice(0,6).every(x=>x>0&&x<=.5));assert.ok(h[6]>=0&&h[7]<=1);}}});
