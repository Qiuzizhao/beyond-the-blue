import * as T from 'three'
import {track,angle,rail} from './forms.js'
export const filmDuration=77.781333
export const timings=[0,2.8,5.3,7.5,12.7,15.5,18.6,23.6,28,32.1,36.2,39.8,43,46,50.7,55.7,59.2,62.5,65,67.7,70,filmDuration]
const marks=[88,530,512,-15,16,41,60,-80,770,803,829,1609,310,-58,1133,1300,1620,896,950,-27,-12]
export const cutAt=t=>Math.max(0,timings.findIndex(k=>k>t)-1)
export function stage(i,t){
 return marks[i]+(t-timings[i])*(i===20?4.4:i===16?9:6.4)
}
export function inside(car,pos,target,cam,look,yaw=0,pitch=0){
 cam.position.set(...pos).applyQuaternion(car.quaternion).add(car.position)
 const d=new T.Vector3(...target).sub(new T.Vector3(...pos)).normalize()
 let a=Math.atan2(d.x,-d.z)+yaw,b=T.MathUtils.clamp(Math.asin(d.y)+pitch,-1.51,1.51)
 d.set(Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b)).applyQuaternion(car.quaternion)
 look.copy(cam.position).add(d)
}
export function front(x,cam,look,yaw=0,pitch=0){
 let X=x+8.43,a=angle(X+9)+yaw
 cam.position.set(X,rail+2.26,track(X))
 look.set(Math.cos(a),Math.tan(pitch-.058),-Math.sin(a)).add(cam.position)
}
// All shots use the same geometry and live water as the interactive views.
export function shotCamera(t,cam,look,train,x,point){
 const i=cutAt(t),u=(t-timings[i])/(timings[i+1]-timings[i]),e=u*u*(3-2*u)
 const fix=(P,Q,f)=>{cam.position.set(...P);look.set(...Q);return f}
 const ride=(P,Q,f)=>{cam.position.copy(point(...P));look.copy(point(...Q));return f}
 const car=(P,Q,f)=>{inside(train.cars[1],P,Q,cam,look);return f}
 const tower=(P,Q,f)=>fix([P[0]-144,P[1],P[2]-90],[Q[0]-144,Q[1],Q[2]-90],f)
 const port=(P,Q,f)=>fix([P[0]+810,P[1],P[2]-176],[Q[0]+810,Q[1],Q[2]-176],f)
 switch(i){
   case 0:return fix([8+u*8,11-3*u,-64],[7+u*8,0,-65],48)
   case 1:return fix([584-2*u,5.80,-10+track(584)],[580,5.8+.58*u,-13+track(584)],53)
   case 2:{
     const glide=u*.55+e*.45
     return fix([579.66-.54*glide,7.97+.06*glide,track(576)+1.15+.53*glide],
       [578.82,8.41,track(576)+3.94],46+glide*2.4)
   }
   case 3:return fix([70-8*u,17.2-u*3,-38],[-14,9,-28],41)
   case 4:return ride([20+e*8,8.3,-9-5*e],[-1-6*u,7,0],44)
   case 5:return car([-.4-.17*e,2.23+.04*u,-.25+.13*u],[-.03,2.07+.04*u,-1.15],39+8*u)
   case 6:return car([-.57-.12*u,2.29,-.10+.17*u],[-.095,2.17+.06*u,-1.35],56)
   case 7:return tower([31-u*22,19-u*3,38+u*5],[0,11,0],48)
   case 8:return port([23-14*u,5.4-1.2*u,42-3*u],[-4,5,9],47)
   case 9:return port([-39+u*12,36+6*u,-49-u*8],[-4,17,-14],52)
   case 10:return port([66-u*32,58+7*u,16],[-17,51,-149],48)
   case 11:return ride([-7-16*u,17-u*4,-33],[-14,6.8,0],49)
   case 12:return car([-.58,2.37,.18],[.45+.55*u,2.37,-1.32],62)
   case 13:return fix([55+23*u,33+12*u,-63-19*u],[-135,5,-42],49)
   case 14:front(x,cam,look);return 60
   case 15:return ride([-16+10*u,25,-74],[-16,6,0],37)
   case 16:return fix([1644,5.79,track(1644)-13],[1627+u*13,6.83,track(1627+u*13)],46)
   // Keep both near headrests behind the lens for the whole aisle dolly.
   case 17:return car([-5.62+1.64*(.6*u+.4*e),2.23,0],[5.8,2.12,-.24],61)
   case 18:return car([-.54,2.31,-.08],[-.18-.34*u,2.2,-1.35],55)
   case 19:return tower([12-u*5,23-2*u,9+4*u],[0,21.9,0],38)
   default:return fix([61+u*21,15+5*e,-30-7*u],[-26,6.6,-15],41)
 }
}
