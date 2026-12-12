// Animation time is measured in seconds. Carry jitter forward rather than
// discarding elapsed time or assuming a particular display refresh rate.
export function frameClock(){
  let last,period=0,carry=0
  function reset(){last=undefined;period=carry=0}
  function advance(ms){
    const dt=(ms-last)*.001
    last=ms
    if(!(dt>0)||dt>.25){
      period=carry=0
      return 0
    }
    if(!period)period=Math.min(dt,1/30)
    // Recover from a missed refresh over several frames. A persistent
    // cadence change (e.g. moving to another display) takes effect quickly.
    const delta=dt-period
    const adapt=1-Math.exp(-dt/.050)
    const target=period+Math.min(delta,period)*adapt
    const correction=(carry+dt-target)*(1-Math.exp(-dt/.028))
    const step=Math.min(.066,Math.max(.5*dt,Math.min(target+correction,dt+carry+period*.35)))
    carry=Math.max(-.03,Math.min(.08,carry+dt-step))
    period=target
    return step
  }
  return {reset,advance}
}

// Use consecutive windows to distinguish a busy GPU from a single cut or
// a change to a slower display. Never cap RAF or lower ultra resolution.
export function frameBudget(){
  const intervals=[]
  let start,last,busy=0,stable=0,cooldown=0,level=0
  function reset(keep=false){
    start=last=undefined
    intervals.length=busy=stable=0
    if(!keep)level=cooldown=0
  }
  function sample(ms){
    const dt=ms-last
    last=ms
    if(!start||dt>250){start=ms;intervals.length=0;return false}
    if(dt>0)intervals.push(dt)
    if(ms-start<1250||intervals.length<10)return false
    intervals.sort((a,b)=>a-b)
    const n=intervals.length
    const fast=intervals[Math.floor(n*.2)],median=intervals[n>>1]
    const missed=intervals.filter(t=>t>fast*1.55).length/n
    intervals.length=0;start=ms
    if(ms<cooldown)return false
    if(missed>.14||median>36){busy++;stable=0}
    else if(missed<.035&&median<23){stable++;busy=0}
    else busy=stable=0
    if(level<2&&busy>=2)level++
    else if(level>0&&stable>=6)level--
    else return false
    cooldown=ms+3500
    reset(true)
    return true
  }
  return {reset,sample,get scale(){return [1,.90,.80][level]}}
}

// Audio clocks can update in coarser steps than requestAnimationFrame.
// Phase-lock the camera gently, taking the shortest path across the loop.
export function alignFilm(next,audio,duration,step){
  let error=audio-next
  error-=duration*Math.round(error/duration)
  if(Math.abs(error)>.16)return audio%duration
  const limit=step*.085
  const adjusted=next+Math.max(-limit,Math.min(limit,error*(1-Math.exp(-step/.22))))
  return (adjusted+duration)%duration
}
