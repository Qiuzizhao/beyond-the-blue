import {alignFilm} from './cadence.js'
const source=__FILM_SCORE__

// The film follows the recording's clock. The first twenty cuts retain
// their exact marks, and the last sunset ends as the surf fades away.
export function soundtrack(player, onBlocked){
  if(!source)return null
  let token=0
  player.src=source
  player.volume=.78
  player.loop=true
  player.preservesPitch=true

  function sync(active,run,position,speed,muted,jump=false){
    player.muted=muted
    if(!active||!run){
      ++token
      player.pause()
    }
    if(!active){
      if(player.currentTime)player.currentTime=0
      return
    }
    if(player.playbackRate!==speed)player.playbackRate=speed
    if(jump||Math.abs(player.currentTime-position)>.15)player.currentTime=position
    if(run&&player.paused){
      const request=++token
      // play() runs in the original click/keypress, including first entry.
      player.play().catch(error=>{
        if(request!==token||error.name==='AbortError')return
        onBlocked(error)
      })
    }
  }
  function clock(fallback,duration,step){
    if(player.paused||player.error||player.seeking||player.readyState<2)return fallback
    return alignFilm(fallback,player.currentTime,duration,step)
  }
  return {sync,clock}
}
