/** A plain rider for a race line: steers freeride.js down it the way a careful player would, looking ahead and braking
 * for the corners. Used to record the valley's own ghost and to try the race headless. */
export function createRaceRider(line,{top_mps=12.5,grip_mps2=8,brake_mps2=3.5,lane=()=>0}={}){
  const bend=s=>{const a=line.at(s).heading,b=line.at(s+5).heading;return Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)))/5;};
  const pace=Array.from({length:Math.ceil(line.length)+1},(_,s)=>Math.min(top_mps,Math.sqrt(grip_mps2/Math.max(bend(s),1e-3))));
  for(let s=pace.length-2;s>=0;s--)pace[s]=Math.min(pace[s],Math.sqrt(pace[s+1]**2+2*brake_mps2));
  return (state,s)=>{
    const v=Math.hypot(state.vx,state.vy),a=line.at(s+3+v*.55,lane(s)),e=Math.atan2(a.y-state.y,a.x-state.x)-state.heading,off=Math.atan2(Math.sin(e),Math.cos(e));
    const want=pace[Math.min(pace.length-1,Math.max(0,Math.floor(s)))];
    return {steer:Math.max(-1,Math.min(1,-off*3)),push:v<want?1:0,brake:v>want+.4?Math.min(1,(v-want)/2):0,stick:[Math.cos(a.heading),Math.sin(a.heading)]};
  };
}
