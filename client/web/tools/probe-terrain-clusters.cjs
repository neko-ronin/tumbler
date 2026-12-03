/** Isolated GPU-driven draw fixture. Uses the published terrain raster through
 * a local web preview and the existing headed Chrome / Playwright setup.
 * Run from the repo root with NODE_PATH and, optionally, TUMBLER_REVIEW_URL.
 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const baseURL=process.env.TUMBLER_REVIEW_URL??'http://127.0.0.1:8178';
const output=process.env.REVIEW_OUT??'output/playwright/grass-optimization';

(async()=>{
 const browser=await chromium.launch({headless:false,channel:'chrome',args:['--use-angle=metal']});
 try{
  const page=await browser.newPage({viewport:{width:800,height:600}});
  await page.route('**/webgpu-cluster-fixture',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Tumbler terrain cluster fixture</title>'}));
  await page.goto(new URL('/webgpu-cluster-fixture',baseURL).href);
  const result=await page.evaluate(async()=>{
   const adapter=await navigator.gpu?.requestAdapter();
   if(!adapter)return {supported:false};
   const wantsTimestamps=adapter.features.has('timestamp-query');
   const errors=[];
   const device=await adapter.requestDevice({requiredFeatures:wantsTimestamps?['timestamp-query']:[]});
   device.addEventListener('uncapturederror',event=>errors.push(event.error.message));
   const {Matrix4,PerspectiveCamera,Frustum,WebGPUCoordinateSystem}=await import('/client/web/vendor/three.module.min.js');
   const source=await (await fetch('/client/web/data/viewer.json')).json();
   const meta=source.height_grids.far_field,[offsetX,offsetNorth]=meta.offset_xy_m,step=meta.quad_size_m,N=meta.resolution;
   const values=new Float32Array(await (await fetch('/'+meta.file)).arrayBuffer());
   if(values.length!==N*N)throw Error('Terrain dimensions mismatch');

   // 768 square cells from the central source grid. Each 8×4 patch has
   // 45 terrain samples, 64 grid triangles and one conservative AABB.
   const cols=8,rows=4,tileCols=96,tileRows=192,vertices=(cols+1)*(rows+1),count=tileCols*tileRows;
   const baseCol=Math.floor((N-tileCols*cols)/2),baseRow=Math.floor((N-tileRows*rows)/2);
   const bounds=new Float32Array(count*8),heights=new Float32Array(count*vertices);
   for(let id=0;id<count;id++){
    const c=baseCol+(id%tileCols)*cols,r=baseRow+Math.floor(id/tileCols)*rows;
    let min=Infinity,max=-Infinity;
    for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
     const h=values[(r+y)*N+c+x];
     heights[id*vertices+y*(cols+1)+x]=h;
     min=Math.min(min,h);max=Math.max(max,h);
    }
    bounds.set([offsetX+c*step,min,-offsetNorth-(r+rows)*step,0,
     offsetX+(c+cols)*step,max,-offsetNorth-r*step,0],id*8);
   }
   const indices=[];
   for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    const a=row*(cols+1)+col,b=a+1,c=a+cols+1,d=c+1;indices.push(a,b,d,a,d,c);
   }
   function buffer(size,usage,initial){
    const b=device.createBuffer({size:Math.ceil(size/4)*4,usage});
    if(initial)device.queue.writeBuffer(b,0,initial);
    return b;
   }
   const b=buffer(bounds.byteLength,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST,bounds);
   const h=buffer(heights.byteLength,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST,heights);
   const ids=buffer(count*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC);
   const indirect=buffer(20,GPUBufferUsage.STORAGE|GPUBufferUsage.INDIRECT|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC);
   const ix=buffer(indices.length*2,GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST,new Uint16Array(indices));
   const u=buffer(160,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST);
   const read=buffer(count*4+20,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST);
   const querySet=wantsTimestamps?device.createQuerySet({type:'timestamp',count:4}):null;
   const queryBuffer=querySet?buffer(32,GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC):null;
   const queryRead=querySet?buffer(32,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST):null;
   const common=`
    struct CullView { viewProjection:mat4x4f, planes:array<vec4f,6> };
    struct Aabb { low:vec4f, high:vec4f };
    @group(0) @binding(0) var<uniform> view:CullView;
    @group(0) @binding(1) var<storage,read> bounds:array<Aabb>;`;
   const cull=device.createShaderModule({code:common+`
    struct Draw { count:u32,instances:atomic<u32>,first:u32,base:i32,firstInstance:u32 };
    @group(0) @binding(2) var<storage,read_write> visible:array<u32>;
    @group(0) @binding(3) var<storage,read_write> draw:Draw;
    @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3u){
      if(id.x>=arrayLength(&bounds)){return;}
      let box=bounds[id.x];
      for(var i=0u;i<6u;i++){
        let plane=view.planes[i];
        let corner=select(box.low.xyz,box.high.xyz,plane.xyz>=vec3f(0.));
        if(dot(plane.xyz,corner)+plane.w<-.001){return;}
      }
      let slot=atomicAdd(&draw.instances,1u);
      visible[slot]=id.x;
    }`});
   const raster=device.createShaderModule({code:common+`
    @group(0) @binding(2) var<storage,read> visible:array<u32>;
    @group(0) @binding(3) var<storage,read> heights:array<f32>;
    struct Output { @builtin(position) p:vec4f, @location(0) height:f32 };
    @vertex fn vertex(@builtin(vertex_index) v:u32,@builtin(instance_index) i:u32)->Output{
      let id=visible[i];
      let box=bounds[id];
      let point=vec3f(box.low.x+f32(v%9u)*${step.toFixed(8)},heights[id*45u+v],box.high.z-f32(v/9u)*${step.toFixed(8)});
      return Output(view.viewProjection*vec4f(point,1.),point.y);
    }
    @fragment fn fragment(in:Output)->@location(0) vec4f{
     return vec4f(vec3f(.15,.32,.1)+in.height*.0002,1.);
    }`});
   const [compute,pipeline]=await Promise.all([
    device.createComputePipelineAsync({layout:'auto',compute:{module:cull,entryPoint:'main'}}),
    device.createRenderPipelineAsync({layout:'auto',vertex:{module:raster,entryPoint:'vertex'},
      fragment:{module:raster,entryPoint:'fragment',targets:[{format:'rgba8unorm'}]},
      primitive:{topology:'triangle-list'},depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'}}),
   ]);
   const bind=(pipeline,buffers)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))});
   const computeBind=bind(compute,[u,b,ids,indirect]),drawBind=bind(pipeline,[u,b,ids,h]);
   const size=[256,160];
   const target=device.createTexture({size,format:'rgba8unorm',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
   const pixels=buffer(size[0]*size[1]*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST);
   const depth=device.createTexture({size,format:'depth24plus',usage:GPUTextureUsage.RENDER_ATTACHMENT});
   const poses=[];
   const camera=new PerspectiveCamera(62,1.6,.5,8000);
   camera.coordinateSystem=WebGPUCoordinateSystem;camera.updateProjectionMatrix();
   for(const [eye,aim]of [[[600,55,245],[600,55,-1000]],[[0,410,1100],[0,68,-1200]],[[100,1500,1600],[-500,220,-1300]]]){
    camera.position.set(...eye);camera.lookAt(...aim);camera.updateMatrixWorld();
    const pv=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const planes=new Frustum().setFromProjectionMatrix(pv,WebGPUCoordinateSystem).planes;
    const constants=new Float32Array(40);constants.set(pv.elements);
    planes.forEach((p,i)=>constants.set([...p.normal.toArray(),p.constant],16+i*4));
    const cpu=[];
    for(let id=0;id<count;id++){
     const offset=id*8;
     if(planes.every((p,i)=>{
      const at=16+i*4,n=constants.subarray(at,at+4);
      return n[0]*bounds[offset+(n[0]>=0?4:0)]+n[1]*bounds[offset+(n[1]>=0?5:1)]+n[2]*bounds[offset+(n[2]>=0?6:2)]+n[3]>=-.001;
     }))cpu.push(id);
    }
    device.queue.writeBuffer(u,0,constants);device.queue.writeBuffer(indirect,0,new Uint32Array([indices.length,0,0,0,0]));
    const encoder=device.createCommandEncoder();
    const times=start=>querySet?{timestampWrites:{querySet,beginningOfPassWriteIndex:start,endOfPassWriteIndex:start+1}}:{};
    const pass=encoder.beginComputePass(times(0));
    pass.setPipeline(compute);pass.setBindGroup(0,computeBind);pass.dispatchWorkgroups(Math.ceil(count/64));pass.end();
    const draw=encoder.beginRenderPass({...times(2),colorAttachments:[{view:target.createView(),loadOp:'clear',clearValue:[0,0,0,0],storeOp:'store'}],
       depthStencilAttachment:{view:depth.createView(),depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'discard'}});
    draw.setPipeline(pipeline);draw.setBindGroup(0,drawBind);draw.setIndexBuffer(ix,'uint16');draw.drawIndexedIndirect(indirect,0);draw.end();
    encoder.copyBufferToBuffer(indirect,0,read,0,20);encoder.copyBufferToBuffer(ids,0,read,20,count*4);
    encoder.copyTextureToBuffer({texture:target},{buffer:pixels,bytesPerRow:size[0]*4},[...size,1]);
    if(querySet){encoder.resolveQuerySet(querySet,0,4,queryBuffer,0);encoder.copyBufferToBuffer(queryBuffer,0,queryRead,0,32);}
    device.queue.submit([encoder.finish()]);
    await Promise.all([read.mapAsync(GPUMapMode.READ),pixels.mapAsync(GPUMapMode.READ),queryRead?.mapAsync(GPUMapMode.READ)]);
    const raw=new Uint32Array(read.getMappedRange()),gpu=Array.from(raw.slice(5,5+raw[1])).sort((a,b)=>a-b);
    const frame=new Uint8Array(pixels.getMappedRange());
    let opaquePixels=0;for(let i=3;i<frame.length;i+=4)if(frame[i])opaquePixels++;
    let timesMs=null;
    if(queryRead){
      const q=new BigUint64Array(queryRead.getMappedRange());timesMs=[Number(q[1]-q[0])/1e6,Number(q[3]-q[2])/1e6];queryRead.unmap();
    }
    poses.push({eye,cpu:cpu.length,gpu:gpu.length,identical:cpu.length===gpu.length&&cpu.every((id,i)=>id===gpu[i]),triangles:gpu.length*64,opaquePixels,timesMs});
    read.unmap();pixels.unmap();
   }
   const info=adapter.info;
   device.destroy();
   return {supported:true,architecture:info?.architecture,sourceClusters:count,trianglesPerCluster:64,poses,errors};
  });
  if(result.supported)assert.ok(!result.errors.length&&result.poses.every(p=>p.identical&&p.opaquePixels>0),JSON.stringify(result));
  fs.mkdirSync(output,{recursive:true});
  fs.writeFileSync(path.join(output,'webgpu-clusters.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
 }finally{await Promise.race([browser.close(),new Promise(resolve=>setTimeout(resolve,1500))]);}
})().then(()=>process.exit(0),error=>{console.error(error);process.exit(1);});
