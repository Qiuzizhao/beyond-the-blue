import {boundSolids} from './visibility.js'
import {frameClock,frameBudget} from './cadence.js'
import {shoreClearance} from './clearance.js'
import {stabilizeSurfaces} from './stability.js'
import {forestLight} from './foliage.js'
import {makeMirror} from './mirror.js'
import {beacon} from './beacon.js'
import {harbor,headlands} from './harbor.js'
import {fields as flowerField,fieldHeight} from './summer.js'
import {filmDuration,timings,stage,inside,front,cutAt,shotCamera} from './cinema.js'
import * as T from 'three'
import {rail,length,track,angle,rand,sin,cos} from './forms.js'
import {createTrain} from './train.js'
import {createSea} from './sea.js'
import {makeOptics} from './optics.js'
import {viaduct,railLight} from './railway.js'
import {island,boat,flock} from './coast.js'
import {makeHill,meadow,ground} from './meadow.js'
import {soundscape} from './sound.js'
import {soundtrack} from './music.js'
stabilizeSurfaces()
const $=sel=>document.querySelector(sel),canvas=$('#world')
const V=(x,y,z)=>new T.Vector3(x,y,z),clamp=T.MathUtils.clamp
const scene=new T.Scene(),cam=new T.PerspectiveCamera(42,1,.065,2400)
cam.layers.enable(1)
let renderer
try{
 const options={antialias:false,alpha:false,powerPreference:'high-performance'}
 const context=canvas.getContext('webgl2',options)
 const reversedDepthBuffer=!!context.getExtension('EXT_clip_control')
 renderer=new T.WebGLRenderer({canvas,context,...options,reversedDepthBuffer})
 // The reflection pass copies this projection before the first main draw.
 cam._reversedDepth=renderer.capabilities.reversedDepthBuffer
 cam.updateProjectionMatrix()
}catch(e){$('#notice').textContent='无法启动 WebGL 2，请开启浏览器硬件加速后刷新页面。';throw e}
renderer.shadowMap.enabled=true
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.type=T.PCFShadowMap
scene.background=new T.Color(0x99dff7)
scene.fog=new T.FogExp2(0xb8e6fd,.00254)
const sun=new T.DirectionalLight(0xfff1d6,2.2)
sun.castShadow=true
sun.shadow.mapSize.setScalar(Math.min(renderer.capabilities.maxTextureSize,matchMedia("(pointer:coarse)").matches?1536:3072))
Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:2,far:153})
sun.shadow.bias=-.00023;sun.shadow.normalBias=.018;sun.shadow.radius=1.55
const ambient=new T.HemisphereLight(0xe2f4ff,0xacbddc,2.03)
const fill=new T.DirectionalLight(0xfff5e0,1.18)
fill.position.set(35,54,-44)
scene.add(sun,sun.target,ambient,fill)
const sea=createSea(scene),train=createTrain(sea.sky.material.uniforms)
const reflect=makeMirror(scene,renderer,sea),expose=makeOptics(renderer,train.cars)
scene.add(...train.cars)
const blocks=[],r=rand(305)
function block(center,range=550,horizon=0){
 const root=new T.Group()
 scene.add(root);blocks.push({root,center,range,horizon})
 return root
}
for(let j=0;j<24;j++){
 const X=j*96-48
 viaduct(block(X+48,820),X)
 for(let sign of [-1,1]){
   let x=X+r(-33,33),z=sign*r(395,534)-29
   if(j%3!==2)island(block(x,755,65),x,z,r(66,148),r(53,91),r(14,37),'far',j*3+sign).traverse(o=>{if(o.isMesh)o.layers.set(1)})
 }
}
// Both lighthouse copies share materials and uniforms.
const beaconLight=beacon(block(-144,840,34),-144,-90)
beacon(block(1190,840,34),1190,82)
const wharf=new T.Group();wharf.position.set(810,0,-176);const portBlock=block(810,942,148)
portBlock.add(wharf);harbor(wharf);headlands(wharf)
portBlock.userData.tick=wharf.userData.tick
for(const [x,z,w,d,h,type] of [
 [358,-207,60,46,18,'small'],[424,54,56,36,18,'village'],[670,89,68,47,28,'small'],
 [845,58,107,56,38,'small'],[1290,-223,67,35,18,'small'],[1482,-169,53,30,14,'village'],
 [1586,124,67,41,23,'small'],[1792,-196,77,39,16,'small'],[1945,141,54,32,14,'village']
])island(block(x,875,62),x,z,w,d,h,type,x)
const fields=[],hill=makeHill()
for(let x of [338,870,1446,1842]){
 fields.push(x)
 const root=block(x,842,22),land=hill.clone()
 land.position.set(x,0,track(x));land.rotation.y=angle(x)
 root.add(land)
 root.userData.field=land
 land.children[1].layers.set(1)
}
for(let mid of [576,1632])flowerField(block(mid,850,24),mid,sea.sky.material.uniforms)
for(let [x,z,s] of [[27,-118,1.18],[77,-159,.61],[135,65,.96],[245,-163,1],[379,-130,.8],[635,-115,1.03],[724,-163,.7],[768,-107,.86],[804,-97,1.05],[845,-124,.71],[916,-137,.77],[1006,64,1],[1246,-140,1.3],[1310,49,1.64],[1507,89,.71],[1738,-137,.89],[1908,-106,1.05],[-253,85,1.27]]){
 const root=block(x,752,24)
 root.userData.animate=boat(root,x,z,s,r(-.72,.72),x)
}
for(let x of [-21,231,430,696,810,1056,1297,1660,1848,2010]){
 const root=block(x,620)
 root.userData.animate=flock(root,x,r(13.4,17.6),track(x)-r(5,15),5,x+63)
}
const clearance=shoreClearance(scene)
// shoreClearance has already initialized all local and world transforms.
// Keep moving groups and clock hands live. Static descendants still inherit
// changes to their parent when a tile wraps or sinks below the horizon.
scene.matrixAutoUpdate=false
for(const {root} of blocks){
 root.matrixAutoUpdate=false
 if(!root.userData.animate&&!root.userData.tick)root.traverse(o=>o.matrixAutoUpdate=false)
 if(root.userData.flowers)root.userData.flowers.layers.set(1)
 boundSolids(root)
}
for(const car of train.cars)car.traverse(o=>{if(o!==car)o.matrixAutoUpdate=false})
const sunlight=new T.Color(0xffefc9),twilight=new T.Color(0xff9751),blueMist=new T.Color(0xb8e6fd),pinkMist=new T.Color(0xffaa99)
const noon=new T.Color(0xe2f4ff),violet=new T.Color(0xaf99cd)
let dusk=0,manual=0,cabin=0,filmLight=false,override=false,cut=-1
let dirty=true,started=false,ready=false
let time=0,x=0,mode=2,playing=true,speed=1,shot=0,aspect=1
const sunsetEntry=document.body.hasAttribute('data-sunset')||location.hash==='#sunset'
let yaw=0,pitch=0,zoom=1,freeYaw=0,freePitch=0,awake
const keys=new Set(),free=V(0,0,0),look=V(),dir=V(),side=V(),Y=V(0,1,0)
const modes=[...document.querySelectorAll('nav button')]
const hints=['拖动旋转 · 滚轮缩放','拖动环视 · 滚轮变焦','自动运镜 · 双击切镜','拖动环视 · WASD 移动 · Q/E 升降']
const compact=matchMedia('(pointer:coarse)')
const qualityNames=['高清','超清','流畅']
const clock=frameClock(),budget=frameBudget()
let quality=0,needsResize=false,lost=false,scrubbing=false,seeked=false
const deviceMax=Math.min(renderer.capabilities.maxTextureSize,renderer.getContext().getParameter(WebGL2RenderingContext.MAX_RENDERBUFFER_SIZE))
function resize(){
 const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
 const limit=(compact.matches?[3.25,4.45,1.55]:[6.4,8.35,2.15])[quality]*1e6
 const desired=[Math.max(devicePixelRatio,1.6),Math.max(devicePixelRatio*1.25,2),1][quality]
 const scale=Math.min(desired,[2.5,3.25,1][quality],deviceMax/Math.max(w,h),Math.sqrt(limit/(w*h)))*(quality===1?1:budget.scale)
 needsResize=false
 if(renderer.getPixelRatio()!==scale||canvas.width!==Math.floor(w*scale)||canvas.height!==Math.floor(h*scale)){
   expose.reset()
   renderer.setDrawingBufferSize(w,h,scale)
 }
 dirty=true
 cam.aspect=aspect=w/h
 cam.updateProjectionMatrix()
 const q=$('#quality')
 q.textContent=qualityNames[quality]
 const msg='画质 '+q.textContent+' · '+canvas.width+' × '+canvas.height+'，切换至'+qualityNames[(quality+1)%3]+' · 版本 12.12j'
 q.title=msg+' (R)'
 q.setAttribute('aria-label',msg)
}
resize()
addEventListener('resize',()=>{budget.reset();needsResize=true})
$('#quality').onclick=()=>{quality=(quality+1)%3;budget.reset();needsResize=true}
function dissolve(){
 if(started&&!lost&&!needsResize&&!matchMedia('(prefers-reduced-motion: reduce)').matches)expose.dissolve()
 else expose.reset()
}
function select(m){
 if(musicBlocked&&!lost)$('#notice').textContent=''
 if(m!==mode)dissolve()
 else expose.reset()
 cut=-1;override=false;scrubbing=seeked=false
 document.body.dataset.mode=m
 if(mode===2&&m!==2){manual=+(dusk>.5);document.body.classList.remove('idle')}
 if(m===2){musicBlocked=false;activity()}
 dirty=true
 if(m===3){
   if(mode===3||mode===1||(mode===2&&[5,6,12,14,17,18].includes(cutAt(shot)))){free.set(x+22,17,track(x)+32);dir.set(-.73,-.2,-.65).normalize()}
   else{free.copy(cam.position);cam.getWorldDirection(dir)}
   freeYaw=Math.atan2(dir.x,-dir.z);freePitch=Math.asin(dir.y)
 }
 const wasFilm=mode===2
 mode=m;yaw=0;pitch=0;zoom=1;shot=0
 if(score&&wasFilm!==(m===2)&&sound)audio.toggle(m!==2)
 syncMusic(true)
 volume()
 modes.forEach((b,i)=>b.setAttribute('aria-pressed',i===m))
 $('#hint span').textContent=hints[m]
}
modes.forEach((b,i)=>b.onclick=()=>select(i))
function point(u,y,z){
 let a=angle(x)
 return V(x+u*cos(a)+z*sin(a),y,track(x)-u*sin(a)+z*cos(a))
}
// Keep the camera clearance continuous across the waterline. A binary
// land test used to raise even a nearly submerged slope in a single frame.
function cameraFloor(height){
 const rise=Math.max(0,height-cam.position.y)
 cam.position.y+=rise
 if(mode===3){free.y+=rise;look.y+=rise}
}
function camera(dt){
 let fov=42,ratio=clamp(1.61/aspect,1,1.99)
 if(mode===0){
   // Ease the lens out on tight bends to keep the train and the sun track in shot.
   const curve=T.MathUtils.smoothstep(angle(x),.08,.46)
   const tall=ratio-1,a=1.721+.23*tall+yaw-.083*curve,p=.087+pitch
   const d=(56+9*tall-6*curve)*zoom
   const offset=-5
   look.copy(point(offset,7.28,-12.8+tall*9.7))
   cam.position.copy(point(offset+d*sin(a)*cos(p),Math.max(.6,look.y+d*sin(p)),(-12.8+tall*9.7)+d*cos(a)*cos(p)))
   fov=42+tall*13+10*curve
 }else if(mode===1){
   if(cabin===0)inside(train.cars[1],[-.57,2.29,-.10],[-.095,2.17,-1.35],cam,look,yaw,pitch)
   if(cabin===1)inside(train.cars[1],[-6.94,2.23,0],[5.8,2.12,-.5],cam,look,yaw,pitch)
   if(cabin===2)front(x,cam,look,yaw,pitch)
   fov=((cabin===0?56:63)+7*(ratio-1))*zoom
 }else if(mode===2){
   fov=shotCamera(shot,cam,look,train,x,point)+(ratio-1)*17
   if(cut===2){
     fov=2*T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(fov*.5))/Math.min(1,aspect)))
   }
   // Horizontal cropping in portrait must not leave the locomotive out
   // of the frame. Preserve each shot's elevation and dolly path.
   if(aspect<1.33&&[3,4,11,13,15,16,20].includes(cut)){
     const bias=cut===4||cut===16 ? 5 : cut===11 ? -2 : -6
     subject.set(bias,0,0).applyQuaternion(train.cars[0].quaternion).add(train.cars[0].position)
     subject.sub(cam.position);heading.subVectors(look,cam.position)
     const k=1-T.MathUtils.smoothstep(aspect,.48,1.33)
     const delta=Math.atan2(heading.z*subject.x-heading.x*subject.z,heading.x*subject.x+heading.z*subject.z)
     heading.applyAxisAngle(Y,delta*k)
     look.copy(cam.position).add(heading)
   }
 }else{
    dir.set(sin(freeYaw)*cos(freePitch),sin(freePitch),-cos(freeYaw)*cos(freePitch))
    side.crossVectors(dir,Y).normalize()
    let s=dt*(keys.has('ShiftLeft')?43:14)
    const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
    free.addScaledVector(dir,s*axis('KeyW','KeyS')).addScaledVector(side,s*axis('KeyD','KeyA'))
    free.y=clamp(free.y+s*axis('KeyE','KeyQ'),.35,150);free.z=clamp(free.z,-280,220)
    cam.position.copy(free);look.copy(free).add(dir);fov=56
    cameraFloor(clearance(free))
 }
 if(mode===0||mode===3){
   // Project onto the rail curve to invert frame(u,d) used by the field mesh.
   // The nearest track station differs from world X on the outside of a bend.
   const eye=cam.position
   let station=eye.x
   for(let i=0;i<3;i++){
     const a=angle(station),c=cos(a)
     station+=c*((eye.x-station)*c-(eye.z-track(station))*sin(a))
   }
   const tangent=angle(station)
   const offset=(eye.x-station)*sin(tangent)+(eye.z-track(station))*cos(tangent)
   for(let mid of [576,1632]){
     let dx=station-mid;dx-=Math.round(dx/length)*length
     cameraFloor(fieldHeight(dx,offset,mid)+1.55)
   }
   for(let mid of fields){
     let dx=cam.position.x-mid;dx-=length*Math.round(dx/length)
     if(Math.abs(dx)>92)continue
     let dz=cam.position.z-track(mid),a=angle(mid),u=dx*cos(a)-dz*sin(a),w=dx*sin(a)+dz*cos(a)
     const b=1-(u/46)**2-((w-32)/21)**2
     if(b<=-.65)continue
     // Round off the steep tangent at the edge of the ellipsoidal hill.
     const edge=9.15*Math.sqrt(.5*(b+Math.hypot(b,.12)))-.64
     const h=Math.max(ground(u,w),edge)
     cameraFloor((h+1.7+1.8*T.MathUtils.smoothstep(w,25,29))*T.MathUtils.smoothstep(b,-.65,-.08))
   }
 }
 if(mode===0){
   const d=Math.abs(cam.position.z-track(cam.position.x))
   if(d<5)cam.position.y=Math.max(cam.position.y,11.8*(1-T.MathUtils.smoothstep(d,2,5)))
 }
 cam.lookAt(look)
 // A cabin needs centimetre clearance. Outdoors, allocate most depth
 // precision to track fasteners, roofs and the distant viaduct instead.
 const close=(mode===1&&cabin!==2)||(mode===2&&[5,6,12,17,18].includes(cut))
 const low=mode===1||mode===2&&[1,2,14,16].includes(cut)
 const near=close ? .055 : mode===3 ? .20 : low ? .38 : .95
 if(fov!==cam.fov||near!==cam.near){cam.fov=fov;cam.near=near;cam.updateProjectionMatrix()}
}
const lightRight=V(),lightUp=V(),subject=V(),heading=V()
const shadowAnchor=V(),shadowSun=V()
let portShadow=false
let lightTile=0,priorViewX=0,displayedSecond=-1
function render(dt){
 const step=playing&&!scrubbing&&!seeked?dt*speed:0
 time+=step
 if(mode===2){
   if(playing&&!scrubbing&&!seeked){
     const next=(shot+step)%filmDuration
     shot=score?score.clock(next,filmDuration,step):next
   }
   let i=cutAt(shot)
   if(i!==cut){
     if(cut!==-1&&!seeked&&!scrubbing)dissolve()
     // Each loop starts with the entry page's lighting, including the first frame.
     if(i===0){
       override=sunsetEntry
       if(sunsetEntry)manual=dusk=1
     }
     cut=i
   }
   x=stage(cut,shot)
   if(!override)dusk=T.MathUtils.smoothstep(shot,64.3,68)
   if(!scrubbing&&(!playing||Math.abs(slider.valueAsNumber-shot)>=1/30))slider.value=shot
   seeked=false
   const second=Math.floor(shot)
   if(displayedSecond!==second){
     displayedSecond=second
     elapsedText.textContent=Math.floor(second/60)+':'+String(second%60).padStart(2,'0')
   }
   if(i===0||prologue.style.opacity!=='0')prologue.style.opacity=T.MathUtils.smoothstep(shot,0,.64)*(1-T.MathUtils.smoothstep(shot,2,2.75))
   if(i===20||endcard.style.opacity!=='0')endcard.style.opacity=T.MathUtils.smoothstep(shot,72,73.8)*(1-T.MathUtils.smoothstep(shot,filmDuration-1,filmDuration))
 }else{
   x=(x+step*7.2*cos(angle(x))+length)%length
 }
 if(mode!==2||override)dusk=T.MathUtils.damp(dusk,manual,3.1,dt)
 if(Math.abs(dusk-manual)<.002&&(mode!==2||override))dusk=manual
 if((dusk>.5)!==filmLight){filmLight=dusk>.5;lightIcon()}
 drawWorld(dt)
}
function drawWorld(dt,preparing=false){
 let u=x+(mode===3?Math.round((free.x-x)/length)*length:0)
 train.cars.forEach((car,i)=>{
    if(i){let a=angle(u-8);u-=16.45*cos(a)}
    car.position.set(u,rail+.009*sin(time*5.4+i),.5*(track(u-7.1)+track(u+7.1)))
    car.rotation.set(.002*sin(time*2.1+i),angle(u),0,'YXZ')
 })
 train.update(time,dusk);railLight(time,dusk);camera(dt)
 if(mode!==2)audio.listen(mode,cabin,cam.position,look,train.cars,dusk)
 else if(!score&&!preparing){
   const seat=cut===17?1:cut===14?2:0
   const view=[5,6,12,14,17,18].includes(cut)?1:3
   audio.listen(view,seat,cam.position,look,train.cars,dusk)
 }
 const X=cam.position.x
 lightTile+=length*Math.round((priorViewX-X)/length)
 priorViewX=X
 for(let {root,center,range,horizon} of blocks){
   const tile=Math.round((X-center)/length)*length
   const d=Math.abs(X-center-tile)
   root.visible=d<range
   if(!root.visible)continue
   // Carry remote scenery below the horizon before retiring a tile.
   // All descendants, including the reflection, share the same offset.
   const y=horizon?-horizon*T.MathUtils.smoothstep(d,Math.min(490,range-320),range-42):0
   if(root.position.x!==tile||root.position.y!==y){
     root.position.set(tile,y,root.position.z)
     root.updateMatrix()
   }
   if(root.userData.animate)root.userData.animate(time)
   if(root.userData.tick)root.userData.tick(mode===2?shot:time,dusk)
   if(root.userData.flowers)root.userData.flowers.visible=d<218
   if(root.userData.field){
     const patch=root.userData.field.children[1]
     patch.visible=d<191
   }
   if(root.userData.isle){
     const isle=root.userData.isle
     const dist=Math.hypot(d,cam.position.z-isle.position.z)
     isle.userData.shelf.visible=isle.userData.surf.visible=dist<295
   }
 }
 beaconLight(time,dusk)
 forestLight(dusk);meadow(time,dusk,canvas.height);sea(time,cam,train.cars[0].position.x,dusk)
 const sunlightLevel=.5+.29*sin(time*.24)+.21*sin(time*.087+1.)
 sun.intensity=(2.44+.24*sunlightLevel)*(1-.31*dusk)
 fill.intensity=(1.06+.31*sunlightLevel)*(1-.84*dusk)
 sun.color.copy(sunlight).lerp(twilight,dusk)
 ambient.color.copy(noon).lerp(violet,dusk)
 ambient.intensity=1.76-.22*dusk
 scene.fog.color.copy(blueMist).lerp(pinkMist,dusk)
 const anchor=sun.target.position,mid=train.cars[1].position
 const blend=T.MathUtils.smoothstep(cam.position.distanceTo(mid),66,124)
 anchor.copy(mid).lerp(look,blend)
 // Quantize only the two light-space axes. Camera travel cannot sweep the
 // shadow sampling lattice over the sleepers or the facets of stationary roofs.
 lightRight.crossVectors(Y,sea.sun).normalize()
 lightUp.crossVectors(sea.sun,lightRight)
 const spacing=72/sun.shadow.mapSize.x
 for(const axis of [lightRight,lightUp]){
   const s=anchor.dot(axis)+lightTile*axis.x
   anchor.addScaledVector(axis,Math.round(s/spacing)*spacing-s)
 }
 sun.position.copy(anchor).addScaledVector(sea.sun,76)
 // Update before the mirror pass and reuse the identical shadow in the main view.
 // The three harbour cameras move around fixed targets. Only static
 // geometry casts into this 72 m atlas while the train is out of reach.
 // Rebuild immediately for a new target, moving sun or a different view.
 const atPort=mode===2&&cut>=8&&cut<=10&&!preparing&&blend===1
 renderer.shadowMap.needsUpdate=!(atPort&&portShadow&&shadowAnchor.equals(anchor)&&shadowSun.equals(sun.position))
 portShadow=atPort
 if(atPort){shadowAnchor.copy(anchor);shadowSun.copy(sun.position)}
 if(preparing){
   sea.ocean.visible=sea.sky.visible=false
   try{expose.prepare(scene,cam)}
   finally{sea.ocean.visible=sea.sky.visible=true}
   return
 }
 // The mirror pass has already updated the same scene graph.
 reflect(cam)
 scene.matrixWorldAutoUpdate=false
 try{expose(scene,cam,dusk,mode===2&&cut===2?cam.position.distanceTo(look):0)}
 finally{scene.matrixWorldAutoUpdate=true}
}
let idleTimer
function activity(){
 document.body.classList.remove('idle')
 clearTimeout(idleTimer)
 idleTimer=setTimeout(()=>{if(mode===2&&playing&&!document.querySelector('#filmRange:active'))document.body.classList.add('idle')},2900)
}
for(let name of ['pointermove','pointerdown','keydown'])addEventListener(name,activity)
function lightIcon(){
 icon('#light',filmLight?'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>':'<path d="M2 17h20M5 20h14M6 14a6 6 0 0 1 12 0M12 2v3M3.5 6l2 2m13 0 2-2M1 13h2m18 0h2"/>',filmLight?'切换至白昼':'切换至落日','L')
}
$('#light').onclick=()=>{manual=1-(override||mode!==2?manual:+(dusk>.5));override=true;dirty=true}
const slider=$('#filmRange'),prologue=$('#prologue'),endcard=$('#endcard'),elapsedText=$('#elapsed')
slider.max=(Math.floor(filmDuration*100)/100).toFixed(2)
slider.onpointerdown=e=>{scrubbing=true;syncMusic();slider.setPointerCapture(e.pointerId)}
function finishScrub(){
 if(!scrubbing)return
 scrubbing=false;syncMusic(true);activity()
}
slider.onlostpointercapture=slider.onpointercancel=slider.onpointerup=finishScrub
slider.oninput=()=>{
 shot=slider.valueAsNumber
 if(!scrubbing)syncMusic(true)
 seeked=dirty=true
 expose.reset()
 activity()
}
slider.onkeydown=e=>{
 if(!['ArrowRight','ArrowLeft'].includes(e.code))return
 e.preventDefault()
 slider.value=clamp(shot+(e.code==='ArrowRight'?1:-1)*(e.shiftKey?5:1),0,Number(slider.max))
 slider.oninput()
}
const seats=[...document.querySelectorAll('#seats button')]
seats.forEach((b,i)=>b.onclick=()=>{
 if(cabin!==i)dissolve()
 cabin=i;yaw=pitch=0;zoom=1;dirty=true
 seats.forEach((el,k)=>el.setAttribute('aria-pressed',k===i))
})
lightIcon()
const audio=soundscape()
let sound=true,musicOn=true,musicBlocked=false
const score=soundtrack($('#score'),error=>{
 if(mode!==2)return
 musicBlocked=error.name
 volume()
 const msg=error.name==='NotAllowedError'?'轻点画面或按 M 播放配乐':'当前浏览器无法播放配乐，请尝试用 Chrome 打开'
 $('#notice').textContent=msg
 setTimeout(()=>{if($('#notice').textContent===msg)$('#notice').textContent=''},3800)
})
function syncMusic(jump=false){
 if(!score){audio.state(playing&&!scrubbing&&!lost,speed);return}
 const active=mode===2
 const run=ready&&playing&&!scrubbing&&!lost&&!document.hidden&&!musicBlocked
 score.sync(active,run,shot,speed,!musicOn,jump)
}
function icon(btn,paths,label,key){
 const el=$(btn)
 el.innerHTML='<svg viewBox="0 0 24 24">'+paths+'</svg>'
 el.setAttribute('aria-label',label);el.title=label+' ('+key+')'
}
function playback(){
 icon('#play',playing?'<path d="M8.7 5.8v12.4m6.6-12.4v12.4" stroke-width="3.3"/>':'<path d="M7.5 5 19 12 7.5 19Z" fill="currentColor"/>',playing?'暂停':'播放','空格')
 audio.state(playing,speed)
 syncMusic()
}
$('#play').onclick=()=>{
 budget.reset(true)
 playing=!playing
 if(!playing){dirty=true;expose.reset()}
 playback();activity()
}
$('#speed').onclick=()=>{speed=({1:1.5,1.5:2,2:.5,.5:1})[speed];$('#speed').textContent=speed+'×';playback()}
function volume(){
 const film=score&&mode===2,enabled=film?musicOn&&!musicBlocked:sound
 const label=(enabled?'关闭':'开启')+(film?'电影配乐':'声音')
 icon('#sound','<path d="M3 9h4l5-4v14l-5-4H3Z"/>'+(enabled?'<path d="M16 9q2.4 3 0 6m2.8-9q5 6 0 12"/>':'<path d="m16.5 10 4.5 4.5m0-4.5-4.5 4.5"/>'),label,'M')
}
$('#sound').onclick=()=>{
 if(score&&mode===2){
   musicOn=!!musicBlocked||!musicOn
   if(musicBlocked&&!lost)$('#notice').textContent=''
   musicBlocked=false
   syncMusic()
 }else{
   sound=!sound
   audio.toggle(sound)
 }
 volume()
}
// Exercise the distinct materials of the meadow, clock, train, harbour
// and second island in the existing 1x1 linear target. The overhead
// prologue alone would leave those programs to compile mid-tracking shot.
for(const i of [1,2,3,8,9,11]){
 cut=i
 shot=timings[i]
 x=stage(i,shot)
 drawWorld(0,true)
}
priorViewX=lightTile=0
select(mode)
playback()
function screenIcon(){
 let full=document.fullscreenElement
 icon('#full',full?'<path d="M8 3v5H3m13-5v5h5M3 16h5v5m8 0v-5h5"/>':'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4"/>',full?'退出全屏':'全屏','F')
}
if(!document.fullscreenEnabled)$('#full').hidden=true,$('#full').style.display='none'
$('#full').onclick=async()=>{
 if(!document.fullscreenEnabled)return
 try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
 }catch{
  $('#notice').textContent='当前窗口无法进入全屏'
  setTimeout(()=>{if(!lost)$('#notice').textContent=''},2200)
 }
}
document.addEventListener('fullscreenchange',screenIcon);screenIcon()
$('#hide').onclick=$('#restore').onclick=()=>{document.body.classList.toggle('clean');document.activeElement.blur();wake()}
function wake(){
 if(!document.body.classList.contains('clean'))return
 document.body.classList.add('awake');clearTimeout(awake)
 awake=setTimeout(()=>document.body.classList.remove('awake'),1600)
}
document.addEventListener('click',e=>{if(e.detail&&e.target.closest('button'))document.activeElement.blur()})
addEventListener('pointermove',wake);addEventListener('pointerdown',wake)
addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return
 keys.add(e.code)
 if(e.repeat)return
 if(e.code==='Space'&&document.activeElement.tagName==='BUTTON'&&document.activeElement.matches(':focus-visible'))return
 if(e.code==='Space')e.preventDefault()
 const btn={Space:'play',KeyH:'hide',KeyF:'full',KeyM:'sound',KeyL:'light',KeyR:'quality'}[e.code]
 if(btn)$('#'+btn).click()
 if(e.code==='Escape')document.body.classList.remove('clean')
 if(/^Digit[1-4]$/.test(e.code))select(Number(e.code.slice(-1))-1)
})
// If autoplay was denied, retry in the first user gesture at the current
// film position. Run after the controls so pause and manual mute always win.
function unlockMusic(e){
 if(!e.isTrusted||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return
 if(!score){audio.unlock();return}
 if(mode!==2||musicBlocked!=='NotAllowedError'||!musicOn||!playing||scrubbing||lost||document.hidden)return
 musicBlocked=false
 $('#notice').textContent=''
 syncMusic(true)
 volume()
}
addEventListener('click',unlockMusic)
addEventListener('keydown',unlockMusic)
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();pointers.clear();finishScrub()})
function scale(d){
 dirty=true
 if(mode===3)free.addScaledVector(dir,-d*14)
 else if(mode!==2)zoom=clamp(zoom*Math.exp(d),mode===0?.52:.55,mode===0?2.35:1.32)
}
canvas.addEventListener('wheel',e=>{e.preventDefault();scale(clamp(e.deltaY*.0012,-.3,.3))},{passive:false})
const pointers=new Map()
const span=()=>{let [a,b]=pointers.values();return a.distanceTo(b)}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))}
canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>pointers.delete(e.pointerId)
canvas.onpointermove=e=>{
 let a=pointers.get(e.pointerId)
 if(!a)return
 dirty=true
 let dx=(e.clientX-a.x)*.005,dy=(e.clientY-a.y)*.005,b=pointers.size===2?span():0
 a.set(e.clientX,e.clientY)
 if(b>0){
    if(mode===3){
      free.addScaledVector(side,-dx*7);free.y+=dy*7
    }
    scale((b-span())*.006);return
 }
 if(mode===0){yaw-=dx;pitch=clamp(pitch+dy,-.24,1.31)}
 if(mode===1){yaw-=dx;pitch=clamp(pitch+dy,-1.32,1.32)}
 if(mode===3){freeYaw-=dx;freePitch=clamp(freePitch+dy,-1.51,1.51)}
}
canvas.ondblclick=()=>{
 dirty=true
 if(mode===2){shot=timings[cutAt(shot)+1]%filmDuration;syncMusic(true)}
 else select(mode)
}

canvas.addEventListener('webglcontextlost',e=>{
 e.preventDefault()
 lost=true;portShadow=started=false;audio.state(false,speed);syncMusic()
 expose.reset()
 $('#notice').textContent='正在恢复画面…'
})
canvas.addEventListener('webglcontextrestored',()=>{
 $('#notice').textContent=''
 lost=false;audio.state(playing,speed);clock.reset();budget.reset(true);needsResize=dirty=true;syncMusic(true)
})
document.addEventListener('visibilitychange',()=>{
 clock.reset();budget.reset(true);syncMusic(true)
 if(!document.hidden){dirty=true;expose.reset()}
})
// Render the first frame with both panoramas uploaded before starting
// the music or sampling frame intervals. Never charge setup to playback.
function prime(){
 if(lost||document.hidden){requestAnimationFrame(prime);return}
 if(needsResize)resize()
 render(0)
 requestAnimationFrame(()=>{
   ready=true
   if(!score&&sound)audio.toggle(true)
   document.body.dataset.ready=''
   clock.reset()
   syncMusic(true)
   activity()
   requestAnimationFrame(tick)
 })
}
function tick(ms){
 if(lost||document.hidden){requestAnimationFrame(tick);return}
 if(needsResize)resize()
 const dt=clock.advance(ms)
 if(!dt&&started&&playing)expose.reset()
 const idle=!playing&&!dirty&&(mode===2&&!override||dusk===manual)&&!(mode===3&&keys.size)
 if(idle){
   expose.finishTransition()
   requestAnimationFrame(tick)
   return
 }
 if(playing&&!scrubbing&&quality!==1&&budget.sample(ms))needsResize=true
 render(dt)
 dirty=false;started=true
 requestAnimationFrame(tick)
}
sea.loaded.then(()=>requestAnimationFrame(prime))
