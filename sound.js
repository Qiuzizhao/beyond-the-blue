import {createMix,decode,perspective} from './sounds/mix.js'
import latch from './sounds/latch.mp3'
import rolling from './sounds/rolling.mp3'
import joint from './sounds/joint.mp3'
import suspension from './sounds/suspension.mp3'
import shore from './sounds/shore.mp3'
import lapping from './sounds/lapping.mp3'
import gull from './sounds/gull.mp3'
import warbler from './sounds/warbler.mp3'
import whistle from './sounds/whistle.mp3'

export const sources={latch,rolling,joint,suspension,shore,lapping,gull,warbler,whistle}

export function soundscape(){
 let ctx,mix,enabled=false,moving=true,speed=1,next=0,timer
 function sync(){
   if(!ctx)return
   const on=enabled&&moving&&!document.hidden
   clearTimeout(timer)
   if(on){
     next=0
     if(ctx.state!=='running')ctx.resume().catch(console.warn)
   }else{
     // Let the short fade finish before suspending the entire effects graph.
     timer=setTimeout(()=>ctx.suspend().catch(console.warn),260)
   }
   mix?.state(on,speed)
 }
 document.addEventListener('visibilitychange',sync)
 return {
   unlock(){
     if(ctx?.state==='suspended'&&enabled&&moving&&!document.hidden)sync()
   },
   toggle(value){
     enabled=value
     if(enabled&&!ctx){
       ctx=new AudioContext()
       decode(ctx,sources).then(samples=>{
         mix=createMix(ctx,samples)
         sync()
       }).catch(error=>console.warn('Soundscape',error))
     }
     sync()
   },
   state(run,rate){moving=run;speed=rate;sync()},
   listen(mode,seat,eye,look,cars,dusk){
     if(!mix||!enabled||!moving||document.hidden||ctx.currentTime<next)return
     next=ctx.currentTime+.04
     mix.update(perspective(mode,seat,eye,look,cars,dusk))
   }
 }
}
