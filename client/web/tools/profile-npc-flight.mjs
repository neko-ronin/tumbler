/** What the cats in the air cost, and what the repository's own cheaper wings would cost instead. Inspection only.
 *   node --expose-gc client/web/tools/profile-npc-flight.mjs [repo root holding shared/geometry]
 * Steps the whole folk world (sixteen cats) at 40 frames a second over flat ground: no terrain or collision reads, so the
 * game itself pays more. Also reports how far each wing ends from the shipped one, for the same seed and pilot.
 */
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createFolkWorld,createFolk,stepFolk} from '../../../shared/npc/folk.js';
if(!globalThis.gc){console.error('run with --expose-gc');process.exit(2);}
const root=resolve(process.argv[2]??'.'),read=p=>JSON.parse(readFileSync(`${root}/${p}`,'utf8'));
const config=read('shared/npc/folk.json'),models=read('shared/geometry/cat-folk/models.json'),shipped=read('shared/activities/flight.json');
const walk={...read('shared/characters/player.json').walk,climb:undefined},worldmap=read('shared/world/worldmap.json'),placement=read('shared/world/out/placement.json');
const height=()=>30,DT=1/40,FRAMES=400,WARM=80;
const variant=edit=>{const f=structuredClone(shipped);edit(f);return f;};
const wings={
  'nobody in the air':[shipped,false],
  'shipped (rotational, 480 Hz)':[shipped,true],
  'coupled two-mass (no mode.solver)':[variant(f=>{for(const m of Object.values(f.modes))delete m.solver;}),true],
  'simple polar (no config.coupled)':[variant(f=>{for(const m of Object.values(f.modes))delete m.solver;delete f.coupled;}),true],
};
const rows=[];let reference=null;
for(const [name,[flight,aloft]] of Object.entries(wings)){
  const w=createFolkWorld({config,worldmap,placement,flight,walk,height,onEvent(){}});createFolk(w,models,{seed:3,aloft});
  for(let i=0;i<WARM;i++)stepFolk(w,DT,[0,0]);
  const flying=w.cats.filter(c=>c.body.mode==='flight').length;
  gc();let bytes=0,last=process.memoryUsage().heapUsed;const times=[];
  for(let i=0;i<FRAMES;i++){const t=performance.now();stepFolk(w,DT,[0,0]);times.push(performance.now()-t);
    const now=process.memoryUsage().heapUsed;if(now>last)bytes+=now-last;last=now;}
  times.sort((a,b)=>a-b);const at=w.cats.filter(c=>c.body.mode==='flight').map(c=>[c.id,c.body.state.x,c.body.state.y,c.body.state.z]);
  if(name.startsWith('shipped'))reference=at;
  const apart=aloft&&reference!==at&&reference?Math.max(...at.map(([id,...p])=>{const r=reference.find(r=>r[0]===id);return r?Math.hypot(...p.map((v,k)=>v-r[k+1])):0;})):0;
  rows.push({wing:name,flying,ms_per_frame:+times[FRAMES>>1].toFixed(3),p95:+times[Math.floor(FRAMES*.95)].toFixed(3),kb_per_frame:+(bytes/FRAMES/1e3).toFixed(0),apart_after_12s_m:+apart.toFixed(0)});
}
console.table(rows);
