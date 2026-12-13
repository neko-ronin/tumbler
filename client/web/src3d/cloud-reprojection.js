/** Cloud reprojection: march a quarter of the cloud pixels each frame and carry the rest forward (clouds.js).
 * The cloud target is drawn at half the screen's size. In this mode the volumes are marched into a target half that
 * size again, each of its pixels standing in for one pixel of every 2x2 block: which one cycles through ORDER, so
 * each pixel is marched afresh every fourth frame. The projection is shifted so that pixel sees exactly the ray the
 * half-size pixel would, with the same jitter, depth lookup and samples.
 * `resolve` builds the half-size picture: the fresh pixels as marched; the others from last frame's picture, found
 * where the cloud seen through them was then (by the cloud's own distance, written by the march). History is not
 * used where it is off screen, where terrain now stands in front of the cloud it shows, or where the terrain that cut
 * the cloud then has moved away; there the fresh neighbours are interpolated instead. While the view moves, history
 * is also held within the range of its fresh neighbours, which stops a cloud's edge from trailing. A still view gets
 * each pixel's own last march back unchanged.
 */
import * as T from '../vendor/three.module.min.js';

// Which pixel of each 2x2 block a frame marches: diagonals first, so two frames already cover both diagonals.
export const REPROJECT_ORDER=[[0,0],[1,1],[1,0],[0,1]];
// A frame whose eye moved farther than this marches every pixel instead (teleports, view switches).
export const REPROJECT_JUMP_M=150;
// Terrain distance for open sky, in both the march's record and the resolve's test (half floats end at 65,504).
export const REPROJECT_SKY_M=60000;

/** The shift (NDC) that makes pixel (i, j) of a w x h target see the centre of pixel (2i+ox, 2j+oy) of a 2w x 2h one. */
export function phaseShift([ox,oy],w,h){return [(.5-ox)/w,(.5-oy)/h];}

/** Copy `source` into `target` with its picture shifted by (dx, dy) in NDC: clip x gains dx times clip w. */
export function shiftProjection(source,target,dx,dy){
  target.copy(source);const e=target.elements;
  for(let c=0;c<4;c++){e[c*4]+=dx*e[c*4+3];e[c*4+1]+=dy*e[c*4+3];}
  return target;
}

export function createCloudResolve(){
  const uniforms={uLowColor:{value:null},uLowDepth:{value:null},uHistColor:{value:null},uHistDepth:{value:null},uDepth:{value:null},
    uPhase:{value:new T.Vector2()},uSize:{value:new T.Vector2()},uNearFar:{value:new T.Vector2()},
    uProjectionInverse:{value:new T.Matrix4()},uRotation:{value:new T.Matrix3()},uPrevious:{value:new T.Matrix4()},uMoved:{value:new T.Vector3()},uForward:{value:new T.Vector3()}};
  const material=new T.ShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,uniforms,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`precision highp float;
      uniform sampler2D uLowColor,uLowDepth,uHistColor,uHistDepth,uDepth;uniform vec2 uPhase,uSize,uNearFar;
      uniform mat4 uProjectionInverse,uPrevious;uniform mat3 uRotation;uniform vec3 uMoved,uForward;
      layout(location=0) out vec4 outColor;layout(location=1) out vec4 outDepth;
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy),q=p/2,low=textureSize(uLowColor,0);
        vec4 c=texelFetch(uLowColor,q,0),z=texelFetch(uLowDepth,q,0);
        // Marched this frame.
        if(p-q*2==ivec2(uPhase)){outColor=c;outDepth=z;return;}
        vec2 uv=(vec2(p)+.5)/uSize;
        // The fresh neighbours (3x3 of the quarter target): their range, and their cloud distance weighted by cover.
        vec4 lo=vec4(1e9),hi=vec4(-1e9);float distance=0.,cover=0.;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
          ivec2 k=clamp(q+ivec2(i,j),ivec2(0),low-1);vec4 s=texelFetch(uLowColor,k,0),d=texelFetch(uLowDepth,k,0);
          lo=min(lo,s);hi=max(hi,s);distance+=d.r;cover+=d.a;
        }
        vec4 near=texture(uHistDepth,uv);
        // Cloud distance along this pixel's ray: the fresh neighbours', else last frame's here, else far sky.
        float along=cover>.01?distance/cover:near.a>.01?near.r/near.a:20000.;
        // No translation in any matrix: with a 0.15 m near plane, a world-space unprojection loses tenths of a pixel
        // in float32 and the error compounds as history is carried. The ray comes from the projection and rotation
        // alone (unprojected at the near plane, where nothing cancels); last frame's view takes the eye's own move.
        vec4 v=uProjectionInverse*vec4(uv*2.-1.,-1.,1.);vec3 ray=normalize(uRotation*(v.xyz/v.w));
        vec4 then=uPrevious*vec4(ray*along+uMoved,1.);vec2 back=then.xy/then.w*.5+.5;
        // The terrain this ray meets now, in metres along it (as the march computes it).
        float depth=texture(uDepth,uv).r,view=uNearFar.x*uNearFar.y/(uNearFar.y-depth*(uNearFar.y-uNearFar.x));
        float ground=depth>=.9999998?${REPROJECT_SKY_M}.:min(${REPROJECT_SKY_M}.,view/max(.001,dot(ray,uForward)));
        bool valid=then.w>0.&&all(greaterThanEqual(back,vec2(0.)))&&all(lessThanEqual(back,vec2(1.)));
        vec4 h=texture(uHistColor,back),hz=texture(uHistDepth,back);
        if(valid&&hz.a>.01){
          float cloud=hz.r/hz.a,cut=hz.g/hz.a;
          // Terrain now in front of the cloud it shows, or the terrain that cut it then has moved away.
          if(cloud>ground*1.02+30.||cut<ground*.95-30.)valid=false;
        }
        if(!valid){outColor=texture(uLowColor,uv);outDepth=texture(uLowDepth,uv);return;}
        // Moving: hold history within what the fresh neighbours span, so a cloud's edge cannot trail.
        if(length((back-uv)*uSize)>.25)h=clamp(h,lo,hi);
        outColor=h;outDepth=hz;
      }`});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  quad.frustumCulled=false;scene.add(quad);
  return {uniforms,render(renderer,target){renderer.setRenderTarget(target);renderer.render(scene,camera);},
    dispose(){quad.geometry.dispose();material.dispose();}};
}
