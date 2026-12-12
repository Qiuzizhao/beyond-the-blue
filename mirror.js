import * as T from 'three'

// Render a reflected camera below the water. An oblique near plane trims
// everything below the mean waterline before the wave shader distorts the UVs.
export function makeMirror(scene,renderer,sea){
 const mirror=new T.PerspectiveCamera()
 const reversed=renderer.capabilities.reversedDepthBuffer
 mirror._reversedDepth=reversed
 const tex=new T.WebGLRenderTarget(4,4,{type:T.UnsignedByteType,depthBuffer:true,
   samples:matchMedia('(pointer:coarse)').matches?0:Math.min(4,renderer.capabilities.maxSamples),
   // A ripple can span several texels of the reflected scene. Generate
   // the pyramid *after* resolving MSAA so coverage and colour filter together.
   generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
   resolveDepthBuffer:false})
 const bias=new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1)
 const matrix=new T.Matrix4(),dir=new T.Vector3(),clip=new T.Plane(),p=new T.Vector4(),q=new T.Vector4()
 const noMirror=[sea.sky,sea.ocean]
 const size=new T.Vector2(),clear=new T.Color()
 sea.setReflection(tex.texture,matrix)
 return (camera)=>{
   renderer.getDrawingBufferSize(size)
   const scale=Math.min(.94,2304/size.x,1600/size.y)
   const width=Math.round(size.x*scale),height=Math.round(size.y*scale)
   if(tex.width!==width||tex.height!==height){
     tex.setSize(width,height)
     sea.setReflection(tex.texture,matrix)
   }
   mirror.position.copy(camera.position);mirror.position.y*=-1
   camera.getWorldDirection(dir)
   dir.y*=-1
   mirror.up.copy(camera.up);mirror.up.y*=-1
   mirror.lookAt(dir.add(mirror.position));mirror.updateMatrixWorld()
   const proj=mirror.projectionMatrix.copy(camera.projectionMatrix),e=proj.elements
   matrix.copy(bias).multiply(proj).multiply(mirror.matrixWorldInverse)
   clip.setComponents(0,1,0,-.012).applyMatrix4(mirror.matrixWorldInverse)
   p.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant)
   // Oblique clipping maps the water to the near face of the clip volume.
   // Z spans [-w,w] normally and [w,0] on a reversed depth buffer.
   const farZ=reversed?0:1,nearZ=reversed?1:-1
   q.set((Math.sign(p.x)+e[8])/e[0],(Math.sign(p.y)+e[9])/e[5],-1,(farZ+e[10])/e[14])
   p.multiplyScalar((farZ-nearZ)/p.dot(q))
   e[2]=p.x;e[6]=p.y;e[10]=p.z-nearZ;e[14]=p.w
   mirror.projectionMatrixInverse.copy(proj).invert()
   const bg=scene.background,alpha=renderer.getClearAlpha()
   renderer.getClearColor(clear)
   noMirror.forEach(o=>o.visible=false)
   scene.background=null
   renderer.setClearColor(0,0)
   renderer.setRenderTarget(tex)
   renderer.render(scene,mirror)
   renderer.setRenderTarget(null);renderer.setClearColor(clear,alpha)
   scene.background=bg
   noMirror.forEach(o=>o.visible=true)
 }
}
