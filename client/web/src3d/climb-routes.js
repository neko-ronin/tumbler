/** Climbing routes: lines of visible holds up chosen cliffs, the fast way to the top. A cliff is chosen where he can
 * walk to its foot and stand on its top; the route goes up the rock's own fall line, wandering from side to side.
 * The whole of any face can be climbed free (shared/activities/wall.js); on a route a jump springs from hold to hold.
 * Each hold is a granite flake with orange sunburst lichen (shared/geometry/climb/build_hold.py), every fifth one a
 * ledge; a cairn stands at the foot and at the top. Placed from the drawn ground; deterministic.
 */
import {hash} from './moraine.js';
const HOLD='climb/hold.glb',SPLIT='waterside/split_rock.glb';

/** Cliffs worth a route inside `area` ([x0, y0, x1, y1]): [{path: [[x, y]...], rise}], highest first, `spacing` m apart.
 * `path` runs up the fall line from where he stands at the foot to the first ground over the brow that he could stand on. */
export function chooseRoutes(area,height,open=()=>true,{step=20,spacing=120,max=12,minRise=14,maxRise=215,maxFoot=320}={}){
  const grade=(x,y,e)=>[(height(x+e,y)-height(x-e,y))/(2*e),(height(x,y+e)-height(x,y-e))/(2*e)],found=[];
  for(let sx=area[0];sx<area[2];sx+=step)for(let sy=area[1];sy<area[3];sy+=step){
    const h=height(sx,sy);if(!(h<maxFoot)||Math.hypot(...grade(sx,sy,2))>.6||!open(sx,sy))continue;
    // Up the slope to a face that starts within 14 m.
    let x=sx,y=sy,onto=false,foot=[sx,sy];
    for(let k=0;k<14&&!onto;k++){const [a,b]=grade(x,y,3),l=Math.hypot(a,b)||1;x+=a/l;y+=b/l;const g=Math.hypot(...grade(x,y,1.5));onto=g>1.5;if(g<.8)foot=[x,y];}
    if(!onto)continue;
    const path=[[x,y]];let steep=0,top=false;
    for(let k=0;k<450&&!top;k++){
      const [a,b]=grade(x,y,1.5),l=Math.hypot(a,b);if(!(l>1e-3)){top=l<=1e-3;break;}  // level: a flat top
      if(l<.75){top=true;for(let j=1;j<8;j++)if(Math.hypot(...grade(x+a/l*j,y+b/l*j,1.5))>.9)top=false;if(top)break;}
      x+=a/l*.4;y+=b/l*.4;steep+=l>1.2;path.push([x,y]);
    }
    const rise=height(x,y)-height(...path[0]);
    if(top&&rise>=minRise&&rise<=maxRise&&steep/path.length>.8)found.push({path:[foot,...path],rise});
  }
  found.sort((a,b)=>b.rise-a.rise);const out=[];
  for(const r of found){if(out.length>=max)break;if(out.every(q=>Math.hypot(q.path[0][0]-r.path[0][0],q.path[0][1]-r.path[0][1])>=spacing))out.push(r);}
  return out;
}

/** The holds of a route, from a reach over the ground to just under the brow: [{x, y, z, n, size}]. (x, y, z) is the
 * hold's top on the face, n the face's direction there. Neighbours are 2.2 to 3.2 m apart, one leap. */
export function routeHolds({path},height){
  const [x0,y0]=path[0],foot=height(x0,y0),top=height(...path.at(-1)),out=[];
  let next=foot+2.2,i=0,k=0;
  while(next<top-1.2&&k<200){
    while(i<path.length-1&&height(...path[i])<next)i++;
    // Off the line to one side and then the other; the same height is then found again on the face there.
    const [px,py]=path[i],e=1,g0=[(height(px+e,py)-height(px-e,py))/2,(height(px,py+e)-height(px,py-e))/2],l0=Math.hypot(...g0)||1,n0=[-g0[0]/l0,-g0[1]/l0],wander=3.4*(Math.sin(k*.3+6.3*hash(x0,y0,2090))-Math.sin(6.3*hash(x0,y0,2090)))*Math.min(1,(top-next)/12),side=wander+(hash(x0,y0,2100+k)-.5)*1.7;  // back on the line for the top-out
    let x=px-n0[1]*side,y=py+n0[0]*side;
    for(let t=0;t<24;t++){const d=height(x,y)-next;if(Math.abs(d)<.03)break;const a=(height(x+.5,y)-height(x-.5,y)),b=(height(x,y+.5)-height(x,y-.5)),m=a*a+b*b;if(m<.2)break;const s=Math.max(-.6/Math.sqrt(m),Math.min(.6/Math.sqrt(m),d/m));x-=a*s;y-=b*s;}
    const a=height(x+.4,y)-height(x-.4,y),b=height(x,y+.4)-height(x,y-.4),l=Math.hypot(a,b),z=height(x,y);
    if(l/.8>.9&&Math.abs(z-next)<.6)out.push({x,y,z,n:[-a/l,-b/l],size:(k%5===3?1.3:.65)+.35*hash(x0,y0,2400+k)});
    next+=1.9+.6*hash(x0,y0,2300+k);k++;
  }
  return out;
}

/** What a route adds to the scene: its holds and a cairn at the foot and the top, as rock records (rock-lod.js). */
export function routeStones(route,holds,height){
  const stones=holds.map(h=>({asset:HOLD,position_m:[h.x-h.n[0]*.04*h.size,h.y-h.n[1]*.04*h.size,h.z],yaw_deg:Math.atan2(h.n[1],h.n[0])*180/Math.PI,scale:[h.size,h.size,h.size],tint:[.86,.85,.81],moraine:true,hold:true}));
  const cairn=(x,y)=>{let z=height(x,y);[.62,.46,.34,.22].forEach((s,k)=>{const w=hash(x,y,2500+k);stones.push({asset:SPLIT,position_m:[x+(w-.5)*.12*s,y+(hash(x,y,2510+k)-.5)*.12*s,z-(k?.03:.08)],yaw_deg:w*360,scale:[s,s,s],tint:[.8,.79,.75],moraine:true,hold:true});z+=.5*s;});};
  const [x0,y0]=route.path[0],[x1,y1]=route.path.at(-1),a=route.path[Math.min(12,route.path.length-1)],b=route.path[Math.max(0,route.path.length-12)],unit=(u,v)=>{const l=Math.hypot(u,v)||1;return [u/l,v/l];};
  const out=unit(x0-a[0],y0-a[1]),on=unit(x1-b[0],y1-b[1]);
  cairn(x0+out[0]*3-out[1]*1.8,y0+out[1]*3+out[0]*1.8);cairn(x1+on[0]*2.5-on[1]*1.5,y1+on[1]*2.5+on[0]*1.5);
  return stones;
}

/** Look-up for the climb (wall.js `world.holds`): the holds within `reach` m of (x, y, z). */
export function holdFinder(holds,cell=6){
  const grid=new Map(),key=(i,j)=>i*65536+j;for(const h of holds){const k=key(Math.floor(h.x/cell),Math.floor(h.y/cell));if(!grid.has(k))grid.set(k,[]);grid.get(k).push(h);}
  return (x,y,z,reach)=>{const out=[],i0=Math.floor((x-reach)/cell),i1=Math.floor((x+reach)/cell),j0=Math.floor((y-reach)/cell),j1=Math.floor((y+reach)/cell);
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)for(const h of grid.get(key(i,j))??[])if(Math.hypot(h.x-x,h.y-y,h.z-z)<=reach)out.push(h);return out;};
}

/** A line of stones to run and jump along, from the open ground up to an outcrop: seven split blocks, low and close at the
 * start, taller and farther apart toward the rock, winding a little. Of sixteen headings the first whose whole line is
 * open and nearly level is taken; null where none is. Records are solid boulders (main.js). */
export function boulderRun(site,height,open){
  const {x,y}=site,h0=height(x,y),turn=hash(x,y,2600)*Math.PI*2;
  for(let k=0;k<16;k++){
    const a=turn+k*Math.PI/8,out=[];let d=6.2,ok=true;
    for(let i=6;i>=0&&ok;i--){
      const bend=Math.sin(i*.9+hash(x,y,2601)*6)*1.5,px=x+Math.cos(a)*d-Math.sin(a)*bend,py=y+Math.sin(a)*d+Math.cos(a)*bend,h=height(px,py);
      if(h==null||Math.abs(h-h0)>5||Math.hypot(height(px+2,py)-h,height(px,py+2)-h)>.8||!open(px,py)){ok=false;break;}
      const s=1.8+.2*i+.3*hash(px,py,2602),w=hash(px,py,2603);
      out.unshift({asset:SPLIT,position_m:[px,py,h-.12*s],yaw_deg:hash(px,py,2604)*360,scale:[s,s,s],tint:[.8+.12*w,.8+.11*w,.76+.1*w],moraine:true,run:true});
      d+=3.9+.26*i;
    }
    if(ok)return out;
  }
  return null;
}

/** The tops of solid stones he could land on, for the running leap from rock to rock (wall.js `world.tops`):
 * (x, y, reach) -> [{x, y, z}]. A top counts where there is room to stand and it is clear of the ground. */
export function rockTops(stones,hitTest,height,cell=10){
  const grid=new Map(),key=(i,j)=>i*65536+j;
  for(const s of stones){
    const [x,y,z]=s.position_m,r=s.scale[0];let best=null;
    // The middle first; a lopsided block may stand highest a little to one side.
    for(const [dx,dy] of [[0,0],[.25,0],[-.25,0],[0,.25],[0,-.25]]){const px=x+dx*r,py=y+dy*r,g=height(px,py),t=hitTest.floor(px,py,z+r*1.6,g);if(t!=null&&t>g+.7&&(!best||t>best.z+.15)&&!hitTest([px,py,t+.8],[px,py,t+1.4],.35))best={x:px,y:py,z:t};}
    if(best){const k=key(Math.floor(best.x/cell),Math.floor(best.y/cell));if(!grid.has(k))grid.set(k,[]);grid.get(k).push(best);}
  }
  return (x,y,reach)=>{const out=[];for(let i=Math.floor((x-reach)/cell);i<=Math.floor((x+reach)/cell);i++)for(let j=Math.floor((y-reach)/cell);j<=Math.floor((y+reach)/cell);j++)for(const t of grid.get(key(i,j))??[])if(Math.hypot(t.x-x,t.y-y)<=reach)out.push(t);return out;};
}
