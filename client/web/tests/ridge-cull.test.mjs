import test from 'node:test';
import assert from 'node:assert/strict';
import {createRidgeCull} from '../src3d/ridge-cull.js';
import {HeightGrid} from '../src3d/heights.js';

// A 32 m grid, flat at 0 m, with a 200 m wall running north-south at x = 0.
function grid(){
  const resolution=129,quad=32,offset=-2048,values=new Float32Array(resolution*resolution);
  for(let r=0;r<resolution;r++)for(let c=0;c<resolution;c++)values[r*resolution+c]=Math.abs(offset+c*quad)<=64?200:0;
  return {values,resolution,quad,offsetX:offset,offsetY:offset};
}

test('a wall hides what is behind it from the ground, not from above it', () => {
  const {hidden}=createRidgeCull(grid());
  const walker={x:-1000,y:2,z:0},pilot={x:-1000,y:600,z:0};
  assert.equal(hidden(walker,1000,30,0),true,'a tree 1 km behind the wall');
  assert.equal(hidden(pilot,1000,30,0),false,'seen over the wall from 600 m');
  assert.equal(hidden(walker,-500,30,0),false,'a tree on the walker\'s own side');
});

test('cautious mode needs the ground well above the sight line; on foot, touching it is enough', () => {
  // A 10 m bank: the walker's line to a 6 m tree top runs about 4 m above the ground there.
  const g=grid();
  for(let r=0;r<g.resolution;r++)for(let c=0;c<g.resolution;c++){const x=g.offsetX+c*g.quad;g.values[r*g.resolution+c]=Math.abs(x)<=64?10:0;}
  const {hidden}=createRidgeCull(g),walker={x:-1000,y:2,z:0};
  assert.equal(hidden(walker,1000,6,0,false),false);
  assert.equal(hidden(walker,1000,6,0,true),true);
});

test('walking sees a foreground ridge between coarse samples and keeps a batch with an exposed flank',()=>{
  const coarse=grid();coarse.values.fill(0);
  const eye={x:0,y:2,z:0},centre={x:230,y:10,z:0};
  const wall=(x,y)=>x>=24&&x<=44&&y<8?25:0;
  const near={quad:8,sample:wall};
  const lookup=createRidgeCull(coarse,near);
  assert.equal(lookup.hidden(eye,centre.x,40,centre.z),false);
  assert.equal(lookup.hiddenWalking(eye,centre,30),true);
  near.sample=(x,y)=>y<2?wall(x,y):0;
  assert.equal(lookup.hiddenWalking(eye,centre,30),false);
  assert.equal(lookup.hiddenWalking({...eye,y:80},centre,30),false);
});

test('walking height bounds skip clear rays and preserve the fine-terrain checks at the map edge',()=>{
  const coarse=grid();coarse.values.fill(0);
  const near=new HeightGrid({values:new Float32Array(65*65),resolution:65,quad_size_m:8,offset_xy_m:[-256,-256]});
  for(let row=0;row<65;row++)for(let col=35;col<=37;col++)near.values[row*65+col]=25;
  const sample=near.sample.bind(near);
  let reads=0;
  near.sample=(x,y)=>{reads++;return sample(x,y);};
  const fast=createRidgeCull(coarse,near),reference=createRidgeCull(coarse,{quad:8,sample});
  const target={x:230,y:10,z:0};
  assert.equal(fast.hiddenWalking({x:0,y:80,z:0},target,30),false);
  assert.equal(reads,0);
  for(const x of [-300,-260,-64,0,253,300])for(const y of [2,24,55])for(const z of [-263,-64,0,63,258]){
    const eye={x,y,z};
    assert.equal(fast.hiddenWalking(eye,target,30),reference.hiddenWalking(eye,target,30));
  }
  assert.ok(reads>0);
});

test('skipping a clear run retains nearest-sample ridge decisions at block and map edges', () => {
  const g=grid(),{values,resolution,quad,offsetX,offsetY}=g;
  for(let r=0;r<resolution;r++)for(let c=0;c<resolution;c++)
    if(c%31===0||r%37===0)values[r*resolution+c]=((c*17+r*29)%7)*70;
  const {hidden}=createRidgeCull(g);
  const top=Math.max(...values),step=quad*1.5,skip=Math.ceil(64/step);
  // Reference the original ordered ray march, including its outside-grid and
  // above-world early exits. The grid has a partial block on both far edges.
  function march(eye,x,y,z,aggressive){
    const dx=x-eye.x,dn=eye.z-z,distance=Math.hypot(dx,dn);
    if(distance<step*4)return false;
    const steps=Math.ceil(distance/step);
    for(let s=skip;s<=steps-skip;s++){
      const t=s/steps,ray=eye.y+(y-eye.y)*t+(aggressive?0:12);
      if(ray>top)return false;
      const c=Math.round((eye.x+dx*t-offsetX)/quad),r=Math.round((-eye.z+dn*t-offsetY)/quad);
      if(c>=0&&r>=0&&c<resolution&&r<resolution&&values[r*resolution+c]>ray)return true;
    }
    return false;
  }
  const points=[-2416,-2016,-48,48,1984,2048,2480];
  for(const x of points)for(const z of points)for(const targetX of points)for(const targetZ of points)
    for(const [y,targetY] of [[2,30],[390,30],[30,390],[420,430],[430,2]])for(const aggressive of [false,true]){
      const eye={x,y,z};
      assert.equal(hidden(eye,targetX,targetY,targetZ,aggressive),march(eye,targetX,targetY,targetZ,aggressive));
    }
});
