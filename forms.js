import * as T from 'three'
export const tau=Math.PI*2, {sin,cos,abs,pow,sqrt,PI}=Math
export function rand(seed=1){return (a=0,b=1)=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return a+(b-a)*seed/4294967296}}
const cc=new Map()
export function color(c){if(typeof c!=='string')return c;if(!cc.has(c))cc.set(c,new T.Color(c));return cc.get(c)}
export const mix=(a,b,t)=>color(a).clone().lerp(color(b),t)
export const dim=(c,t)=>color(c).clone().multiplyScalar(t)
const basic=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})
const box=new T.BoxGeometry(),ico=[0,1,2].map(i=>new T.IcosahedronGeometry(1,i)),q=new T.Quaternion(),v=new T.Vector3(),up=new T.Vector3(0,1,0)
const cylinders={}
export class Batch {
  p=[];c=[];idx=[]
  vertex(x,y,z,c){ c=color(c);this.c.push(c.r,c.g,c.b);this.p.push(x,y,z);return this.p.length/3-1 }
  tri(a,b,c){this.idx.push(a,b,c)}
  quad(a,b,c,d){this.idx.push(a,b,c,a,c,d)}
  shape(geom,x,y,z,w,h,d,c,rotation){
    const pos=geom.attributes.position, start=this.p.length/3
    for(let i=0;i<pos.count;i++){
      v.set(pos.getX(i)*w,pos.getY(i)*h,pos.getZ(i)*d)
      if(rotation)v.applyQuaternion(rotation)
      this.vertex(x+v.x,y+v.y,z+v.z,c)
    }
    if(geom.index)for(let i of geom.index.array)this.idx.push(i+start)
    else for(let i=0;i<pos.count;i++)this.idx.push(i+start)
  }
  box(x,y,z,w,h,d,c,a=0){this.shape(box,x,y,z,w,h,d,c,a?q.setFromAxisAngle(up,a):null)}
  blob(x,y,z,w,h,d,c,k=0,a=0){this.shape(ico[k],x,y,z,w,h,d,c,a?q.setFromAxisAngle(up,a):null)}
  cyl(x,y,z,r1,r2,h,c,n=10){let k=r1/r2+'-'+n;this.shape(cylinders[k]??=new T.CylinderGeometry(r1/r2,1,1,n),x,y,z,r2,h,r2,c)}
  beam(a,b,w,d,c,round=false){
    const dir=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=dir.length()
    q.setFromUnitVectors(up,dir.normalize())
    this.shape(round?(cylinders['pipe']??=new T.CylinderGeometry(.5,.5,1,7)):box,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,l,d,c,q)
  }
  mesh(parent,mat=basic){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    g.setIndex(this.idx)
    // The shadow pass needs the normal even for derivative-based flat lighting.
    if(!mat.isMeshBasicMaterial)g.computeVertexNormals()
    const m=new T.Mesh(g,mat);parent.add(m)
    this.p=[];this.c=[];this.idx=[]
    return m
  }
}
export const length=2304, rail=5.35
export const track=x=>34*(cos(tau*x/576)-1)+8*(cos(tau*x/384)-1)
export const angle=x=>-Math.atan((track(x+.1)-track(x-.1))*5)
export function frame(x,dist=0){let a=angle(x);return [x+sin(a)*dist,track(x)+cos(a)*dist,a]}
