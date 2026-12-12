import {grove} from './foliage.js'
import * as T from 'three'
import {Batch,tau,PI,cos,sin,abs,sqrt,pow,rand,mix,dim,track,angle,frame} from './forms.js'
const rock='#58696b',green='#568934',cream='#fffae6',red='#d4492b',blue='#244457'
function house(g,x,y,z,s,r){
 const w=s*r(1,1.7),d=s*r(.76,1.12),h=r(.53,1.02)*s
 const c=mix('#d2a982','#fff6db',r()),roof=r()<.4?mix('#99482c','#ca643b',r()):mix('#42586a','#838986',r())
 g.box(x,y+h/2-.8,z,w,h+1.6,d,c)
 for(let j of [-1,1]){
   let a=g.vertex(x+j*w*.5,y+h,z+d*.5,c),b=g.vertex(x+j*w*.5,y+h+s*.3,z,c),f=g.vertex(x+j*w*.5,y+h,z-d*.5,c)
   g.tri(a,b,f)
   g.quad(...[-1,1,1,-1].map((k,i)=>g.vertex(x+k*w*.59,y+h+(i<2?.32:-.04)*s,z+(i<2?0:d*.63*j),roof)))
   // Keep vertical clearances relative to wall height. The independent
   // building scale used to bring the ledge and pane about 0.01 mm apart.
   g.box(x,y+h*.913,z+j*d*.51,w*1.12,.082*h,.07*s,'#58483e')
   g.box(x,y+h*.829,z+j*d*.505,w*.984,.1*h,.03*s,dim(c,.63))
   for(let i=-1;i<2;i++){
     let X=x+i*w*.286
     g.box(X,y+h*.51,z+j*d*.51,w*.207,h*.53,.05*s,blue)
     g.box(X,y+h*.52,z+j*(d*.51+.043*s),w*.015,h*.48,.021*s,cream)
     g.box(X,y+h*.61,z+j*(d*.51+.030*s),w*.203,h*.024,.017*s,'#ddd0b5')
     g.box(X,y+h*.247,z+j*d*.53,w*.229,h*.043,.074*s,'#b8a282')
   }
   g.box(x+j*w*.51,y+h*.52,z,.05*s,h*.49,d*.61,blue)
   for(let k=-1;k<2;k++)g.box(x+j*(w*.51+.034*s),y+h*.52,z+k*d*.15,.019*s,h*.47,d*.019,cream)
   g.box(x+j*w*.52,y+h*.78,z,.145*s,.052*s,d*.69,roof)
   if(h>.75*s)g.box(x,y+h*.179,z+j*d*.575,w*1.043,.051*h,.18*s,roof)
 }
 if(r()<.45)g.box(x+w*.29,y+h+.19*s,z+.13*s,.16*s,.54*s,.16*s,rock)
}
function tower(g,y){
 for(let [h,H,R,D,c] of [[.45,1.2,3.55,3.8,'#c4bdb0'],[1.25,.58,2.5,2.67,cream],[6.4,10.3,1.57,2.27,cream],[11.25,.6,2.2,1.69,'#e6e1ce'],[11.65,.3,2.32,2.33,red],[12.31,1.18,1.44,1.45,red],[13.75,1.74,1.3,1.3,blue],[14.7,.21,1.67,1.68,red],[15.24,1,.31,1.67,red],[16.1,1.1,.05,.13,red],[12.85,.11,2.22,2.22,red]])g.cyl(0,y+h,0,R,D,H,c,24)
 for(let j=0;j<16;j++){
   let a=j*tau/16
   g.cyl(sin(a)*2.15,y+12.27,cos(a)*2.15,.047,.048,1.15,red,5)
   if(j%2===0)g.cyl(sin(a)*1.32,y+13.7,cos(a)*1.32,.068,.08,1.8,cream,5)
 }
 for(let i=0;i<3;i++)g.box(.14,y+3.35+2.94*i,2.18-i*.205,.59,1.12,.21,blue)
 g.box(-3.81,y+1.14,0,5.6,3.95,4,cream)
 g.box(-3.81,y+3.29,0,6,.35,4.5,red)
 g.box(-4.4,y+1.76,2.03,1.92,1.57,.13,blue)
}
const foam=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.76,depthWrite:false,side:T.DoubleSide})
const shallows=foam.clone();shallows.opacity=.43
// Fade by camera distance, including at the edges of a wide lens. The
// outermost vertex is 127 m from its island centre. At the 295 m cut
// even that vertex is already past the end of this fade.
for(const mat of [foam,shallows])mat.onBeforeCompile=shader=>{
 const range='varying float shorelineRange;\n'
 shader.vertexShader=range+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   shorelineRange=length(mvPosition.xyz);`)
 shader.fragmentShader=range+shader.fragmentShader.replace('#include <opaque_fragment>',`
   diffuseColor.a*=1.-smoothstep(92.,155.,shorelineRange);
   #include <opaque_fragment>`)
}
export function island(parent,X,Z,W,D,H,type,seed){
 const root=new T.Group();root.position.set(X,0,Z);parent.add(root)
 const g=new Batch(),f=new Batch(),sea=new Batch(),trees=grove(seed),r=rand(seed+87),n=70
 const far=type==='far',light=type==='light',village=type==='village'
 function width(a){return 1+.084*sin(5*a+seed)+.074*sin(3*a)+.044*cos(11*a-seed)+.024*sin(21*a)}
 function height(a,u){
   let x=cos(a)*u,z=sin(a)*u
   let b=.11*sin(x*12+seed)*cos(z*8+seed)+.12*sin(z*6+x*4)+.066*sin(23*x+13*z)+.035*cos(x*54-z*23)
   let h=light?1-.71*u*u+b*u:1-.86*pow(u,1.38)+b
   if(village)h*=.74-.33*z
   return H*h*(1-smooth(.865,1.02,u))-.75
 }
 let last
 for(let i=0;i<=18;i++){
   let u=i/18,now=[]
   for(let j=0;j<n;j++){
     let a=tau*j/n,t=width(a)*u,x=cos(a)*W*t,z=sin(a)*D*t,y=height(a,u)
     let c=far?mix('#2b7894','#64b1ac',.21+.54*smooth(0,H,y)+r(-.12,.16)):mix('#2b6847','#98b83b',.54+.19*cos(a*5+seed)+r(-.18,.24))
     if(!far&&i>=16)c=mix('#516469','#a29272',r())
     now.push(g.vertex(x,y,z,c))
   }
   if(last)for(let j=0;j<n;j++)g.quad(last[j],now[j],now[(j+1)%n],last[(j+1)%n])
   last=now
 }
 if(!far){
   let band
   for(let k=0;k<3;k++){
     let arr=[]
     for(let j=0;j<n;j++){
       let a=tau*j/n,d=width(a)*(.91+k*.08)+r(-.015,.014)
       arr.push(sea.vertex((W*d+k*2.2)*cos(a),.025,(D*d+k*2.2)*sin(a),['#0c706f','#5ce2ca','#30d1c4'][k]))
     }
     if(band)for(let j=0;j<n;j++)sea.quad(band[j],arr[j],arr[(j+1)%n],band[(j+1)%n])
     band=arr
   }
   for(let i=0;i<120;i++){
     let a=r(0,tau),u=width(a)*r(.93,1.045),x=W*cos(a)*u,z=D*sin(a)*u,h=r(.35,1.45)*Math.min(3.3,W*.12)
     g.blob(x,.07,z,h*1.11,h*r(.41,1),h*.91,mix(rock,'#928e73',r()),0,a)
     for(let j=0;j<3;j++)f.blob(x+cos(a)*(h+j*.5),.063,z+sin(a)*(h+j*.5),r(.5,2.7),.017,r(.1,.48),'#ddfff4',0,-a-PI/2)
   }
   root.userData.shelf=sea.mesh(root,shallows);root.userData.surf=f.mesh(root,foam)
   // The two translucent rings have different bounding centres. Sorting
   // them on camera depth alone swaps their order twice per orbit.
   root.userData.shelf.renderOrder=-1
   const plots=[]
   for(let i=0;i<(village?220:108);i++){
     let a=r(0,tau),u=sqrt(r(.01,.87)),x=W*cos(a)*width(a)*u,z=D*sin(a)*width(a)*u,y=height(a,u)
     if(light&&u<.37||y<.23)continue
     if(plots.some(([X,Z])=>(X-x)**2+(Z-z)**2<38))continue
     if(village&&sin(a)>-.1&&r()<.64){
       house(g,x,y,z,r(3.5,5.65),r);plots.push([x,z])
     }else{
       const h=r(1.81,4.32)*Math.min(1,W/19)
       trees.tree(x,y-.31,z,h)
       for(let k=0;k<44;k++)r()
  
     }
   }
   trees.finish(root)

   parent.userData.isle=root
   if(light)tower(g,H-.8)
   if(village){
     g.box(0,.18,D+1,W*1.23,1.42,3.8,'#abaaa2')
     for(let i=-1;i<2;i++){
       g.box(i*W*.4,.27,D+6,2.19,.63,13,'#91664f')
       for(let j=0;j<5;j++)g.cyl(i*W*.4+1,.47,D+4+j*2,.18,.2,1.55,rock)
     }
   }
 }
 const m=g.mesh(root,far?distant:landscape);m.castShadow=m.receiveShadow=!far
 if(!far)m.userData.shoreIndices=m.geometry.index.count
 return root
}
function smooth(a,b,v){let x=Math.max(0,Math.min(1,(v-a)/(b-a)));return x*x*(3-2*x)}
export function boat(parent,x,z,s,ang,seed){
 const root=new T.Group(),rig=new T.Group(),g=new Batch(),spray=new Batch(),r=rand(seed)
 root.position.set(x,0,z);root.rotation.y=ang;root.scale.setScalar(s)
 parent.add(root);root.add(rig)
 const teak='#b57747',steel='#577781',cloth='#fffce9'
 const band=r()<.48?'#be422d':'#226471'
 const cord=(a,b,w=.021,c=steel)=>g.beam(a,b,w,w,c)
 // The cross-sections taper to a raked bow and close on a square transom.
 function station(t){
   const half=(.73+.68*sin(PI*t))*(1-.99*t*t)
   return [6.96*t-3.31,half,.78+.18*(t-.34)**2+.12*t**4+.061*cos(t*tau)]
 }
 let prev
 for(let i=0;i<=26;i++){
   const t=i/26,[u,d,h]=station(t),row=[]
   const rake=.16+.38*t*t
   const ribs=[
     [-.67,.14,'#18364a'],[-.23,.56,blue],[.056,.81,band],[.155,.854,band],
     [.181,.866,'#d3ded4'],[h-.24,.975,cream],[h-.18,.993,blue],
     [h-.105,1,blue],[h-.08,1,cream],[h,1,cream],[h+.035,.98,teak],
     [h+.035,.91,teak],[h+.014,.89,'#efdcb5']
   ]
   for(const side of [-1,1]){
     const strip=side<0?ribs:ribs.slice().reverse()
     for(const [v,w,c] of strip)row.push(g.vertex(u-rake*(h-v),v,side*d*w,c))
   }
   if(prev)for(let k=0;k<row.length;k++){
     let m=(k+1)%row.length
     g.quad(prev[k],prev[m],row[m],row[k])
   }
   if(i===0||i===26)for(let k=1;k<row.length-1;k++)g.tri(row[0],row[k],row[k+1])
   prev=row
 }
 // A compact coachroof, smoked portlights and a recessed teak cockpit.
 g.box(-.12,1.006,0,2.3,.462,1.32,cream)
 g.box(-.12,1.263,0,2.39,.088,1.41,'#f5ebd5')
 g.box(-.1,1.326,0,.69,.07,.68,steel)
 g.box(-2.07,.87,0,1.46,.12,1.14,'#6e4831')
 for(let side of [-1,1]){
   g.box(-2.12,.96,side*.56,1.5,.18,.16,teak)
   for(let j=0;j<3;j++)g.box(-.82+.67*j,1.11,side*.666,.51,.16,.031,blue)
   let last
   for(const t of [.022,.151,.29,.44,.62,.78,.894,.985]){
     const [u,d,h]=station(t),pt=[u,h+.364,side*d*.956]
     cord([u,h,pt[2]],pt,.029)
     if(last)cord(last,pt,.016)
     last=pt
   }
   cord([.37,7.82,0],[.07,.792,side*1.064])
   cord([.37,7.82,0],[.37,5.17,side*.71])
   cord([.37,5.17,side*.71],[.07,.792,side*1.064])
 }
 g.cyl(.37,5.23,0,.035,.064,8.16,'#986c41')
 cord([.37,5.17,-.74],[.37,5.17,.74],.055)
 cord([.37,9.1,0],[-3.17,.94,0],.017)
 cord([.37,8.08,0],[3.53,1.08,0],.021)
 cord([.37,1.69,0],[-2.93,1.82,.37],.083,teak)
 // Each sewn panel shares its edge normals with the adjacent panel.
 for(const main of [true,false]){
   let last
   for(let j=0;j<=19;j++){
     const v=j/19,row=[],taper=1-v
     for(let i=0;i<=12;i++){
       const u=i/12,full=sin(PI*u)*taper*(.82+.37*v)
       const X=main ? .292-u*(3.18*taper+.168) : .47+taper*(.53+2.39*u)
       const Y=main?1.78+7.23*v+.115*u*taper:1.42+6.24*v-.17*u*taper
       const Z=(main ? .633 : .55)*full+.36*(main?u:1-u)*taper
       const seam=j%4===0 ? .939 : 1
       let color=dim(mix('#d8e4e2',cloth,.39+.51*sin(PI*u+.24)+.06*v),seam)
       if(j===1||j===2)color=mix(color,band,main ? .44 : .21)
       if(j===18&&main)color=mix(color,band,.54)
       row.push(g.vertex(X,Y,Z,color))
     }
     if(last)for(let k=0;k<12;k++)g.quad(last[k],last[k+1],row[k+1],row[k])
     last=row
   }
 }
 for(let j=0;j<7;j++){
   const p=(k,h)=>g.vertex(.37-k*.163,9.24-.032*k-.41*h*(1-k/7),.082*sin(k*.97),j===0?cream:red)
   g.quad(p(j,0),p(j,1),p(j+1,1),p(j+1,0))
 }
 const boatMesh=g.mesh(rig,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x101418}))
 boatMesh.receiveShadow=true
 // Waterline stays horizontal as the hull heels. Fine foam is broken into
 // two tapering bow waves and a small dispersed wake, with no solid sheet.
 for(let side of [-1,1]){
   let last
   for(let j=0;j<54;j++){
     const v=j/53,t=Math.max(0,.965-1.67*v),[,d]=station(t)
     const X=3.3-11.62*v,Z=side*(.825*d+v*1.99+.063*sin(20*v))
     const w=(.04+.122*sin(v*PI))*r(.57,1.24)
     const pair=[spray.vertex(X,.031,Z-w,'#a5e3e4'),spray.vertex(X,.031,Z+w,'#edfffd')]
     if(last&&(v<.33||r()>.76*v))spray.quad(...last,pair[1],pair[0])
     if(j%2===0){
       const a=X+r(-.12,.14),b=Z+side*r(.17,.49),h=r(.08,.36)
       spray.tri(spray.vertex(a,.026,b,cream),spray.vertex(a-h*1.51,.026,b+.029,'#a7dde0'),spray.vertex(a+h*.66,.026,b-.041,'#c2efec'))
     }
     last=pair
   }
 }
 spray.mesh(root,foam)
 return t=>{
   const sail=2.37*sin(t*.116+seed)
   root.position.set(x+cos(ang)*sail,0,z-sin(ang)*sail)
   rig.rotation.set(.047*sin(t*1.08+x)-.057,0,.017*sin(t*.91+z))
   rig.position.y=.034*sin(t*1.41+x)
 }
}
export function flock(parent,x,y,z,count,seed){
 const r=rand(seed),traits=rand(seed+377),birds=[]
 const plumage=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x18191a})
 for(let i=0;i<count;i++){
   const g=new Batch()
   g.blob(0,.007,0,.294,.092,.093,cream,1)
   g.blob(.256,.067,0,.102,.09,.086,cream,1)
   g.blob(.389,.061,0,.085,.021,.026,'#e69c33')
   for(const side of [-1,1]){
     g.blob(.302,.095,side*.066,.016,.014,.013,blue)
     g.tri(g.vertex(-.14,.02,0,cream),g.vertex(-.409,.095,side*.144,cream),g.vertex(-.428,.106,0,'#dfecf5'))
   }
   const start=g.p.length
   for(const side of [-1,1]){
     let last
     // Leading edge lifts at the wrist, then sweeps back to charcoal tips.
     for(const [span,front,back,h,shade] of [
       [.043,.154,-.173,.022,cream],[.198,.16,-.177,.105,'#ebf4f3'],
       [.35,.144,-.144,.147,'#d1e0e9'],[.477,.18,-.096,.158,'#d4e1e8'],
       [.586,.125,-.113,.114,'#ebf0f1'],[.679,.02,-.148,.051,'#536473'],
       [.766,-.14,-.205,.017,'#304253'],[.808,-.239,-.247,.016,'#253447']
     ]){
       const row=[g.vertex(front,h,side*span,shade),g.vertex(front*.55+back*.45,h+.023*(1-span),side*span,shade),g.vertex(back,h-.024,side*span,dim(shade,.86))]
       if(last)for(let j=0;j<2;j++)g.quad(last[j],last[j+1],row[j+1],row[j])
       last=row
     }
   }
   // Two poses deform the wrist and outer feathers together. No gap opens
   // at the shoulder, and the flock still needs just one draw per bird.
   const poses=[-.89,.79].map(a=>{
     const p=g.p.slice()
     for(let k=start;k<p.length;k+=3){
       const d=abs(p[k+2]),hinge=smooth(.025,.23,d)
       const theta=hinge*(a+.25*a*smooth(.41,.84,d))
       p[k+1]=p[k+1]*cos(theta)+d*sin(theta)
       p[k+2]*=cos(theta)
     }
     return new T.Float32BufferAttribute(p,3)
   })
   const body=g.mesh(parent,plumage)
   body.geometry.morphAttributes.position=poses
   body.updateMorphTargets()
   body.scale.setScalar(traits(.94,1.13))
   const X=x+r(-9,9),Y=y+r(-1.3,2),Z=z+r(-5,5),beat=traits(8.8,11.1)
   birds.push(t=>{
     const u=t*.23+i,stroke=sin(beat*t+i)*.76*smooth(-.15,.61,sin(t*1.11+i))
     body.position.set(X+sin(u)*16,Y+sin(2.7*u)*1.1,Z+cos(u)*8)
     body.rotation.set(.24*sin(u),Math.atan2(.5*sin(u),cos(u)),.11*cos(2.7*u),'YXZ')
     body.morphTargetInfluences[0]=Math.max(0,-stroke)
     body.morphTargetInfluences[1]=Math.max(0,stroke)
   })
 }
 return t=>birds.forEach(f=>f(t))
}

// Keep atmospheric perspective on the headlands while retaining ridge detail.
const distant=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true,depthWrite:true})
distant.onBeforeCompile=s=>{
 s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
   float range=length(vViewPosition);
   float haze=.27+.62*smoothstep(170.,675.,range);

   gl_FragColor.rgb=mix(gl_FragColor.rgb, fogColor,haze);
 `)
}
const landscape=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})
landscape.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 pLand;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 pLand=position;`)
 s.fragmentShader=`varying vec3 pLand;
 float hashLand(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float mass(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hashLand(i),hashLand(i+vec2(1,0)),f.x),mix(hashLand(i+vec2(0,1)),hashLand(i+vec2(1)),f.x),f.y);
 }
 `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 p=pLand.xz+pLand.y*vec2(.44,1.48);
 float green=smoothstep(.023,.12,vColor.g-vColor.b);
 float pixel=length(fwidth(p));
 float fleck=mix(mass(p*2.),.5,smoothstep(.18,.46,pixel))
   +.61*mix(mass(p*5.4),.5,smoothstep(.058,.18,pixel))
   +.33*mix(mass(p*10.),.5,smoothstep(.03,.094,pixel));
 float dab=smoothstep(.91,1.14,fleck)-.45;
 diffuseColor.rgb*=1.+dab*(.08+green*.34);
 diffuseColor.rgb+=max(0.,dab)*vec3(.12,.10,.006)*green;
 diffuseColor.rgb*=.63+.37*smoothstep(0.,2.3,pLand.y);
 `)
}
