import {grove} from './foliage.js'
import * as T from 'three'
import {Batch,cos,sin,tau,rand,mix,dim,sqrt,track,angle} from './forms.js'
const wind={value:0},plantHeight={value:1080}
export const grass=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
grass.onBeforeCompile=s=>{
  s.uniforms.uTime=wind;s.uniforms.plantHeight=plantHeight
  s.vertexShader='uniform float uTime,plantHeight;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec3 plant=position;
    #ifdef USE_INSTANCING
      plant=instanceMatrix[3].xyz;
      if(color.b<.17) vColor.xyz=color*vec3(1.27,1.08,.68);
    #endif
    float wave=sin(plant.x*.651+plant.z*.377-uTime*2.3);
    float gust=wave+.52*sin(plant.z*1.6-uTime*2.85);
    float d=length((modelViewMatrix*vec4(plant,1.)).xyz);
    vec3 sway=vec3(.085*gust,-2.35*smoothstep(54.,108.,d),.032*gust);
    #ifdef USE_INSTANCING
      transformed+=transpose(mat3(instanceMatrix))*sway/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz);
    #else
      transformed+=sway;
    #endif
    float shade=.52*sin(plant.z*.78+sin(.38*plant.x))+.33*sin(1.837*plant.x+plant.z*.93-.43*uTime);
    vColor.rgb*=vec3(.847,.88,.906)+.19*shade+.047*wave;
    vColor.rgb+=vec3(.013,.017,.009);
    // Keep flower heads readable close up. Once a blade is smaller
    // than a sample, converge toward the shared colour of its patch.
    float pixel=d*2./(projectionMatrix[1][1]*plantHeight);
    float group=.5+.26*sin(.24*plant.x+.12*plant.z)+.24*cos(.47*plant.z);
    vec3 patchColour=mix(vec3(.103,.285,.027),vec3(.356,.527,.062),group);
    #ifdef USE_INSTANCING
      float petal=length(instanceMatrix[0].xyz)*.28;
      float fine=smoothstep(petal*.55,petal*1.6,pixel);
      vColor.rgb=mix(vColor.rgb,instanceColor.rgb*.92+.045,.57*fine);
      vColor.rgb=mix(vColor.rgb,patchColour,.83*smoothstep(.014,.092,pixel));
    #else
      float bloom=smoothstep(.62,.88,max(vColor.r,vColor.b));
      float density=smoothstep(.008,.064,pixel);
      // A blade narrows to a point before its whole patch is distant.
      // Bring only the darkest tips toward their local grass colour once
      // they cross a pixel, without dimming nearby petals.
      float dark=1.-smoothstep(.14,.34,vColor.g);
      float fineTip=.32*dark*smoothstep(.004,.024,pixel);
      float coverage=mix(fineTip,mix(.76,.47,bloom),density);
      vColor.rgb=mix(vColor.rgb,patchColour,coverage);
    #endif
    `)

}
const dayGrass=new T.Color(0xffffff),nightGrass=new T.Color(0xcd9b96)
export function meadow(t,dusk=0,height=1080){plantHeight.value=height;wind.value=t;grass.color.copy(dayGrass).lerp(nightGrass,dusk)}
export function makeHill(){
 const bushes=grove(303)
 const r=rand(303),root=new T.Group(),g=new Batch(),v=new Batch()
 let last
 for(let i=0;i<=108;i++){
   let row=[],x=-46+i*92/108
   for(let j=0;j<=60;j++){
     let z=11+j*.7,y=ground(x,z)
     row.push(g.vertex(x,y,z,y>3?mix('#43752a','#9dbd48',.51+.22*sin(.46*x+.72*z)+.16*cos(x*.43-.51*z)+r(-.13,.13)):mix('#434f45','#80836b',r())))
   }
   if(last)for(let j=0;j<60;j++)g.quad(last[j],last[j+1],row[j+1],row[j])
   last=row
 }
 for(let j=0;j<180;j++){
   let a=r(0,tau),x=45*cos(a),z=32+20*sin(a)
   g.blob(x,.67,z,r(.8,2.63),r(.5,2.1),r(.77,2.2),mix('#485654','#948c70',r()),0,a)
 }
 for(let i=0;i<53;i++){
   let x=r(-38,38),z=r(29,49),y=ground(x,z)
   if(y<2||sin(x*.31+z*.43)<-.22)continue
   let c=mix('#286039','#739929',r())
   for(let j=0;j<6;j++){
     let X=x+r(-2.4,2.4),Z=z+r(-1.5,1.5)
     bushes.cluster(X,ground(X,Z)+.4,Z,r(.95,1.83),r(.85,1.71),r(1,1.72),dim(c,r(.71,1.26)))
   }
 }
 g.mesh(root).receiveShadow=true
 for(let i=0;i<27000;i++){
   let x=r(-40,40),z=r(12,39),y=ground(x,z)-.16
   if(y<1.6||z>24&&r()<(z-24)/14+.18*cos(x*.49+z*.28))continue
   let tint=r(.2,.9)+.13*sin(x+z)
   let c=mix('#277430','#b8d83e',tint)
   for(let j=0;j<3;j++){
     let X=x+r(-.1,.1),Z=z+r(-.1,.1),h=r(.22,.83),w=r(.025,.082),dx=r(-.14,.37),dz=r(-.26,.26)
     v.tri(v.vertex(X-w,y,Z+w,dim(c,.53)),v.vertex(X+w,y,Z-w,c),v.vertex(X+dx,y+h,Z+dz,dim(c,1.36)))
   }
   if(r()>.115+.044*sin(z*2+x*.87))continue
   let h=r(.64,1.35),X=x+r(-.21,.17),Y=y+h,R=r(.073,.164),a=r(0,tau),n=r()<.56?6:8
   v.quad(v.vertex(x-.015,y,z,green),v.vertex(x+.015,y,z,green),v.vertex(X+.01,Y,z,green),v.vertex(X-.01,Y,z,green))
   const kind=r(),col=kind<.62?'#fffdf3':kind<.83?'#ffce38':kind<.94?'#ff8f97':'#b4b0ff',k=r(.05,1.03),tilt=r(-1.28,.58)
   let center=v.vertex(X,Y,z,col),hub=v.vertex(X+.017,Y+.028,z+.015,'#ffac1b')
   function point(a,d,l,c){return v.vertex(X+R*d*cos(a)+.45*l,Y+R*d*(cos(a)*tilt-sin(a)*k)+l,z+R*d*sin(a)+.42*l,c)}
   for(let j=0;j<n;j++){
     let t=a+tau*j/n,d=tau/n,C=dim(col,r(.81,1.16))
     v.quad(center,point(t-d*.48,1,.031,C),point(t,1.11,.033,C),point(t+d*.48,1,.031,C))
     v.tri(hub,point(t,.32,.025,'#ffac10'),point(t+d,.32,.025,'#ffe03b'))
   }
 }
 v.mesh(root,grass)
 bushes.finish(root)
 return root
}
const green='#497b20'

export function ground(x,z){
    let u=x/46,w=(z-32)/21,b=Math.max(0,1-u*u-w*w)
    return 9.15*Math.sqrt(b)-.64+(.35*sin(x*.41+z*.2)+.36*sin(z*.77)+.56*cos(x*.24))*b
 }
