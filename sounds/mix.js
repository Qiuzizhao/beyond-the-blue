// All timings below are on the audio clock. Positions are in metres.
const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v))
const coastDistance=(a,b)=>Math.abs(a-b-2304*Math.round((a-b)/2304))
// A scheduled target keeps converging on its own, even while the context
// is suspended. Repeating the same command just grows the automation queue.
const targets=new WeakMap()
function approach(param,value,t,seconds=.14){
 if(targets.get(param)===value)return
 targets.set(param,value)
 param.setTargetAtTime(value,t,seconds)
}

export function perspective(mode,seat,eye,look,cars,dusk){
 const inside=mode===1,free=mode===3
 const dx=look.x-eye.x,dz=look.z-eye.z
 const right=Math.hypot(dx,dz)||1
 let range=Infinity,pan=0
 for(const car of cars){
   const p=car.position,ax=p.x-eye.x,az=p.z-eye.z
   const distance=Math.hypot(ax,p.y+1-eye.y,az)
   if(distance<range){
     range=distance
     pan=clamp((az*dx-ax*dz)/(right*Math.max(6,range)),-1,1)
   }
 }
 // A tracking camera keeps some of the train in the foreground. A free
 // listener on shore instead hears a real pass-by, fading into the distance.
 const train=inside?1:free?1/(1+(range/42)**1.75):clamp(1.38-range/125,.28,1)
 const shoreX=free?eye.x:cars[0].position.x
 let land=0
 for(const center of [338,576,870,1446,1632,1842]){
   land=Math.max(land,clamp(1-coastDistance(center,shoreX)/(center===576||center===1632?133:94)))
 }
 const high=1/(1+Math.max(0,eye.y-3)/25)
 const opening=inside?[.34,.10,.20][seat]:1
 const outdoor=opening*(1-.65*land)
 return {
   train,pan:inside?0:pan*(free?.87:.54),inside,land,dusk,
   glass:inside?[920,510,1400][seat]:free?700+3300*train:3700,
   wheels:inside?[.25,.16,.33][seat]:.54,
   floor:inside?[.40,.47,.31][seat]:.075,
   rattle:inside?[.145,.19,.08][seat]:0,
   motor:inside?[.34,.37,.43][seat]:.27,
   sea:outdoor*(free?.35:.26)*(.36+.64*high),
   water:outdoor*(free?.33:.15)*high*high,
   birds:opening*(free?1:.79)*(1-.27*dusk),
   horn:inside?[.55,.38,.82][seat]:1
 }
}

export async function decode(ctx,clips){
 const items=await Promise.all(Object.entries(clips).map(async ([name,bytes])=>
   [name,await ctx.decodeAudioData(bytes.slice().buffer)]))
 return Object.fromEntries(items)
}

export function createMix(ctx,clips,random=Math.random){
 const between=(lo,hi)=>lo+(hi-lo)*random()
 function gain(dest,amount=0){
   const g=ctx.createGain()
   g.gain.value=amount
   g.connect(dest)
   return g
 }
 function pan(dest,amount=0){
   const p=ctx.createStereoPanner()
   p.pan.value=amount
   p.connect(dest)
   return p
 }
 function play(name,dest,t,rate=1,loop=false){
   const source=ctx.createBufferSource()
   source.buffer=clips[name]
   source.playbackRate.value=rate
   source.loop=loop
   source.connect(dest)
   source.start(t)
   return source
 }
 const limiter=ctx.createDynamicsCompressor()
 limiter.threshold.value=-6
 limiter.knee.value=5
 limiter.ratio.value=8
 limiter.attack.value=.003
 limiter.release.value=.15
 limiter.connect(ctx.destination)
 const master=gain(limiter)
 const trainPan=pan(master),train=gain(trainPan)
 const glass=ctx.createBiquadFilter()
 glass.type='lowpass';glass.Q.value=-3;glass.connect(train)
 const motor=gain(glass),wheels=gain(glass),floor=gain(train),rattle=gain(train),horn=gain(glass)
 const sea=gain(master),water=gain(master),birds=gain(master)
 const rolling=play('rolling',motor,ctx.currentTime,1,true)
 play('shore',sea,ctx.currentTime,1,true)
 play('lapping',water,ctx.currentTime,1,true)
 // Two bogies per car, two axles per bogie. Keep the strike pitch independent
 // of speed. Only the interval between joints changes as the train speeds up.
 const gaps=[2.102,8.526,2.102,3.72]
 let axle=0,at=0,nextBird=0,nextHorn=0,nextLatch=0,level=1,lastSpeed=1,running=false
 function state(on,speed,t=ctx.currentTime){
   if(on&&!running){
     at=t+.14
     nextBird=t+between(1.8,4.2)
     nextHorn=t+between(12,21)
   }
   if(speed!==lastSpeed)at=t+Math.max(0,at-t)*lastSpeed/speed
   lastSpeed=speed
   running=on
   approach(rolling.playbackRate,Math.pow(speed,.36),t,.33)
   approach(master.gain,on?.56:0,t,on?.095:.035)
 }
 function update(v,t=ctx.currentTime){
   if(!running)return
   approach(train.gain,v.train,t)
   approach(trainPan.pan,v.pan,t)
   approach(glass.frequency,v.glass,t)
   for(const [bus,value] of [[motor,v.motor],[wheels,v.wheels],[floor,v.floor],[sea,v.sea],
                           [water,v.water],[rattle,v.rattle],[birds,v.birds],[horn,v.horn]]){
     approach(bus.gain,value,t,.22)
   }
   if(!v.inside)nextLatch=0
   else if(!nextLatch)nextLatch=t+between(1.6,3.8)
   if(at<t)at=t+.008
   while(at<t+.18){
     if(axle===0)level=between(.75,1.04)
     if(v.train>.008){
       const hit=level*between(.86,1.06)*(axle%2?.81:1)*(axle<2?1:.85)
       const side=(axle<2?1:-1)*(v.inside?.48:.21)
       const pitch=between(.944,1.059)
       play('joint',gain(pan(wheels,side),hit),at,pitch)
       play('suspension',gain(pan(floor,side),hit),at+.032,pitch*between(.96,1.04))
     }
     if(v.inside&&at>=nextLatch){
       play('latch',pan(rattle,between(-.8,.8)),at+.083,between(.82,1.13))
       nextLatch=at+between(4,10)
     }
     at+=gaps[axle]/(7.2*lastSpeed)
     axle=(axle+1)%4
   }
   if(t>=nextBird){
     const hill=v.land>.35
     const name=hill?'warbler':'gull'
     const pos=between(-.8,.8)
     play(name,gain(pan(birds,pos),between(.111,.155)),t,between(.86,1.08))
     if(random()<.27)play(name,gain(pan(birds,-pos),.055),t+between(1.8,3.4),between(.79,.98))
     nextBird=t+between(12,26)+v.dusk*7
   }
   if(t>=nextHorn){
     if(v.train>.06)play('whistle',gain(horn,.181),t,between(.98,1.015))
     nextHorn=t+between(48,87)
   }
 }
 return {state,update}
}
