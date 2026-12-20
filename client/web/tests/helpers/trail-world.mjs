// The trails as the running game has them, without a browser: the published ground with its granite patches, the walk
// and ride floors over it, snow, and the footing rules. `surfaceAt` is what main.js balanceSurface answers, with all
// open ground counted as granite, the surface that holds least.
import {readFileSync} from 'node:fs';
import {HeightGrid,GroundSampler} from '../../src3d/heights.js';
import {createRiverGranite} from '../../../../shared/activities/river-surface.js';
import {createWalkHeight} from '../../../../shared/activities/walk.js';
import {applyGeologyTerrain,createGeologySampler} from '../../../../shared/geometry/granite/surface.js';
import {applyTrailRefit,createPathZone,createSnowSampler,createTrailSampler,createRideHeight} from '../../../../shared/activities/ride.js';

const url=p=>new URL('../../../../'+p,import.meta.url);
export const json=p=>JSON.parse(readFileSync(url(p)));
export const bytes=p=>{const b=readFileSync(url(p));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);};

export function trailWorld(){
  const worldmap=applyTrailRefit(json('shared/world/worldmap.json'),json('shared/world/trail_refit.json')),geology=json(worldmap.mountains.geology),manifest=json('client/web/data/viewer.json');
  const river=createRiverGranite(json('shared/world/out/river_granite.json')),gorge=createRiverGranite(json('shared/world/out/gorge_granite.json'));
  const block=new HeightGrid({...manifest.height_grids.block,values:applyGeologyTerrain(new Float32Array(bytes('client/web/data/heightmap.f32')),manifest.height_grids.block,geology.terrain?.block)});
  const far=new HeightGrid({...manifest.height_grids.far_field,values:new Float32Array(bytes('client/web/data/farfield.f32'))});
  const ground=new GroundSampler(block,far,(x,y)=>river.height(x,y)??gorge.height(x,y),createGeologySampler(geology));
  const snowAt=createSnowSampler(json('shared/world/out/snow_cover.json')),trail=createTrailSampler(worldmap),onPath=createPathZone(worldmap,trail);
  const height=createWalkHeight(worldmap,(x,y)=>ground.height(x,y)),rideHeight=createRideHeight((x,y)=>ground.height(x,y)??0,trail);
  const surfaceAt=(x,y)=>onPath(x,y)?'trail':snowAt(x,y)>.03?'snow':'granite';
  return {worldmap,ground,surfaceAt,onPath,snowAt,trail,height,rideHeight,walk:json('shared/characters/player.json').walk,balance:json('shared/activities/balance.json')};
}

/** A graded track every `step` metres: {x, y, d: distance along, n: unit normal to the left, t: unit tangent}. */
export function along(track,step=10){
  const out=[];let d=0,next=0;
  for(let k=0;k+1<track.polyline.length;k++){
    const [ax,ay]=track.polyline[k],[bx,by]=track.polyline[k+1],L=Math.hypot(bx-ax,by-ay);if(!L)continue;
    const t=[(bx-ax)/L,(by-ay)/L];
    for(;next<=d+L;next+=step){const f=next-d;out.push({x:ax+t[0]*f,y:ay+t[1]*f,d:next,t,n:[-t[1],t[0]]});}
    d+=L;
  }
  return out;
}
