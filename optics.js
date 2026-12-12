import * as T from 'three'
import {length as loopLength} from './forms.js'

// A linear scene buffer and a pyramid of filtered highlights. The main
// image is never blurred or sampled from the low-resolution glow chain.
export function makeOptics(renderer,cars){
 const gl=renderer.getContext()
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const type=hdr?T.HalfFloatType:T.UnsignedByteType
 const compact=matchMedia('(pointer:coarse)').matches
 const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES)
 // Floating point with reversed Z keeps the glass and its trim separable
 // at the far end of the train, even with the cabin's very close near plane.
 const reversed=renderer.capabilities.reversedDepthBuffer
 const format=reversed?gl.DEPTH_COMPONENT32F:gl.DEPTH_COMPONENT24
 const depthSamples=gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)
 const depth=new T.DepthTexture(1,1,reversed?T.FloatType:T.UnsignedIntType)
 const msaa=Math.max(0,...Array.from(samples||[]).filter(n=>n<=4&&depthSamples.includes(n)))
 const target=new T.WebGLRenderTarget(1,1,{type,depthTexture:depth,samples:msaa})
 const image=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 let history=image(),next=image(),usable=false
 const prevCars=cars.map(()=>new T.Matrix4())
 const prevCamera=new T.Matrix4()
 let previousX=0
 const motion={
   zMap:{value:depth},past:{value:null},valid:{value:false},
   unproject:{value:new T.Matrix4()},projectLast:{value:new T.Matrix4()},
   toCar:{value:cars.map(()=>new T.Matrix4())},carLast:{value:prevCars}
 }
 const haze=[3,6,12,24].map(()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false}))
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3))
 const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={...motion,view:{value:target.texture},inputMap:{value:null},px:{value:new T.Vector2()},
   seedPass:{value:false},dusk:{value:0},sharp:{value:0},
   glow0:{value:haze[0].texture},glow1:{value:haze[1].texture},glow2:{value:haze[2].texture},glow3:{value:haze[3].texture}}
 function pass(fragmentShader){
   return new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms,
     vertexShader:`varying vec2 uvp;void main(){uvp=.5+.5*position.xy;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader})
 }
 const down=pass(`
   varying vec2 uvp;
   uniform sampler2D inputMap;
   uniform bool seedPass;
   uniform vec2 px;
   vec3 tap(vec2 d){
     vec3 value=texture2D(inputMap,uvp+d*px).rgb;
     float l=dot(value,vec3(.245,.673,.082));
     return seedPass?min(value,vec3(3.))*smoothstep(.50,1.31,l):value;
   }
   void main(){
     vec3 color=4.*tap(vec2(0.));
     color+=tap(vec2(1,1))+tap(vec2(-1,-1))+tap(vec2(1,-1))+tap(vec2(-1,1));
     color+=tap(vec2(1.65,0))+tap(vec2(-1.65,0))+tap(vec2(0,1.65))+tap(vec2(0,-1.65));
     gl_FragColor=vec4(color/12.,1.);
   }
 `)
 const grade=pass(`
   varying vec2 uvp;
   uniform sampler2D view,glow0,glow1,glow2,glow3;
   uniform vec2 px;
   uniform float sharp,dusk;
   uniform sampler2D zMap,past;
   uniform mat4 unproject,projectLast,toCar[3],carLast[3];
   uniform bool valid;
   // Reconstruct relative to this camera. The transforms already include
   // the current camera pose in double precision on the CPU. A kilometre
   // of world translation must not quantize a nearby carriage or desk.
   vec4 motionAt(float z){
     #ifdef USE_REVERSED_DEPTH_BUFFER
       vec4 point=unproject*vec4(uvp*2.-1.,z,1.);
     #else
       vec4 point=unproject*vec4(uvp*2.-1.,2.*z-1.,1.);
     #endif
     point/=max(.00001,point.w);
     vec4 prior=projectLast*point;
     if(-point.z<170.){
       for(int i=0;i<3;++i){
         vec4 local=toCar[i]*point;
         if(abs(local.x)<8.23&&abs(local.z)<1.55&&local.y>-.04&&local.y<5.18){
           prior=carLast[i]*local;
           break;
         }
       }
     }
     vec2 offset=prior.xy/max(prior.w,.001)*.5+.5-uvp;
     return vec4(offset, .084*log2(1.+max(.0,prior.w)), .084*log2(1.-point.z));
   }
   // A short exposure only along the projected travel of this surface.
   // Reject samples from a different depth layer at window and train edges.
   vec3 shutter(vec3 centre, vec2 velocity, float z, float travel, float distanceTag){
     #ifdef USE_REVERSED_DEPTH_BUFFER
       float clearance=z,order=-1.;
     #else
       float clearance=1.-z,order=1.;
     #endif
     if(travel<.82||!valid||clearance<=0.)return centre;
     float nearSweep=(1.-smoothstep(.32,.481,distanceTag))*smoothstep(3.,11.,travel);
     float radius=mix(1.34,.71,smoothstep(.29,.54,distanceTag))+.70*nearSweep;
     // Fast foreground objects (fence posts, seat backs) can cross more
     // than their own width in one frame. Extend the exposure gradually
     // using extra taps only for those pixels. Never widen static details.
     float fast=nearSweep*smoothstep(7.,26.,travel);
     vec2 extent=velocity*min(.249+.123*nearSweep+.071*fast,
         (3.*radius+5.*fast)*clamp(.00115/px.y,1.,1.58)/travel);
     vec3 sum=centre;
     float total=1.;
     float tol=max(.0000012,clearance*.095);
     for(int i=1;i<=6;i++){
       float reach=3.+3.*fast;
       float coverage=clamp(reach+1.-float(i),0.,1.);
       if(coverage<=0.)break;
       float u=min(1.,float(i)/reach);
       vec2 stepUV=extent*u;
       float tap=coverage*(1.-.282*u);
       vec2 c1=uvp-stepUV,c2=uvp+stepUV;
       float dz1=order*(texture2D(zMap,c1).r-z);
       float dz2=order*(texture2D(zMap,c2).r-z);
       // Thin posts briefly reveal background on both sides during
       // the exposure. Never bleed across a nearer, occluding surface.
       float thin=(.24+.62*nearSweep)*smoothstep(2.4,6.,travel)*smoothstep(tol,2.5*tol,min(dz1,dz2));
       float reveal=.64*fast;
       float k1=tap*max(thin,mix(1.,dz1>0.?reveal:0.,smoothstep(tol,2.5*tol,abs(dz1))));
       float k2=tap*max(thin,mix(1.,dz2>0.?reveal:0.,smoothstep(tol,2.5*tol,abs(dz2))));
       sum+=k1*texture2D(view,c1).rgb+k2*texture2D(view,c2).rgb;
       total+=k1+k2;
     }
     return mix(centre,sum/total,smoothstep(.82,2.9,travel));
   }
   vec4 resolveMotion(vec3 now,float contrast,vec4 reprojection,float speed){
     float depthTag=reprojection.w;
     vec2 coord=uvp+reprojection.xy;
     if(!valid||any(greaterThan(abs(coord-.5),vec2(.4999))))return vec4(now,depthTag);
     vec4 old=texture2D(past,coord);
     // Reject an interpolated depth at a foreground/background boundary.
     float nearest=texelFetch(past,ivec2(coord*vec2(textureSize(past,0))),0).a;
     float occlusion=max(abs(nearest-reprojection.z),.55*abs(old.a-reprojection.z));
     float confidence=(1.-smoothstep(.0033,.015,occlusion))*(1.-smoothstep(10.,34.,speed));
     vec3 residual=old.rgb-now;
     float gap=max(max(abs(residual.r),abs(residual.g)),abs(residual.b));
     float edge=smoothstep(.014,.23,contrast);
     float cap=.048+.154*edge;
     float weight=mix(.64,.76,edge)*(1.-.40*smoothstep(1.,6.,speed))*confidence*(1.-smoothstep(.16,.35,gap));
     vec3 resolved=now+clamp(residual,-cap,cap)*weight;
     // A subpixel leaf can change which layer wins the MSAA depth resolve.
     // Allow history only within the current neighbourhood of visible colours, and
     // release it as soon as the silhouette starts crossing whole pixels.
     if(speed<1.1&&gap>.028){
       vec3 a=texture2D(view,uvp+vec2(px.x,0.)).rgb;
       vec3 b=texture2D(view,uvp-vec2(px.x,0.)).rgb;
       vec3 c=texture2D(view,uvp+vec2(0.,px.y)).rgb;
       vec3 d=texture2D(view,uvp-vec2(0.,px.y)).rgb;
       vec3 low=min(min(a,b),min(c,d)),high=max(max(a,b),max(c,d));
       vec3 diagA=texture2D(view,uvp+px).rgb,diagB=texture2D(view,uvp-px).rgb;
       vec3 diagC=texture2D(view,uvp+vec2(px.x,-px.y)).rgb,diagD=texture2D(view,uvp-vec2(px.x,-px.y)).rgb;
       low=min(low,min(min(diagA,diagB),min(diagC,diagD)));
       high=max(high,max(max(diagA,diagB),max(diagC,diagD)));
       float edgeRange=smoothstep(.022,.13,length(high-low));
       vec3 lo=sRGBTransferOETF(vec4(low,1.)).rgb;
       vec3 hi=sRGBTransferOETF(vec4(high,1.)).rgb;
       vec3 stable=clamp(old.rgb,min(now,lo),max(now,hi));
       float coverage=(1.-smoothstep(.28,1.1,speed))*edgeRange*smoothstep(.028,.084,gap);
       resolved=mix(resolved,mix(now,stable,.73),coverage);
     }
     return vec4(resolved,depthTag);
   }
   vec3 spread(sampler2D g,vec2 w){
     vec2 r=vec2(w.x,-w.y);
     return .25*(texture2D(g,uvp+w).rgb+texture2D(g,uvp-w).rgb+texture2D(g,uvp+r).rgb+texture2D(g,uvp-r).rgb);
   }
   void main(){
     vec3 base=texture2D(view,uvp).rgb;
     vec3 vicinity=spread(view,px*.87);
     vec3 delta=base-vicinity;
     float contrast=length(delta);
     float detail=1.-.75*smoothstep(.18,.55,contrast);
     float z=texture2D(zMap,uvp).r;
     vec4 reprojection=motionAt(z);
     float travel=valid?length(reprojection.xy/px):0.;
     base=shutter(base,reprojection.xy,z,travel,reprojection.w);
     float moving=smoothstep(.16,1.6,travel);
     // A single changing MSAA sample at a silhouette must not turn into
     // a dark outline. Limit sharpening to the available light and retain
     // a little of the neighbouring coverage on unresolved, high contrast edges.
     float boundary=smoothstep(.058,.23,contrast);
     vec3 boost=sharp*detail*clamp(delta,vec3(-.042),vec3(.065));
     base+=(1.-moving)*mix(max(boost,-.075*base),-.19*clamp(delta,vec3(-.24),vec3(.24)),boundary);
     vec3 glow=.058*spread(glow0,px*2.1)+.054*spread(glow1,px*4.3)
              +.072*spread(glow2,px*8.)+.084*spread(glow3,px*17.);
     base+=.84*glow*mix(vec3(1.,.968,.838),vec3(1.,.762,.618),dusk);
     // A soft shoulder rolls bright edges off to paper white without grey skies.
     base=max(base,vec3(0.));
     vec3 mapped=min(base,vec3(.692))+.308*(1.-exp(-max(vec3(0.),base-.692)/.308));
     mapped+=vec3(.0027,.004,.008)*max(0.,1.-2.*mapped.g);
     vec3 rgb=sRGBTransferOETF(vec4(mapped,1.)).rgb;
     gl_FragColor=resolveMotion(rgb,contrast,reprojection,travel);
   }
 `)
 // Only the close-up uses this small background buffer. Foreground
 // samples are rejected before filtering, so numerals do not leak into
 // the bokeh behind the case.
 const blurX=image(),blurY=image(),outgoing=image()
 let fading=false,fadeStart
 Object.assign(uniforms,{focalTag:{value:0},backgroundMap:{value:null},axis:{value:new T.Vector2()},
   previousShot:{value:null},fade:{value:0}})
 const defocus=pass(`
   varying vec2 uvp;
   uniform sampler2D inputMap;
   uniform float focalTag;
   uniform vec2 axis;
   void main(){
     vec4 sum=vec4(0.);float weights=0.;
     for(int i=-5;i<=5;i++){
       float x=float(i);
       vec4 source=texture2D(inputMap,uvp+x*axis);
       float w=exp(-x*x*.117)*smoothstep(focalTag+.012,focalTag+.035,source.a);
       sum+=source*w;weights+=w;
     }
     gl_FragColor=sum/max(weights,.00001);
   }`)
 const show=pass(`
   varying vec2 uvp;
   uniform sampler2D inputMap;
   uniform float focalTag;
   uniform sampler2D backgroundMap;
   uniform sampler2D previousShot;
   uniform float fade;
   void main(){
     vec4 pixel=texture2D(inputMap,uvp);
     if(focalTag>0.&&pixel.a>focalTag+.016){
       vec4 bokeh=texture2D(backgroundMap,uvp);
       float blur=smoothstep(focalTag+.016,focalTag+.089,pixel.a);
       pixel.rgb=mix(pixel.rgb,bokeh.rgb,blur*smoothstep(.10,.21,bokeh.a));
     }
     if(fade>0.)pixel.rgb=mix(pixel.rgb,texture2D(previousShot,uvp).rgb,fade);
     gl_FragColor=vec4(pixel.rgb,1.);
   }
 `)
 const quad=new T.Mesh(geometry,down)
 quad.frustumCulled=false
 // Both transforms stay at identity for all full-screen passes.
 quad.matrixWorldAutoUpdate=camera.matrixWorldAutoUpdate=false
 const size=new T.Vector2()
 function present(dest=null){
   let opacity=0
   if(fading){
     const now=performance.now()
     fadeStart??=now
     opacity=1-T.MathUtils.smoothstep(now-fadeStart,0,380)
     if(!opacity)fading=false
   }
   uniforms.fade.value=opacity
   uniforms.previousShot.value=fading?outgoing.texture:null
   quad.material=show
   uniforms.inputMap.value=history.texture
   renderer.setRenderTarget(dest)
   renderer.render(quad,camera)
 }
 function draw(scene,cam,dusk,focus=0){

   renderer.getDrawingBufferSize(size)
   const w=size.x,h=size.y
   if(target.width!==w||target.height!==h){
     usable=false
     target.setSize(w,h)
     history.setSize(w,h)
     next.setSize(w,h)
     for(let k=0;k<haze.length;k++){
       const div=3<<k
       haze[k].setSize(Math.ceil(w/div),Math.ceil(h/div))
     }
   }
   renderer.setRenderTarget(target)
   renderer.render(scene,cam)
   let src=target
   quad.material=down
   for(let k=0;k<4;k++){
     const dest=haze[k]
     uniforms.inputMap.value=src.texture
     uniforms.px.value.set(1/src.width,1/src.height)
     uniforms.seedPass.value=k===0
     renderer.setRenderTarget(dest)
     renderer.render(quad,camera)
     src=dest
   }
   quad.material=grade
   uniforms.px.value.set(1/w,1/h)
   uniforms.sharp.value=compact?.26:.37
   uniforms.dusk.value=dusk
   motion.valid.value=usable
   motion.past.value=history.texture
   motion.unproject.value.copy(cam.projectionMatrixInverse)
   // A wrap is a change of coordinates, not a 2304 m camera move. Match the
   // previous tile for static objects. Cars have their own local transforms.
   const toPrevious=motion.projectLast.value.copy(cam.matrixWorld)
   toPrevious.elements[12]+=loopLength*Math.round((previousX-cam.position.x)/loopLength)
   toPrevious.premultiply(prevCamera)
   previousX=cam.position.x
   cars.forEach((car,i)=>motion.toCar.value[i].copy(car.matrixWorld).invert().multiply(cam.matrixWorld))
   renderer.setRenderTarget(next)
   renderer.render(quad,camera)
   prevCamera.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
   cars.forEach((car,i)=>prevCars[i].multiplyMatrices(prevCamera,car.matrixWorld))
   ;[history,next]=[next,history]
   uniforms.focalTag.value=focus ? .084*Math.log2(1+focus) : 0
   if(focus){
     const dx=Math.ceil(w/3),dy=Math.ceil(h/3)
     quad.material=defocus
     if(blurX.width!==dx||blurX.height!==dy){blurX.setSize(dx,dy);blurY.setSize(dx,dy)}
     uniforms.inputMap.value=history.texture
     uniforms.axis.value.set(.00183*h/w,0)
     renderer.setRenderTarget(blurX)
     renderer.render(quad,camera)
     uniforms.inputMap.value=blurX.texture
     uniforms.axis.value.set(0,.00183)
     renderer.setRenderTarget(blurY)
     renderer.render(quad,camera)
     uniforms.backgroundMap.value=blurY.texture
   }
   usable=true
   present()
 }
 draw.reset=()=>{usable=fading=false}
 // Keep the graded outgoing shot on the GPU. Copying a WebGL canvas
 // into a 2D canvas at every cut forces a readback on some browsers.
 draw.dissolve=()=>{
   if(!usable)return
   fading=false
   outgoing.setSize(history.width,history.height)
   present(outgoing)
   renderer.setRenderTarget(null)
   usable=false
   fading=true
   fadeStart=undefined
 }
 draw.finishTransition=()=>{if(fading&&usable)present()}
 draw.prepare=(scene,cam)=>{
   // Match the linear offscreen pass when compiling, not the sRGB canvas.
   renderer.setRenderTarget(target)
   try{renderer.render(scene,cam)}
   finally{renderer.setRenderTarget(null)}
 }
 return draw
}
