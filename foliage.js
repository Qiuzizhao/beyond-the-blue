import * as T from 'three'
import {Batch,rand,mix,dim,tau,sin,cos} from './forms.js'

// Irregular, interleaved clumps share one crown mesh per grove. A tiled
// field of painted leaf groups gives the hill a soft, broken silhouette.
function leafBrush(){
 const r=rand(794),c=document.createElement('canvas')
 c.width=c.height=512
 const ctx=c.getContext('2d')
 ctx.fillStyle='#727272';ctx.fillRect(0,0,512,512)
 for(let k=0;k<4200;k++){
   const px=r(0,512),py=r(0,512),size=r(.6,2.1),shade=r(29,216)
   for(let j=0;j<5;j++){
     const a=r(-1.3,1.3),v=Math.floor(shade+r(0,36))
     ctx.fillStyle='rgba('+v+','+v+','+v+','+r(.45,.88)+')'
     const x=px+size*r(-5,5),y=py+size*r(-4,4)
     for(const dx of x<18?[0,512]:x>494?[0,-512]:[0])
       for(const dy of y<18?[0,512]:y>494?[0,-512]:[0]){
         ctx.beginPath();ctx.ellipse(x+dx,y+dy,size*r(2,5),size*1.44,a,0,tau);ctx.fill()
       }
   }
 }
 const tex=new T.CanvasTexture(c)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 return tex
}
let brush
const crown=new T.IcosahedronGeometry(1,1)
const xyz=crown.attributes.position
for(let i=0;i<xyz.count;i++){
 const x=xyz.getX(i),y=xyz.getY(i),z=xyz.getZ(i)
 const bulge=1+.08*sin(12*x+3*y)*cos(z*9)+.059*cos(6*y+x*5-z*7)
 xyz.setXYZ(i,x*bulge,y*bulge,z*bulge)
}
const twilight={value:0}
export function forestLight(t){twilight.value=t}
const foliage=new T.ShaderMaterial({
 fog:true,
 uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),leafPrint:{value:null},twilight},
 vertexShader:`
   varying vec3 canopy,outward,tint;
   #include <fog_pars_vertex>
   void main(){
     vec4 pos=instanceMatrix*vec4(position,1.);
     canopy=pos.xyz;
     outward=normalize(mat3(instanceMatrix)*normal);
     tint=instanceColor;
     vec4 mvPosition=modelViewMatrix*pos;
     gl_Position=projectionMatrix*mvPosition;
     #include <fog_vertex>
   }`,
 fragmentShader:`
   varying vec3 canopy,outward,tint;
   uniform sampler2D leafPrint;
   uniform float twilight;
   #include <fog_pars_fragment>
   void main(){
   vec2 coord=canopy.xy+canopy.z*vec2(.63,.78);
   float leafLayer=texture2D(leafPrint,coord*.105).r;
   float fleck=texture2D(leafPrint,coord*.237+vec2(.25,.57)).r;
   float mass=texture2D(leafPrint,coord*.023).r;
   float dapples=(leafLayer-.5)*.82+(fleck-.5)*.46+(mass-.5)*1.32;
   float face=dot(normalize(outward),vec3(-.48,.81,-.25));
   float sunlit=smoothstep(-.17,.55,face+dapples);
   float halo=smoothstep(.64,1.15,face+dapples);
   vec3 shade=vec3(.016,.055,.025)+tint*vec3(.19,.26,.54);
   vec3 bright=tint*vec3(.96,1.18,.68)+vec3(.09,.066,.006);
   vec3 rgb=mix(shade,bright,sunlit)+halo*vec3(.13,.125,.03);
   rgb*=.98+.56*dapples;
   rgb=mix(rgb,rgb*vec3(.91,.40,.59)+vec3(.034,.011,.039),twilight);
   gl_FragColor=vec4(rgb,1.);
   #include <colorspace_fragment>
   #include <fog_fragment>
   }`
})

export function grove(seed){
 const r=rand(seed+79),items=[],stems=new Batch()
 function cluster(x,y,z,w,h,d,c){
   const m=new T.Matrix4().makeRotationY(r(0,tau))
   m.scale(new T.Vector3(w,h,d));m.setPosition(x,y,z)
   items.push([m,c])
 }
 function tree(x,y,z,h){
   const x1=x+r(-.19,.19)*h,z1=z+r(-.12,.12)*h
   const at=[x1,y+h*.6,z1]
   const tint=r(),c=mix('#156847','#92a937',tint)
   const bark=mix('#4f453a','#837358',r(.05,.7))
   stems.beam([x,y-.61,z],at,.081*h,.082*h,bark,true)
   const span=r(.68,1.08)
   cluster(x1,y+h*.665,z1,.398*h*span,.318*h,.393*h*span,dim(c,.67))
   for(let j=0;j<8;j++){
     const a=j*2.39996+r(-.31,.31),R=r(.21,.398)*span,up=j>4
     const X=x1+h*cos(a)*R,Z=z1+h*sin(a)*R,Y=y+h*(up?r(.8,.94):r(.57,.72))
     const rad=r(.16,.279)*h
     if(!up)stems.beam([x*.32+x1*.68,y+h*.38,z*.32+z1*.68],[X,Y,Z],.035*h,.036*h,bark,true)
     cluster(X,Y,Z,rad*1.21,rad*r(.72,1.1),rad,dim(c,r(.74,1.16)*(up?1.13:.88)))
     if(h>2.55)cluster(X+.69*rad*cos(a),Y+.48*rad,Z+.83*rad*sin(a),rad*.67,rad*.49,rad*.67,dim(c,r(.86,1.26)))
   }
   cluster(x1+.05*h,y+h,z1,.28*h,.21*h,.26*h,dim(c,1.19))
 }
 function finish(parent){
   if(!items.length)return
   foliage.uniforms.leafPrint.value=brush??=leafBrush()
   const mesh=new T.InstancedMesh(crown,foliage,items.length)
   items.forEach(([mat,c],i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,c)})
   mesh.castShadow=mesh.receiveShadow=true
   parent.add(mesh)
   if(stems.idx.length)stems.mesh(parent).castShadow=true
   return mesh
 }
 return {tree,cluster,finish}
}

// One cupped, veined flower head is shared by thousands of plants. The
// gold pollen centre keeps its own colour independent of the petal hue.
const petals=new Batch()
for(let j=0;j<8;j++){
 const a=j*tau/8,reach=.92+.085*cos(17*a+.7),cup=.18+.08*sin(7*a)
 const P=(side,lift,dist,tint)=>petals.vertex(cos(a)*dist-sin(a)*side,lift,sin(a)*dist+cos(a)*side,tint)
 const root=P(0,0,.09,'#e5bd70'),u=P(-.191,.104,.53,'#f9f6e9'),v=P(.191,.104,.53,'#eee9f3')
 const mid=P(0,.063,.61,'#fffbed'),a0=P(-.167,cup+.012,reach-.104,'#fff8ee')
 const b=P(-.074,cup,reach,'#ffffff'),cc=P(.066,cup*.96,reach-.015,'#fffcfc')
 const d=P(.162,cup,reach-.086,'#f8f4fc')
 petals.tri(root,u,mid);petals.tri(root,mid,v)
 petals.quad(u,a0,b,mid);petals.tri(mid,b,cc);petals.quad(mid,cc,d,v)
}
petals.blob(0,.058,0,.239,.137,.239,'#ffb320',1)
for(let i=0;i<9;i++)petals.blob(.132*cos(i*tau/9),.161,.132*sin(i*tau/9),.04,.043,.04,i%3?'#ffdf4f':'#ef8c12',0)
const blossom=petals.mesh(new T.Group(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})).geometry
export function blooms(){
 const matrix=new T.Matrix4(),items=[],axis=new T.Vector3()
 function plant(x,y,z,r,k,tilt,c,angle){
   const q=new T.Quaternion().setFromUnitVectors(axis.set(0,1,0),new T.Vector3(-tilt,k,-.66).normalize())
   matrix.makeRotationFromQuaternion(q).multiply(new T.Matrix4().makeRotationY(angle))
   matrix.scale(axis.setScalar(r));matrix.setPosition(x,y,z);items.push([matrix.clone(),new T.Color(c)])
 }
 function finish(parent,material){
   const mesh=new T.InstancedMesh(blossom,material,items.length)
   items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
   mesh.layers.set(1);parent.add(mesh)
   return mesh
 }
 return {plant,finish}
}
