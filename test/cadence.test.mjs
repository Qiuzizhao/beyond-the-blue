import {test} from 'node:test'
import assert from 'node:assert/strict'
import {frameClock,frameBudget,alignFilm} from '../cadence.js'

const rates=[30,48,50,59.94,60,75,90,100,120,144,165,180,240]
const movie=77.781333
const wrapError=(x,y)=>Math.abs((x-y+1.5*movie)%movie-movie*.5)

test('uniform refresh preserves real time and playback speed',()=>{
  for(const hz of rates){
    const clock=frameClock(),budget=frameBudget()
    let time=0
    for(let i=0;i<=hz*80;i++){
      const ms=i*1000/hz
      const dt=clock.advance(ms)
      time+=dt
      assert.ok(Math.abs(time-ms*.001)<1e-8,`${hz} Hz at ${i}`)
      assert.ok(!budget.sample(ms))
    }
  }
})

test('switching displays, missing a frame and resuming from background',()=>{
  const clock=frameClock()
  let elapsed=0,ms=0
  clock.advance(ms)
  for(const hz of [60,144,30,120,240,60]){
    for(let i=0;i<hz*5;i++){
      ms+=1000/hz*(i===20?2:1)
      const step=clock.advance(ms)
      assert.ok(step>0&&step<=.066)
      elapsed+=step
    }
    assert.ok(Math.abs(elapsed-ms*.001)<.0001)
  }
  assert.equal(clock.advance(ms+1500),0)
  clock.reset()
  assert.equal(clock.advance(ms+5000),0)
})

test('jitter is reduced at every refresh rate without accumulating drift',()=>{
  for(const hz of rates){
    const clock=frameClock()
    let ms=0,elapsed=0,peak=0
    clock.advance(ms)
    for(let i=0;i<5*hz;i++){
      ms+=1000/hz+(i%2?1:-1)
      const step=clock.advance(ms)
      elapsed+=step
      if(i>hz)peak=Math.max(peak,Math.abs(1000*(step-1/hz)))
    }
    assert.ok(peak<1,`${hz}Hz, ${peak}ms`)
    assert.ok(Math.abs(elapsed-ms*.001)<.002)
  }
})

test('coarse media clock stays in sync and advances on every frame across loops',()=>{
  for(const hz of rates)for(const speed of [.5,1,1.5,2]){
    let shot=0
    const dt=speed/hz
    for(let i=1;i<hz*160;i++){
      const real=i*dt%movie,audio=Math.round(real*50)/50
      const next=alignFilm((shot+dt)%movie,audio,movie,dt)
      assert.ok((next-shot+movie)%movie>dt*.9)
      assert.ok(wrapError(next,real)<.012)
      shot=next
    }
  }
  assert.equal(alignFilm(.025,20,movie,.01),20)
})

test('transient stalls keep full resolution, sustained overload adapts and recovers',()=>{
  const b=frameBudget()
  let ms=0
  const add=(n,interval)=>{for(let i=0;i<n;i++)b.sample(ms+=interval(i))}
  add(300,i=>i===50?145:1000/60)
  assert.equal(b.scale,1)
  add(420,i=>i%3?1000/60:2000/60)
  assert.equal(b.scale,.80)
  add(1800,()=>1000/60)
  assert.equal(b.scale,1)
})
