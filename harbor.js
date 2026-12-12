import {towerClock} from './station-clock.js'
import * as T from 'three'
import {Batch,rand,dim,mix,sin,cos,PI,abs,tau} from './forms.js'

// Surfaces in this batch share local coordinates. Use analytic filtering for
// the tiles, plank seams and plaster grain as they recede into the distance.
function surfaces(style){
 const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,flatShading:true})
 mat.customProgramCacheKey=()=>style
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 portPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nportPoint=position;')
  s.fragmentShader=`
   varying vec3 portPoint;
   float portRand(vec2 p){
     vec3 f=fract(p.xyx*vec3(.1031,.103,.0973)); f+=dot(f,f.yzx+19.19);
     return fract((f.x+f.y)*f.z);
   }
   float grain(vec2 p){
    vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
    return mix(mix(portRand(i),portRand(i+vec2(1,0)),u.x),mix(portRand(i+vec2(0,1)),portRand(i+1.),u.x),u.y);
   }
  `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 p=portPoint;
    vec2 world=vec2(p.x+p.z*.672,p.y+.56*p.z);
    float px=length(fwidth(world));
    float mottling=grain(world*1.5)+.57*mix(grain(world*5.1),.5,smoothstep(.06,.2,px));
    diffuseColor.rgb*=.929+.09*mottling;
    ${style==='tiles'?`
      vec2 tile=vec2(p.z*3.55,p.y*6.38);
      vec2 footprint=fwidth(tile);
      vec2 fine=1.-smoothstep(vec2(.14),vec2(.96),footprint);
      // Integrate each narrow overlap across the pixel, including where
      // it straddles the seam between two rows of roof tiles.
      float rows=fract(tile.y+.425)-.5;
      float roll=sin(tile.x*6.28318);
      float halfSpan=max(.041,.5*footprint.y);
      float overlap=clamp((min(rows+halfSpan,.046)-max(rows-halfSpan,-.046))/(2.*halfSpan),0.,1.)*fine.y;
      float glaze=(grain(tile-.5)-.5)*.15*fine.x*fine.y;
      diffuseColor.rgb*=1.+roll*.147*fine.x-.30*overlap+glaze;
      diffuseColor.rgb+=vec3(.062,.035,.018)*smoothstep(.81,1.,roll)*fine.x;
    `:style==='wharf'?`
      float tidal=smoothstep(-.08,.58,p.y+.12*mottling);
      diffuseColor.rgb*=mix(vec3(.35,.51,.55),vec3(1.),tidal);
      diffuseColor.rgb+=vec3(.006,.063,.088)*(1.-tidal);
      float deck=1.-smoothstep(.09,.18,abs(p.y-.994));
      float woodgrain=grain(vec2(p.x*5.3,p.z*33.7)+mottling*.5);
      diffuseColor.rgb*=1.+deck*.23*(woodgrain-.5)*(1.-smoothstep(.011,.04,px));
    `:`
      float spindrift=1.-smoothstep(.12,.8,p.y);
      diffuseColor.rgb*=1.-.28*spindrift;
      diffuseColor.rgb+=vec3(.006,.078,.1)*spindrift;
      float waterGlow=sin(world.x*3.7+sin(world.y*7.))*sin(world.x*11.+world.y*7.);
      diffuseColor.rgb+=vec3(.008,.06,.075)*waterGlow*spindrift*(1.-smoothstep(.045,.18,px));
    `}
  `)
 }
 return mat
}

// Local +Z faces the open water. Keep the breakwater, town and mountain
// together so moving this one parent also relocates the whole harbour.
export function harbor(parent){
 const r=rand(743),g=new Batch(),hull=new Batch(),tiles=new Batch(),pier=new Batch(),detail=rand(134)
 const ivory='#fff7dd',navy='#1e455b',dark='#3c5755',wood='#ae683e',teal='#1b898a',steel='#748388'
 const wall=['#e9a373','#f9e7bd','#f1ca83','#fff6d6','#efbd9a','#ffc68e']
 const roofs=['#bb4532','#8c4532','#de6246','#576475','#bd513d']
 const shades=[teal,'#335d73','#c94936','#c59336']
 const pick=a=>a[Math.floor(r(0,a.length))]
 const box=(...p)=>g.box(...p),beam=(a,b,w,c)=>g.beam(a,b,w,w,c)
 function plane(batch,c,a,b,d,e){
   const ids=[a,b,d,e].map(v=>batch.vertex(...v,c))
   batch.quad(...ids)
 }
 const quad=(...p)=>plane(g,...p)
 function height(x,z){
   const u=-z
   const mask=T.MathUtils.smoothstep(1-(x/98)**2-((z+65)/71)**2,0,.34)
   const ridge=(X,Z,w,d)=>Math.exp(-(((x-X)/w)**2+((u-Z)/d)**2))
   const land=3.2+11*ridge(-16,40,51,29)+8*ridge(51,42,27,28)
   const top=31*ridge(-35,89,37,34)+16*ridge(-8,79,17,24)+18*ridge(-63,79,21,24)+15*ridge(34,76,38,35)
   const strata=.055*sin(.72*x+.3*z)+.068*cos(.51*x-.31*z)+.042*sin(1.34*x-.12*z)
   const soil=land+top*(1+strata)+.49*sin(.31*x+.19*z)+.41*sin(z*.46)
   return -1.5+mask*(3.25+(soil-3.25)*T.MathUtils.smoothstep(u,7,34))
 }
 let prev
 for(let j=0;j<=68;j++){
   const row=[]
   for(let i=0;i<=98;i++){
     const x=i*2-98+r(-.37,.37),z=-j*2+r(-.35,.35),y=height(x,z)
     const slope=Math.hypot(height(x+1,z)-y,height(x,z+1)-y)
     const turf=mix('#547e3e','#acc650',.42+.17*cos(.27*x+.19*z)+r(-.18,.25))
     const stone=mix('#71746d','#cbc4a2',r(.1,.9))
     const c=y<.64?stone:mix(turf,stone,T.MathUtils.smoothstep(slope,.65,1.41))
     row.push(g.vertex(x,y,z,dim(c,.97+r(-.05,.11))))
   }
   if(j)for(let i=0;i<98;i++)g.quad(prev[i],prev[i+1],row[i+1],row[i])
   prev=row
 }
 const ground=g.mesh(parent,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 ground.receiveShadow=true
 ground.userData.shoreIndices=ground.geometry.index.count
 // Terracotta roofs, louvred shutters and striped canvas awnings.
 function villa(x,y,z,w,d,floors,shop=false){
   const c=pick(wall),roof=pick(roofs),trim=pick(shades),h=floors*3.06+.35
   const top=y+h,peak=top+w*.247,front=z+d*.5
   // Split the plaster into courses to bake soft eave and footing occlusion.
   const corners=[[-1,-1],[-1,1],[1,1],[1,-1]]
   let prev
   for(const [Y,tone] of [[y-2.7,.51],[y+.05,.64],[y+.66,.91],[top-.92,1.045],[top-.24,.84],[top,.50]]){
     const row=corners.map(([u,v])=>g.vertex(x+u*w*.5,Y,z+v*d*.5,dim(c,tone)))
     if(prev)for(let i=0;i<4;i++)g.quad(prev[i],prev[(i+1)%4],row[(i+1)%4],row[i])
     prev=row
   }
   box(x,y+.18,z,w+.09,.34,d+.09,dim(c,.73))
   box(x,top-.09,z,w+.19,.15,d+.2,ivory)
   for(let k of [-1,1]){
     const X=x+k*(w*.5+.36)
     plane(tiles,roof,[x,peak,z-d*.55],[x,peak,z+d*.55],[X,top-.12,z+d*.55],[X,top-.12,z-d*.55])
     beam([x,peak,z+k*d*.55],[X,top-.12,z+k*d*.55],.15,'#823930')
     box(X,top-.21,z,.13,.22,d*1.1,'#6e4334')
     g.tri(g.vertex(x,peak,z+k*d*.5,c),g.vertex(x-w*.5,top,z+k*d*.5,c),g.vertex(x+w*.5,top,z+k*d*.5,c))
     box(x,top+.62,z+k*(d*.5+.03),.8,.66,.09,dim(trim,.6))
     for(let i=0;i<4;i++)box(x,top+.37+i*.16,z+k*(d*.5+.09),.73,.084,.086,trim)
     box(X,top-.28,z,.18,.11,d*1.105,'#435153')
     const drain=x+k*(w*.5-.21)
     g.cyl(drain,(top+y)*.5-.17,front+.103,.066,.066,h-.16,'#655748',8)
     for(let i=0;i<floors;i++)box(drain,y+.55+i*3.06,front+.098,.22,.077,.17,'#453e37')
     for(let i=0;i<floors;i++){
       let Y=y+1.66+3.06*i
       for(let side of [-1,1]){
         box(x+k*(w*.5+.025),Y,z+side*d*.215,.09,1.45,1.21,ivory)
         box(x+k*(w*.5+.072),Y,z+side*d*.215,.05,1.29,1.02,navy)
         box(x+k*(w*.5+.105),Y,z+side*d*.215,.043,1.31,.067,ivory)
       }
       if(i===0&&shop&&k===1)continue
       for(let side of [-1,1]){
         let u=x+side*w*.232,v=z+k*(d*.5+.066)
         box(u+.048,Y-.088,v-k*.036,1.65,1.79,.069,dim(c,.61))
         box(u,Y,v,1.47,1.59,.1,ivory)
         box(u,Y,v+k*.051,1.31,1.41,.07,navy)
         const glass=detail()<.68?'#38748a':'#4c656c'
         for(let m of [-1,1]){
           let U=u+m*.33
           const p=(a,b,t)=>g.vertex(U+a,Y+b,v+k*.105,t)
           g.quad(p(-.284,-.63,navy),p(.284,-.63,navy),p(.284,.66,glass),p(-.284,.66,glass))
         }
         box(u,Y,v+k*.137,.065,1.47,.04,ivory)
         box(u,Y+.2,v+k*.162,1.39,.062,.04,ivory)
         if(k===1){
           for(let s of [-1,1]){
             box(u+s*.956,Y,v,.4,1.57,.11,dim(trim,.72))
             for(let b=0;b<8;b++)box(u+s*.956,Y-.63+.18*b,v+.069,.334,.119,.053,trim)
           }
           box(u,Y+.863,v+.035,1.66,.137,.26,ivory)
           box(u,Y-.94,v-.028,1.66,.193,.074,dim(c,.57))
           box(u,Y-.79,v,1.63,.12,.43,ivory)
           if(shop&&r()<.61){
             // Rest the flower box on top of the sill. Its wood bottom
             // used to coincide with the white plaster viewed from below.
             box(u,Y-.61,v+.18,1.37,.26,.38,wood)
             for(let p=-1;p<=1;p++){
               g.blob(u+p*.42,Y-.39,v+.27,.39,.22,.24,'#476f37',1)
               for(let n=0;n<5;n++)g.blob(u+p*.42+detail(-.21,.21),Y-.28+detail(-.1,.07),v+.41,.096,.093,.09,detail()<.6?'#fc6b75':ivory)
             }
           }
         }
       }
     }
   }
   box(x,peak,z,.23,.18,d*1.14,dim(roof,.8))
   box(x+.23*w,peak-.45,z-d*.22,.65,2.45,.77,c)
   box(x+.23*w,peak+.82,z-d*.22,.77,.23,.89,roof)
   box(x+.23*w,peak+.954,z-d*.22,.52,.066,.61,'#533f37')
   if(!shop)return
   box(x,y+1.40,front+.07,w*.88,2.58,.17,trim)
   box(x,y+1.47,front+.17,w*.81,2.13,.07,navy)
   for(let j=-2;j<=2;j++)box(x+j*w*.157,y+1.4,front+.25,.104,2.49,.12,trim)
   box(x,y+.17,front+.3,w*.89,.24,.66,'#92705b')
   for(let j=-2;j<=2;j++){
     const u=x+(j+.46)*w*.157
     if(j!==2){
       const lit=sin(x*.82+j*2.7)>.06
       box(u,y+1.61,front+.225,w*.118,1.79,.037,lit?'#996034':'#345d67')
       if(lit){
         box(u,y+1.42,front+.265,w*.105,1.16,.027,'#e7af63')
         box(u,y+1.18,front+.30,w*.115,.087,.105,wood)
         for(let k=-1;k<=1;k++)box(u+k*.21,y+1.35,front+.31,.146,.23,.082,k?teal:ivory)
         g.blob(u,y+1.88,front+.33,.217,.157,.168,'#fff2a1',1)
       }
     }
     box(x+j*w*.157,y+2.03,front+.34,.082,.82,.063,ivory)
   }
   box(x,y+.72,front+.30,w*.86,.13,.09,trim)
   for(const k of [-1,1]){
     const a=x+k*w*.383,v=front+1.14,H=.63+.16*cos(3*x+k)
     g.cyl(a,y+H*.5,v,.354,.231,H,'#b75632')
     g.cyl(a,y+H-.04,v,.393,.384,.135,'#e08451')
     g.blob(a,y+H+.213,v,.454,.446,.434,'#437339',1)
     for(let t=0;t<7;t++)g.blob(a+.331*cos(t*2),y+H+.39+.119*sin(t*5),v+.33*sin(t*2),.14,.14,.14,t%2?'#ff7967':ivory)
   }
   const width=w*.92/13
   // The valance is one strip. Only its two ends have caps, so adjacent
   // colours never compete across an internal double-sided end wall.
   const hem=(u,h,d)=>[u,y+2.22+h*.135,front+1.68+d*.046]
   for(let k=0;k<13;k++){
     let a=x+(k-6.5)*width,b=x+(k-5.5)*width,C=k%2?ivory:trim
     quad(C,[a,y+3,front],[a,y+2.35,front+1.7],[b,y+2.35,front+1.7],[b,y+3,front])
     for(const s of [-1,1]){
       quad(C,hem(a,-s,s),hem(b,-s,s),hem(b,s,s),hem(a,s,s))
       quad(C,hem(a,s,s),hem(b,s,s),hem(b,s,-s),hem(a,s,-s))
     }
     if(k===0)quad(C,hem(a,-1,-1),hem(a,-1,1),hem(a,1,1),hem(a,1,-1))
     if(k===12)quad(C,hem(b,-1,1),hem(b,-1,-1),hem(b,1,-1),hem(b,1,1))
   }
   for(let j of [-1,1])beam([x+j*w*.44,y+1.84,front],[x+j*w*.44,y+2.33,front+1.63],.061,wood)
 }
 box(0,.68,-6.15,101,2.68,24.3,'#9b9a8b')
 box(0,2.07,-6.15,101.25,.17,24.49,'#e3d2b3')
 for(let i=-12;i<=12;i++){
   box(i*4,.68,6.085,.32,2.83,.32,'#757877')
   // Center the wider steel cap so its exposed front clears the post.
   box(i*4,2.34,6.085,.41,.56,.41,steel)
 }
 for(let i=-5;i<=5;i++){
   let x=i*8.62
   villa(x,2.15,-3.25,r(7.2,8.47),7,i%3?2:3,true)
   if(i%2){
     let z=3.23
     g.cyl(x,3.42,z,.04,.049,2.61,dark)
     g.cyl(x,3.07,z,.67,.68,.09,wood)
     for(let j=0;j<12;j++){
       let C=j%2?ivory:i<0?'#de4031':teal
       let pts=[j,j+1].map(k=>g.vertex(x+1.55*cos(k*PI/6),4.28,z+1.55*sin(k*PI/6),C))
       g.tri(...pts,g.vertex(x,4.95,z,C))
     }
     for(let s of [-1,1]){
       box(x+s*.92,2.64,z,.49,.14,.58,wood)
       box(x+s*1.12,2.92,z,.09,.58,.58,wood)
       box(x+s*.92,2.36,z,.13,.53,.13,dark)
     }
   }
 }
 const plots=[]
 for(let [x,z] of [[-39,-22],[18,-22],[32,-19],[-27,-39],[14,-41],[40,-38],[-49,-43],[-1,-49],[-60,-26],[56,-30],[-14,-45],[-27,-18],[2,-24]]){
   villa(x,height(x,z)-.27,z,r(7.6,9),r(6.5,8),r()<.55?2:3)
   plots.push([x,z])
 }
 const tx=-13,tz=-28,ty=height(tx,tz)+.48
 function clock(){
   const put=(y,w,h,d,c)=>box(tx,ty+y,tz,w,h,d,c)
   put(-1.2,9.4,2.6,8.1,'#bab096')
   for(const base of [7.85,11.92,12.43,16.22]){
     put(base-.218,5.83,.112,5.83,'#a67b54')
     put(base+.186,6.13,.078,6.13,'#f9e2b5')
   }
   put(5.9,5.36,12,5.36,'#f9dcaa')
   for(let j of [.7,7.85,11.92,12.43,16.22])put(j,5.97,.31,5.97,j===11.92?wood:ivory)
   for(let s of [-1,1]){
     if(s===1)put(14.1,.37,2.72,.37,wood)
     for(let k of [-1,1]){
       box(tx+s*2.36,ty+14.33,tz+k*2.36,.51,4.02,.51,ivory)
       for(let y of [12.85,15.85])box(tx+s*2.36,ty+y,tz+k*2.36,.743,.27,.743,ivory)
       box(tx+s*2.64,ty+4.29,tz+k*2.64,.29,7.09,.29,ivory)
       beam([tx+s*3.44,ty+16.36,tz+k*3.44],[tx+s*.14,ty+21.25,tz+k*.14],.152,'#76968c')
       if(k===1)for(let i=-2;i<=2;i++){
         beam([tx+s*3.44,ty+16.356,tz+i*1.12],[tx+s*.14,ty+21.25,tz+i*.05],.061,'#4a7375')
         beam([tx+i*1.12,ty+16.356,tz+s*3.44],[tx+i*.05,ty+21.25,tz+s*.14],.061,'#4a7375')
       }
       box(tx+s*2.68,ty+4.26,tz+k*.91,.17,3.07,.78,navy)
       box(tx+k*.91,ty+4.26,tz+s*2.68,.78,3.07,.17,navy)
     }
     quad('#29586a',[tx-3.44,ty+16.34,tz+s*3.44],[tx+3.44,ty+16.34,tz+s*3.44],[tx+.14,ty+21.23,tz+s*.14],[tx-.14,ty+21.23,tz+s*.14])
     quad('#275266',[tx+s*3.44,ty+16.34,tz-3.44],[tx+s*3.44,ty+16.34,tz+3.44],[tx+s*.14,ty+21.23,tz+.14],[tx+s*.14,ty+21.23,tz-.14])
   }
   for(let i=0;i<4;i++){
     let a=i*PI*.5
     const rail=(u,y)=>[tx+2.37*sin(a)+u*cos(a),ty+y,tz+2.37*cos(a)-u*sin(a)]
     beam(rail(-2.16,13.43),rail(2.16,13.43),.105,wood)
     for(let k=-5;k<=5;k++)beam(rail(k*.361,12.63),rail(k*.361,13.42),.063,navy)
   }
   g.cyl(tx,ty+14.33,tz,.47,1.05,1.84,'#db9737',16)
   g.cyl(tx,ty+13.41,tz,1.06,1.3,.24,'#f6bd57',16)
   g.cyl(tx,ty+21.72,tz,.065,.09,1.55,wood)
   g.blob(tx,ty+22.5,tz,.28,.28,.28,'#f4c055',1)
 }
 clock()
 parent.userData.tick=towerClock(parent,tx,ty+10,tz)
 for(let i=0;i<512;i++){
   let x=r(-92,92),z=r(-106,-13),y=height(x,z)
   if(y<.7||y>36||abs(x-tx)<7&&abs(z-tz)<7||plots.some(([u,v])=>abs(x-u)<6&&abs(z-v)<6))continue
   let s=r(1.1,2.8),c=mix('#1e5f40','#91b32e',r(.07,.86))
   box(x,y-.13*s,z,s*.21,2.89*s,s*.21,'#765640')
   if(z<-63){
     g.blob(x,y+s,z,1.15*s,1.35*s,1.23*s,dim(c,.77),1)
     for(let k=0;k<4;k++)g.blob(x+cos(k*1.64)*.57*s,y+(1.2+k*.29)*s,z+sin(k*1.64)*s*.54,s*.9,s*.84,s*.88,dim(c,.81+k*.135),0,k)
   }else{
     g.blob(x,y+s*1.3,z,s*1.25,s*.88,s*1.19,dim(c,.68),1)
     for(let k=0;k<4;k++)g.blob(x+cos(k*1.6)*.69*s,y+s*r(1.53,2),z+sin(k*1.6)*.59*s,s*.84,s*.68,s*.93,dim(c,r(.94,1.28)),0,k)
   }
 }
 // Timber floating docks with through-cleats, tarred footings and mooring caps.
 const cord=(a,b,w,c)=>pier.beam(a,b,w,w,c,true)
 function jetty(x,z,w,d){
   const rise=w>d?.087:0,n=Math.ceil(Math.max(w,d)/4)
   pier.box(x,.57+rise,z,w,.37,d,'#624735')
   pier.box(x,.791+rise,z,w+.047,.108,d+.047,'#9f6743')
   const length=Math.max(w,d),count=Math.ceil(length/.37),step=length/count
   for(let i=0;i<count;i++){
     const u=(i+.5)*step-length*.5
     pier.box(x+(w<d?0:u),.909+rise,z+(w<d?u:0),w<d?w:step-.012,.153,w<d?step-.012:d,mix('#a06542','#e5b77e',detail(.11,.94)))
   }
   for(let k=0;k<=n;k++)for(let side of [-1,1]){
     let X=x+w*(w<d?side*.46:k/n-.5),Z=z+d*(w<d?k/n-.5:side*.46)
     if(w>d&&abs(X-Math.round(X/20)*20)<1.1)continue
     pier.cyl(X,.54,Z,.144,.165,1.79,wood,10)
     for(let y of [.4,1.149,1.339])pier.cyl(X,y,Z,.161,.161,.053,navy,10)
     pier.cyl(X,1.448,Z,.149,.18,.139,ivory,12)
     pier.cyl(X,1.515,Z,.07,.15,.056,'#f1e4c6',12)
     if(w<d&&k%2){
       pier.box(X-side*.25,1.02,Z,.164,.073,.233,navy)
       cord([X-side*.25,1.05,Z],[X-side*.25,1.152,Z],.071,steel)
       cord([X-side*.25,1.148,Z-.17],[X-side*.25,1.148,Z+.17],.057,steel)
     }
   }
 }
 jetty(0,19,84,2.42)
 for(let x of [-40,-20,0,20,40])jetty(x,20.46,2,29.08)
 for(let i=-12;i<12;i++){
   const x=i*4+2
   pier.box(x,1.74,6.087,3.778,.15,.16,'#78695b')
   pier.box(x,1.04,6.04,3.641,1.16,.113,dim('#958b73',detail(.74,1.16)))
   if(i%3===0){
     const buoy=new T.TorusGeometry(.39,.113,7,28)
     pier.shape(buoy,x,1.166,6.246,1,1,1,'#e65028')
     for(let s of [-1,1]){
       pier.box(x+s*.389,1.166,6.246,.245,.125,.24,ivory)
       pier.box(x,1.166+s*.389,6.246,.125,.241,.24,ivory)
     }
   }
 }
 function boat(x,z,s,accent,kind=0,dir=1){
   let at=(u,y,v)=>[x+u*s,y*s,z+dir*v*s],deck='#fffdf1'
   const put=(u,y,v,w,h,d,c)=>hull.box(...at(u,y,v),w*s,h*s,d*s,c)
   const wire=(a,b,w,c)=>hull.beam(at(...a),at(...b),w*s,w*s,c)
   const line=(a,b,c,d,col)=>plane(hull,col,at(...a),at(...b),at(...c),at(...d))
   const cross=[[-4.25,1.03],[-3.31,1.343],[-2,1.522],[0,1.574],[1.76,1.418],[2.76,1.177],[3.55,.885],[4.36,.486],[5.17,.024]]
   const lift=u=>.014*u*u
   const edge=(k,a,A,h=0)=>[k*A,1.235+lift(a)+h,a]
   for(let j=1;j<cross.length;j++){
     let [a,A]=cross[j-1],[b,B]=cross[j]
     line(edge(1,a,A),edge(1,b,B),edge(-1,b,B),edge(-1,a,A),'#c99769')
     for(let k of [-1,1]){
       const panel=(v,w,h,r)=>[k*w*r,h+lift(v)*h/1.235,v]
       for(let [y,Y,f,F,c] of [[-.3,.072,.65,.8,'#16334b'],[.072,.232,.8,.872,accent],[.232,.28,.872,.887,'#d9b575'],[.28,.68,.887,.965,'#cee3e5'],[.68,.992,.965,1,deck],[.992,1.117,1,1.008,accent],[1.117,1.245,1.008,1,deck]]){
         line(panel(a,A,y,f),panel(a,A,Y,F),panel(b,B,Y,F),panel(b,B,y,f),c)
       }
       wire(edge(k,a,A),edge(k,b,B),.081,'#a35a2b')
       wire(edge(k,a,A,.065),edge(k,b,B,.065),.058,deck)
       wire(edge(k,a,A,.447),edge(k,b,B,.447),.035,'#d9eceb')
       wire(edge(k,a,A,.235),edge(k,b,B,.235),.019,steel)
       wire(edge(k,a,A),edge(k,a,A,.46),.038,deck)
     }
   }
   const bow=cross.at(-1)
   wire(edge(1,...bow),edge(1,...bow,.472),.061,deck)
   wire([0,-.06,bow[0]],edge(1,...bow),.067,deck)
   put(0,.72,-4.209,2.057,1.459,.144,deck)
   put(0,.56,-4.38,1.786,.107,.32,'#8d5539')
   for(let j=-2;j<=2;j++)wire([j*.31,1.51,-4.21],[j*.31,1.31,-2.6],.021,wood)
   if(kind===2){
     // Open launch with a teak cockpit, benches and outboard.
     put(0,1.322,-.28,2.29,.13,5.74,'#68402e')
     for(const v of [-2.44,-.68,1.36])put(0,1.50,v,2.29,.184,.51,ivory)
     for(const k of [-1,1])put(k*1.12,1.421,-.26,.207,.28,5.48,accent)
     put(0,.82,-4.59,.49,1.43,.38,navy)
     put(0,1.57,-4.55,.71,.62,.76,'#335160')
     put(0,1.683,-4.55,.73,.096,.78,ivory)
   }else{
   put(0,1.359,-.273,2.49,.246,5.086,'#9a7352')
   put(0,1.592,-.296,2.31,.405,4.937,deck)
   put(0,2.25,-.52,2.135,.109,4.49,'#fff6d8')
   put(0,2.323,-.52,1.96,.038,4.23,deck)
   const glass=(a,b,c,d)=>{
     const lower='#12344b',upper='#5d99af'
     hull.quad(...[a,b,c,d].map((p,i)=>hull.vertex(...at(...p),i<2?lower:upper)))
   }
   for(const k of [-1,1]){
     const lower=[k*1.146,1.78,2.136],upper=[k*.997,2.232,1.665]
     const back=[k*1.146,1.78,-2.721],top=[k*.997,2.232,-2.695]
     glass(back,lower,upper,top)
     wire(back,top,.069,deck)
     wire(lower,upper,.091,deck)
     for(let j=1;j<5;j++){
       const u=j/5
       wire([k*1.152,1.757,-2.721+4.857*u],[k*1.01,2.243,-2.695+4.36*u],.065,ivory)
     }
     wire(back,lower,.067,navy)
     wire([k*.81,2.37,-2.34],[k*.81,2.37,1.11],.048,steel)
     for(const t of [-1.62,-.17,1.37]){
       const mount=at(k*1.168,1.577,t)
       hull.blob(...mount,.049*s,.138*s,.138*s,steel,1)
       hull.blob(...at(k*1.194,1.577,t),.044*s,.104*s,.104*s,navy,1)
     }
     for(let j of [-2,.48]){
       wire([k*1.562,1.71,j],[k*1.607,1.145,j],.023,wood)
       hull.blob(...at(k*1.623,.86,j),.156*s,.41*s,.162*s,deck,1)
       hull.cyl(...at(k*1.623,1.116,j),.095*s,.12*s,.103*s,navy,10)
     }
   }
   glass([-1.146,1.78,2.136],[1.146,1.78,2.136],[.997,2.232,1.665],[-.997,2.232,1.665])
   glass([-1.146,1.78,-2.721],[1.146,1.78,-2.721],[.997,2.232,-2.695],[-.997,2.232,-2.695])
   wire([0,1.784,2.154],[0,2.238,1.682],.057,deck)
   put(0,2.369,-1.05,1.075,.081,1.331,'#778b8e')
   put(0,2.424,-1.05,.94,.052,1.22,'#385975')
   if(kind===1){
     wire([0,2.34,.82],[0,3.21,.51],.098,steel)
     put(0,3.25,.51,.9,.22,.32,ivory)
     put(0,3.429,.51,.18,.182,.17,accent)
   }else{
   const h=r(8.5,10.65)
   wire([0,2.23,1.1],[0,h,1.1],.108,deck)
   wire([0,2.28,1.179],[0,h-.15,1.179],.034,steel)
   wire([0,h-.34,1.1],[0,1.65,5.113],.031,ivory)
   wire([0,h-.34,1.1],[0,1.49,-4.11],.029,ivory)
   wire([0,3.096,1.074],[0,3.143,-2.91],.107,'#d4d4bc')
   for(let i=0;i<12;i++){
     const v=.782-i*.299
     // Turn successive folds slightly. Identical unrotated icosahedra
     // shared long coplanar patches across the rolled canvas.
     hull.blob(...at(0,3.185,v),.188*s,.171*s,.38*s,dim(accent,.71+.12*sin(i)),0,i%2?.12:-.12)
     if(i%3===0)wire([0,3,v],[0,3.368,v],.039,ivory)
   }
   wire([-1.17,h*.623,1.1],[1.17,h*.623,1.1],.061,deck)
   for(let k of [-1,1]){
     wire([k*1.442,1.29,-.06],[k*1.168,h*.623,1.1],.021,'#b5cdc8')
     wire([k*1.168,h*.623,1.1],[0,h-.115,1.1],.024,'#99b0b1')
   }
   wire([0,3.194,-2.81],[0,h-.824,1.1],.021,steel)
   hull.tri(...[[0,h,1.1],[0,h-.57,1.1],[-r(.93,1.51),h-.21,.94]].map(p=>hull.vertex(...at(...p),x===4?'#ea473b':accent)))
   }
   }
   const end=Math.round(x/20)*20
   for(let v of [-3.3,3.3]){
     const [along,halfWidth]=cross[v<0?1:6]
     const start=at(...edge(Math.sign(end-x),along,halfWidth,.084))
     const index=Math.round(((z+dir*along*s)-5.92)/3.635)
     const stop=[end+Math.sign(x-end)*.92,1.196,5.92+3.635*index]
     const center=[(start[0]+stop[0])*.5,.887,(start[2]+stop[2])*.5]
     cord(start,center,.046,'#b58d64');cord(center,stop,.046,'#b58d64')
   }
 }
 for(let x of [-36,-24,-16,-4,4,16,24,36]){
   if(x!==-16&&x!==24){
     const kind=[-4,36].includes(x)?2:(x===4||x===-36?1:0)
     boat(x,r(11.59,12.31),kind===2?.641:r(.77,1),pick(shades),kind,x<0?-1:1)
   }
   if(x!==16&&x!==-24){
     const kind=x===24?2:(x===-16||x===36?1:0)
     boat(x,r(26.74,28.72),kind===2?.68:r(.86,1.16),pick(shades),kind,x===-16||x===36?-1:1)
   }
 }
 const buildings=g.mesh(parent,surfaces('walls')),boats=hull.mesh(parent,surfaces('hull')),roofMesh=tiles.mesh(parent,surfaces('tiles'))
 for(const m of [buildings,roofMesh])m.userData.shoreIndices=m.geometry.index.count
 for(const m of [buildings,boats,roofMesh,pier.mesh(parent,surfaces('wharf'))])m.receiveShadow=m.castShadow=true
}
// Basalt ridges behind the pine-covered slopes.
export function headlands(parent){
 const r=rand(434),g=new Batch()
 // Folded ridges and curved valleys
 // carry the green of the coast up into the exposed slate outcrops.
 const sat=T.MathUtils.smoothstep
 function terrain(x,z){
   const t=-z
   const ramp=sat(t+6*sin(.14*x),111,180)
   const channel=x+15*sin(.057*t+.021*x)+1.72*sin(.18*x+.061*t)
   const skyline=72+17*cos(.044*channel+.32)+10*cos(.102*channel-.3)+3.2*sin(.17*channel)+1.38*cos(.39*channel)
   const shape=skyline*ramp*(1.-sat(t,179,249))
   const shelf=(4.32*sin(channel*.214)+3.3*cos(.252*t+.22*x)+1.14*sin(x*.46+z*.37))*ramp
   const lower=12*sat(t,93,119)+6*sin(.12*x+.096*t)+3*cos(.15*t-.36*x)
   return (shape+shelf+lower)*sat(t,90,116)*(1-sat(abs(x),132,198))*(1.-sat(t,215,250))-4
 }
 let last
 for(let row=0;row<=93;row++){
   const now=[]
   for(let i=0;i<=218;i++){
     const x=(i-109)*1.86+r(-.32,.32),z=-90-row*1.75+r(-.3,.3)
     const y=terrain(x,z)
     const slope=Math.hypot(terrain(x+1,z)-y,terrain(x,z+1)-y)
     const canopy=mix('#1c5749','#a6bc55',.44+.17*sin(.15*x+.22*z)+.18*sin(z*.14)+r(-.18,.18))
     const cliff=mix('#455675','#ccbea2',.63+.13*sin(.21*x+.31*z)+r(-.11,.11))
     const exposure=sat(slope+.59*sin(x*.14),.95,2.44)*sat(y,10,54)
     now.push(g.vertex(x,y,z,mix(canopy,cliff,exposure)))
   }
   if(last)for(let j=0;j<now.length-1;j++)g.quad(last[j],last[j+1],now[j+1],now[j])
   last=now
 }
 // Sample the actual jittered triangles. Reject exposed crests and cliffs
 // before placing the darker undergrowth and overlapping sunlit crowns.
 const triangles=g.idx.length/3
 const pos=i=>new T.Vector3().fromArray(g.p,3*g.idx[i])
 for(let i=0;i<3400;i++){
   const j=3*Math.floor(r(0,triangles*.61))
   const a=pos(j),b=pos(j+1).sub(a),c=pos(j+2).sub(a)
   const normal=new T.Vector3().crossVectors(b,c).normalize()
   if(normal.y<.64)continue
   const u=Math.sqrt(r()),v=r()
   const {x,y,z}=a.addScaledVector(b,u*(1-v)).addScaledVector(c,u*v)
   if(y<1||y>54+5*sin(.13*x)||abs(x)>155||z<-175)continue
   if(Math.min(terrain(x+3,z),terrain(x-3,z),terrain(x,z+3),terrain(x,z-3))<y-4.1)continue
   const h=r(1.45,4.45)*(1-.34*sat(y,28,54))
   const tint=mix('#174d42','#90b63f',r(.13,.73)+.12*cos(.18*x+.23*z))
   g.blob(x,y+h*.24,z,h*.91,h*.89,h*.87,dim(tint,.75),0,x)
   for(let k=0;k<3;k++){
     const angle=x+k*2.095
     g.blob(x+h*.33*cos(angle),y+h*(.58+k*.17),z+h*.33*sin(angle),h*.64,h*.62,h*.66,dim(tint,.93+k*.16),0,angle)
   }
 }
 const ridges=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
 ridges.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 ridge;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nridge=position;')
   shader.fragmentShader=`varying vec3 ridge;
     float rn(vec2 v){vec3 f=fract(v.xyx*.1031);f+=dot(f,f.yzx+33.33);return fract((f.x+f.y)*f.z);}
     float rock(vec2 p){
       vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
       return mix(mix(rn(i),rn(i+vec2(1,0)),f.x),mix(rn(i+vec2(0,1)),rn(i+vec2(1)),f.x),f.y);
     }
   `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 p=vec2(ridge.x+.43*ridge.z-.073*ridge.y,ridge.y*.32+.061*ridge.z);
   float pixel=length(fwidth(p));
   float strata=rock(p*.4)+mix(rock(p*1.3),.5,smoothstep(.31,.8,pixel))*.57+
     mix(rock(p*5.2),.5,smoothstep(.055,.185,pixel))*.34;
   diffuseColor.rgb*=.64+.4*strata;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.27,.24),.27*smoothstep(.9,1.28,strata)*(1.-smoothstep(21.,67.,ridge.y)));
   `).replace('#include <fog_fragment>',`#include <fog_fragment>
     gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.23*(1.-smoothstep(15.,74.,ridge.y)));
   `)
 }
 g.mesh(parent,ridges).userData.shoreIndices=triangles*3
}
