import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {rand,tau} from './forms.js'

// The dial is printed separately from the mechanism. Keep the indices on a
// mipmapped surface so they stay continuous from the platform to the train.
let print
function dialPrint(){
 if(print)return print
 const paper=document.createElement('canvas')
 paper.width=paper.height=2048
 const c=paper.getContext('2d'),r=rand(76)
 c.translate(1024,1024)
 const field=c.createLinearGradient(-370,-920,360,840)
 field.addColorStop(0,'#c4d6ce')
 field.addColorStop(.34,'#f3f0de')
 field.addColorStop(.76,'#fff6db')
 field.addColorStop(1,'#f3e7ca')
 c.fillStyle=field;c.fillRect(-1024,-1024,2048,2048)
 const vignette=c.createRadialGradient(-8,30,675,0,9,1022)
 vignette.addColorStop(0,'#30485200')
 vignette.addColorStop(.59,'#5a513403')
 vignette.addColorStop(.84,'#112c3f21')
 vignette.addColorStop(1,'#001924c7')
 c.fillStyle=vignette;c.fillRect(-1024,-1024,2048,2048)
 for(let i=0;i<14800;i++){
  c.fillStyle=i%3?'#79532a0b':'#ffffff38'
  const x=r(-1010,1010),y=r(-1010,1010),a=r(.6,2.5)
  c.fillRect(x,y,a,a)
 }
 const ink='#152c32'
 function ring(radius,width,color){
   c.beginPath();c.arc(0,0,radius,0,tau);c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 ring(947,3.4,'#6d6c56')
 ring(938,1.5,'#958965')
 for(let j=0;j<60;j++){
   c.save();c.rotate(tau*j/60)
   const big=j%5===0,quarter=j%15===0
   const width=quarter?32:big?25:8,length=quarter?107:big?93:44
   c.fillStyle=ink;c.fillRect(-width/2,-922,width,length)
   c.restore()
 }
 c.textAlign='center';c.textBaseline='middle'
 c.font='bold 196px "Helvetica Neue",Arial,sans-serif'
 for(let j=1;j<=12;j++){
   const a=j*tau/12
   c.save();c.translate(687*Math.sin(a),-687*Math.cos(a)+9);c.scale(.91,1)
   c.fillStyle='#fffbe5';c.fillText(j,0,3)
   c.fillStyle=ink;c.fillText(j,0,0);c.restore()
 }
 // A small winged wheel, matching the colours of the Aomi line.
 c.save();c.translate(0,-384)
 ring(34,7,'#295055');ring(18,5,'#295055')
 for(const sign of [-1,1])for(let k=0;k<3;k++){
   c.fillStyle='#295055';c.fillRect(sign*42,k*15-21,sign*(76-17*k),8)
 }
 c.fillStyle='#284348';c.font='600 43px "Helvetica Neue",Arial,sans-serif'
 c.fillText('A O M I',0,76)
 c.restore()
 c.fillStyle='#56635e';c.font='500 32px "Hiragino Kaku Gothic ProN","PingFang SC",sans-serif'
 c.fillText('海 岸 鉄 道',0,399)
 const tex=new T.CanvasTexture(paper)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
 print=tex
 return print
}

// Both clocks show local story time, not the visitor's system clock.
function storySeconds(t){return 4*3600+15*60+47+t}
function setTime(hour,minute,seconds){
 hour.rotation.z=-tau*(seconds%43200)/43200
 minute.rotation.z=-tau*(seconds%3600)/3600
}

// The tower faces have distinct local frames. Simply mirroring one world
// space hand would make two sides of the tower run counterclockwise.
export function towerClock(parent,x,y,z){
 const body=new T.Group()
 body.position.set(x,y,z)
 parent.add(body)
 const plate=new T.Mesh(new T.CircleGeometry(1.706,96),
   new T.MeshPhongMaterial({map:dialPrint(),emissive:0xffcf83,emissiveIntensity:.06,shininess:7,specular:0x111514}))
 const navy=new T.MeshPhongMaterial({color:0x163c48,specular:0x6a988d})
 const gold=new T.MeshPhongMaterial({color:0xd2a461,specular:0xffdb77})
 const ink=new T.MeshLambertMaterial({color:0x112b34})
 const face=new T.Group()
 const base=new T.Mesh(new T.CylinderGeometry(1.902,1.93,.177,96),navy)
 base.rotation.x=Math.PI/2
 base.position.z=2.733
 plate.position.z=2.845
 const lip=new T.Mesh(new T.TorusGeometry(1.74,.055,10,96),gold)
 lip.position.z=2.836
 face.add(base,plate,lip)
 const hand=(w,l,h)=>{
   const pivot=new T.Group()
   const blade=new T.Mesh(new T.BoxGeometry(w,l,.044),ink)
   blade.position.y=l*.5-.1
   pivot.position.z=h
   pivot.add(blade);face.add(pivot)
   return pivot
 }
 const hour=hand(.145,.97,2.911),minute=hand(.092,1.525,2.975)
 const pin=new T.Mesh(new T.CylinderGeometry(.101,.101,.07,24),gold)
 pin.rotation.x=Math.PI/2;pin.position.z=3.018;face.add(pin)
 const sides=[]
 for(let i=0;i<4;i++){
   const side=face.clone()
   side.rotation.y=i*Math.PI/2
   body.add(side)
   sides.push([side.children[face.children.indexOf(hour)],side.children[face.children.indexOf(minute)]])
 }
 return (time,dusk)=>{
   plate.material.emissiveIntensity=.06+.45*dusk
   for(const [h,m] of sides)setTime(h,m,storySeconds(time))
 }
}

// Coordinates in metres. +Z is the public side of the instrument.
export function stationClock(st,sky){
 const group=new T.Group()
 group.name='Aomi platform clock'
 group.position.set(2.8,3.48,4.22)
 group.rotation.y=Math.PI
 st.add(group)
 const night={value:0},angles={value:new T.Vector3()}
 function place(parent,geometry,mat,x=0,y=0,z=0){
   const m=new T.Mesh(geometry,mat);m.position.set(x,y,z);parent.add(m);return m
 }
 const phong=(color,specular=0x55616a,shininess=32)=>new T.MeshPhongMaterial({color,specular,shininess})
 const enamel=phong(0x15555b,0x91aeae,42)
 const rim=phong(0x0b303b,0x8398a4,57)
 const brass=phong(0xc49552,0xffe09d,48)
 const metal=phong(0xbfc3ae,0xeafcff,72)
 const rubber=phong(0x101d21,0x25363a,24)
 const dark=phong(0x102434,0x455563,38)
 const red=phong(0xca3423,0xff9064,48)
 // Broad highlights from the platform opening across the rolled edges.
 for(const mat of [rim,enamel,metal,brass]){
   mat.onBeforeCompile=s=>{
     s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
       vec3 rv=transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normal),viewMatrix);
       float strip=1.-smoothstep(.065,.21,abs(rv.y+.07));
       float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
       outgoingLight+=vec3(.46,.68,.82)*(.06+.59*edge)*(.09+.87*strip);
       outgoingLight+=vec3(1.,.78,.44)*(.12+.32*edge)*smoothstep(.6,1.,rv.x);
       #include <opaque_fragment>`)
   }
 }
 function block(w,h,d,radius,mat,x,y,z){
   return place(group,new RoundedBoxGeometry(w,h,d,4,radius),mat,x,y,z)
 }
 function disk(r,d,z,mat,parent=group,x=0,y=0){
   const mesh=place(parent,new T.CylinderGeometry(r,r,d,r<.08?40:160),mat,x,y,z)
   mesh.rotation.x=Math.PI/2
   return mesh
 }
 const ring=(radius,tube,z,mat)=>place(group,new T.TorusGeometry(radius,tube,16,176),mat,0,0,z)
 // Two flanged supports, a folded seam around the body and a removable lid.
 for(const x of [-.41,.41]){
   for(const [y,r,h,m] of [[.92,.037,.26,rim],[.8,.069,.082,enamel],[.767,.088,.031,brass],[.924,.073,.053,enamel]]){
     place(group,new T.CylinderGeometry(r,r,h,24),m,x,y,0)
   }
   block(.22,.055,.255,.018,rim,x,.962,0)
 }
 const housing=block(1.524,1.524,.338,.113,enamel,0,0,-.03)
 housing.castShadow=true
 block(1.515,1.515,.055,.027,rubber,0,0,.089)
 block(1.536,1.536,.156,.077,rim,0,0,.177)
 block(1.49,1.49,.103,.051,enamel,0,0,.218)
 for(const x of [-.653,.653])for(const y of [-.653,.653]){
   disk(.033,.012,.274,rim,group,x,y)
   disk(.022,.012,.282,metal,group,x,y)
   block(.032,.004,.003,.001,rubber,x,y,.289).rotation.z=2.46*x+1.2*y
 }
 disk(.706,.024,.279,rim)
 ring(.701,.009,.29,brass)
 ring(.677,.024,.301,metal)
 ring(.652,.015,.30,rubber)
 const radius=.653
 const face=phong(0xffffff,0x11100b,22)
 face.map=dialPrint()
 face.onBeforeCompile=s=>{
   s.uniforms.angles=angles;s.uniforms.dusk=night
   s.fragmentShader=`
     uniform vec3 angles;
     uniform float dusk;
     float occlusion(vec2 p,float a,float len,float width,float gap){
       vec2 q=p-vec2(-.55,-.84)*gap;
       vec2 d=vec2(-sin(a),cos(a));
       float u=clamp(dot(q,d),-.05,len);
       float v=length(q-d*u);
       float penumbra=gap*.38+.002;
       return 1.-smoothstep(width-penumbra,width+penumbra,v);
     }
   `+s.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 p=(vMapUv-.5)*1.306;
     float shade=.34*occlusion(p,angles.x,.330,.025,.016)
               +.30*occlusion(p,angles.y,.528,.015,.028)
               +.18*occlusion(p,angles.z,.588,.004,.04);
     float core=length(p-vec2(-.008,-.014));
     float occl=1.-.34*(1.-smoothstep(.026,.062,core));
     float recess=length(p+vec2(-.015,.021));
     occl*=1.-.46*smoothstep(.57,.667,recess);
     // Warm light inside the case at sunset.
     outgoingLight=(outgoingLight*.66+diffuseColor.rgb*mix(vec3(.294,.295,.245),vec3(.51,.32,.132),dusk))
                   *occl*(1.-shade);
     #include <opaque_fragment>`)
 }
 place(group,new T.CircleGeometry(radius,192),face,0,0,.292)
 function hand(points,z,material){
   const pivot=new T.Group();group.add(pivot);pivot.position.z=z
   const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
   const blade=new T.ExtrudeGeometry(shape,{depth:.005,bevelEnabled:true,bevelThickness:.0013,bevelSize:.0012,bevelSegments:2})
   place(pivot,blade,material)
   return pivot
 }
 const hour=hand([[-.02,-.054],[-.03,.045],[-.024,.317],[0,.349],[.024,.317],[.03,.045],[.02,-.054]],.306,dark)
 const minute=hand([[-.014,-.064],[-.017,.04],[-.011,.513],[0,.542],[.011,.513],[.017,.04],[.014,-.064]],.32,dark)
 const second=hand([[-.005,-.152],[-.0034,.599],[.0034,.599],[.005,-.152]],.333,red)
 place(second,new T.TorusGeometry(.026,.006,10,44),red,0,-.121,.003)
 disk(.038,.015,.304,brass);disk(.027,.025,.338,brass)
 disk(.017,.009,.354,dark);disk(.007,.006,.361,brass)
 // The protective crystal is a shallow spherical cap. Use the same sky
 // panorama as the ocean and attenuate it under the shadow of the eaves.
 const lens=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{dayMap:sky.clouds,duskMap:sky.evening,dusk:night,clock:sky.t},
   vertexShader:`
     varying vec3 eye,normalW;
     varying vec2 local;
     void main(){
       local=position.xy;
       normalW=mat3(modelMatrix)*normal;
       vec4 mv=modelViewMatrix*vec4(position,1.);
       eye=-mv.xyz*mat3(viewMatrix);
       gl_Position=projectionMatrix*mv;
     }`,
   fragmentShader:`
     varying vec3 eye,normalW;
     varying vec2 local;
     uniform sampler2D dayMap,duskMap;
     uniform float dusk,clock;
     void main(){
       vec3 r=reflect(-normalize(eye),normalize(normalW));
       float el=asin(clamp(r.y,0.,1.));
       vec2 st=vec2(atan(r.x,-r.z)*.159154943+.62+.006*sin(clock*.019),el*.95493);
       float lod=clamp(log2(max(5.657,1304.*length(fwidth(r)))),2.5,10.);
       vec3 sky=mix(textureLod(dayMap,st,lod).rgb,textureLod(duskMap,st,lod).rgb,dusk);
       float opening=smoothstep(-.06,.13,r.y)*(1.-smoothstep(.42,.57,r.y+.1*r.x));
       float light=smoothstep(.61,.99,sky.r);
       float edge=smoothstep(.51,.651,length(local));
       float streak=1.-smoothstep(.005,.063,abs(r.x-.43*r.y+.51));
       float intensity=.015+.045*edge+opening*(.069+.078*light)+.10*streak*opening;
       intensity*=.42+.58*smoothstep(.10,.5,length(local));
       vec3 reflection=mix(vec3(.23,.375,.43),sky*sky,opening)+vec3(.55,.69,.72)*streak;
       gl_FragColor=vec4(reflection,intensity);
     }`
 })
 const cap=new T.SphereGeometry(2.25,128,32,0,tau,0,Math.asin(.644/2.25))
 cap.rotateX(Math.PI/2);cap.translate(0,0,-2.25)
 const crystal=place(group,cap,lens,0,0,.415)
 crystal.renderOrder=4
 return (time,dusk)=>{
   night.value=dusk
   // Keep the original afternoon setting. The three arbors share the same
   // simulation clock, including pause, film scrubbing and speed changes.
   const seconds=storySeconds(time)
   const frac=seconds-Math.floor(seconds)
   const beat=Math.floor(seconds)-1+T.MathUtils.smoothstep(frac,0,.093)+
     (frac>.093 ? .045*Math.sin((frac-.093)*40)*Math.exp(-(frac-.093)*24) : 0)
   setTime(hour,minute,seconds)
   second.rotation.z=-tau*(beat%60)/60
   angles.value.set(hour.rotation.z,minute.rotation.z,second.rotation.z)
 }
}
