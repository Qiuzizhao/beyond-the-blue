import {length as loop} from './forms.js'

// A small height field for free flight, built from the same indexed terrain
// as the visible shore. Leave space over the rocks, while preserving access
// to the water, streets, and the space under the viaduct.
function surface(geometry,count){
 const points=geometry.attributes.position,index=geometry.index.array
 if(!geometry.boundingBox)geometry.computeBoundingBox()
 const {min,max}=geometry.boundingBox
 const slope=.72,pad=Math.ceil((max.y+6)/slope)
 const x0=Math.floor(min.x)-pad,z0=Math.floor(min.z)-pad
 const w=Math.ceil(max.x)+pad-x0+1,h=Math.ceil(max.z)+pad-z0+1
 const heights=new Float32Array(w*h)
 for(let i=0;i<count;i+=3){
   const a=index[i],b=index[i+1],c=index[i+2]
   const y=Math.max(points.getY(a),points.getY(b),points.getY(c))+1.18
   if(y<=0)continue
   const xa=points.getX(a),xb=points.getX(b),xc=points.getX(c)
   const za=points.getZ(a),zb=points.getZ(b),zc=points.getZ(c)
   const lo=Math.floor(Math.min(xa,xb,xc))-x0,hi=Math.ceil(Math.max(xa,xb,xc))-x0
   const top=Math.ceil(Math.max(za,zb,zc))-z0
   for(let z=Math.floor(Math.min(za,zb,zc))-z0;z<=top;z++)
     for(let j=z*w+lo;j<=z*w+hi;j++)heights[j]=Math.max(heights[j],y)
 }
 // Limit the approach slope from all four directions before interpolation.
 for(const step of [1,-1]){
   for(let z=step>0?1:h-2;z>0&&z<h-1;z+=step)
    for(let x=step>0?1:w-2;x>0&&x<w-1;x+=step){
      const i=z*w+x
      heights[i]=Math.max(heights[i],heights[i-step]-slope,heights[i-step*w]-slope)
    }
 }
 return (x,z)=>{
   x-=x0;z-=z0
   if(x<0||z<0||x>=w-1||z>=h-1)return 0
   const a=Math.floor(x),b=Math.floor(z),i=b*w+a,u=x-a,v=z-b
   return (1-v)*((1-u)*heights[i]+u*heights[i+1])+v*((1-u)*heights[i+w]+u*heights[i+w+1])
 }
}
export function shoreClearance(scene){
 const planes=[],cache=new Map()
 scene.updateMatrixWorld(true)
 scene.traverse(mesh=>{
   const count=mesh.userData.shoreIndices
   if(!count)return
   const geo=mesh.geometry
   if(!cache.has(geo))cache.set(geo,surface(geo,count))
   const p=mesh.matrixWorld.elements
   planes.push({x:p[12],z:p[14],sample:cache.get(geo)})
 })
 return position=>{
   let y=0
   for(const plane of planes){
     const dx=position.x-plane.x
     y=Math.max(y,plane.sample(dx-loop*Math.round(dx/loop),position.z-plane.z))
   }
   return y
 }
}
