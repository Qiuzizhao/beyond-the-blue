import {test} from 'node:test'
import assert from 'node:assert/strict'
import {perspective,createMix} from '../sounds/mix.js'

const view=(mode,seat,x=0,y=4,z=11,trainX=0)=>perspective(mode,seat,
  {x,y,z},{x,y,z:z-10},[0,16.45,32.9].map(d=>({position:{x:trainX-d,y:5,z:0}})),0)

test('seats have distinct mixes and glass transmission',()=>{
  const outside=view(0,0),window=view(1,0),aisle=view(1,1),cab=view(1,2)
  assert.ok(outside.sea>window.sea&&window.sea>aisle.sea)
  assert.ok(aisle.floor>window.floor&&window.floor>cab.floor)
  assert.ok(aisle.glass<window.glass&&window.glass<cab.glass)
  assert.ok(aisle.rattle>0&&outside.rattle===0)
})

test('passing train moves from left to right and recedes from the listener',()=>{
  const a=view(3,0,0,3,12,-40),b=view(3,0,0,3,12,0),c=view(3,0,0,3,12,90)
  assert.ok(a.pan<0&&c.pan>0)
  assert.ok(a.train<b.train&&c.train<b.train)
  assert.ok(b.water>view(3,0,0,70,12).water)
  assert.equal(view(3,0,576).land,view(3,0,576+2304).land)
})

test('joint spacing follows speed, with unchanged impact pitch and no events while paused',()=>{
  function strikes(speed){
    const events=[]
    const param={setTargetAtTime(){}}
    const node=()=>({connect(){},gain:param,pan:param,playbackRate:{...param},frequency:param,
      Q:param,threshold:param,knee:param,ratio:param,attack:param,release:param,
      start(t){if(this.buffer==='joint')events.push([t,this.playbackRate.value])}})
    const ctx={currentTime:0,createGain:node,createStereoPanner:node,createBufferSource:node,
      createDynamicsCompressor:node,createBiquadFilter:node}
    const mix=createMix(ctx,{joint:'joint'},()=>.5)
    mix.state(true,speed,0)
    for(let t=0;t<6;t+=.04)mix.update(view(0,0),t)
    const n=events.length
    mix.state(false,speed,6)
    mix.update(view(0,0),7)
    assert.equal(events.length,n)
    return events
  }
  const a=strikes(1),b=strikes(2)
  assert.ok(Math.abs((a[1][0]-a[0][0])-2*(b[1][0]-b[0][0]))<.00001)
  assert.equal(a[0][1],b[0][1])
  assert.ok(Math.abs(a[4][0]-a[0][0]-16.45/7.2)<.00001)
})
