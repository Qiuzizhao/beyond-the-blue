import {boundFlowers} from './visibility.js'
import {grove,blooms} from './foliage.js'
import {stationClock} from './station-clock.js'
import * as T from 'three'
import {Batch,cos,sin,tau,rand,mix,dim,track,angle,frame} from './forms.js'
import {grass} from './meadow.js'
export function fieldHeight(x,d,mid){
 const a=Math.abs(d)
 // Keep a gap in the far tree line behind the little platform.
 const opening=mid===576?(1-T.MathUtils.smoothstep(Math.abs(x-9),15,30))*T.MathUtils.smoothstep(d,12,32):0
 // Roll the last strip under the water. At x=-87 the highest hillock
 // otherwise ends 99 cm above the sea, leaving an open edge in low views.
 const shore=T.MathUtils.smoothstep(Math.abs(x),74,87)*(3.3+.54*sin(d*.49))
 // The rail deck tops out at 4.98. Leave clearance throughout its footprint.
 return 4.98-opening*2.38-.14*(1-T.MathUtils.smoothstep(a,2.3,3.6))+Math.min(1,Math.max(0,(a-2.3)/12))*(.34*sin(x*.43)+.28*sin(d*1.31+x*.22)+.41*cos(x*.211+d*.28)-.25)
   +Math.min(1,Math.max(0,(a-13)/23))*(1.6+1.5*sin(x*.09+d*.135))
   -Math.max(0,Math.abs(x)-65)*.28-Math.max(0,a-33)*.54-shore
}
export function fields(parent,mid,sky){
 const trees=grove(mid),flowers=blooms()
 const g=new Batch(),v=new Batch(),r=rand(mid+216)
 const P=(x,d)=>{let [X,Z]=frame(x+mid,d);return [X,fieldHeight(x,d,mid),Z]}
 let last
 for(let x=-87;x<=87;x++){
   let row=[]
   for(let d=-55;d<=54;d++){
     let c=mix('#39772c','#a4bd38',.57+.19*sin(x*.24)+.12*cos(d*.43)+r(-.12,.12))
     row.push(g.vertex(...P(x,d),Math.abs(d)<2.3?'#807360':c))
   }
   if(last)for(let i=0;i<row.length-1;i++)g.quad(last[i],last[i+1],row[i+1],row[i])
   last=row
 }
 for(let j=0;j<168;j++){
   let x=r(-69,69),d=(r()<.65?1:-1)*r(26,39),[X,y,z]=P(x,d),h=r(2.6,7.4)
   if(d<0&&Math.abs(x)<52)continue
   if(mid===576&&d>0)h*=.12+.88*T.MathUtils.smoothstep(Math.abs(x-9),14,23)
   trees.tree(X,y-.2,z,h)
   // Preserve the seed sequence that places the field and daisies.
   for(let k=0;k<25;k++)r()
 }
 trees.finish(parent)
 for(let i=0;i<36000;i++){
   let x=r(-68,68),d=(r()<.7?-1:1)*r(2.38,31)
   if(i<12500){x=r(-20,28);d=r(-18,-3)}
   if(mid===576&&d>0&&d<9&&Math.abs(x)<19)continue
   let [X,y,Z]=P(x,d);y-=.095
   let c=mix('#196c34','#c2d840',r(.17,.85)+.11*cos(X*.4+Z))
   for(let j=0;j<3;j++){
     let A=X+r(-.13,.13),B=Z+r(-.11,.11),w=r(.02,.073)
     const dx=r(-.11,.25),h=r(.32,.76),dz=r(-.24,.24),W=w*.43
     const a=v.vertex(A-w*.53,y,B,dim(c,.23)),b=v.vertex(A+w*.53,y,B+w,dim(c,.42))
     const u=v.vertex(A+dx*.3-W,y+h*.63,B+dz*.29,c)
     const t=v.vertex(A+dx*.3+W,y+h*.63,B+dz*.29+W,dim(c,1.12))
     v.quad(a,b,t,u);v.tri(u,t,v.vertex(A+dx,y+h,B+dz,dim(c,1.44)))
   }
   if(r()>.126+sin(X*1.4+Z)*.065)continue
   let R=r(.049,.121),Y=y+r(.51,.91),t=r(),col=t<.6?'#fffcf1':t<.82?'#ffda39':t<.93?'#ff98aa':'#ada8ff',slant=r(-.89,.87),k=r(.15,.92)
   const tip=X+sin(X+Z)*.076
   v.quad(v.vertex(X-.009,y,Z,c),v.vertex(X+.009,y,Z,c),v.vertex(tip+.005,Y,Z,c),v.vertex(tip-.005,Y,Z,c))
   for(const side of [-1,1]){
     const yy=y+(Y-y)*(.51+side*.086),xx=(X+tip)*.5
     v.quad(v.vertex(xx,yy,Z,c),v.vertex(xx+side*.056,yy+.094,Z+.021,dim(c,.73)),
       v.vertex(xx+.148*side,yy+.129,Z,c),v.vertex(xx+side*.059,yy+.054,Z-.024,dim(c,.51)))
   }
   flowers.plant(tip,Y,Z,R,k,slant,col,X*4+Z)
 }
 g.mesh(parent).receiveShadow=true
 const garden=new T.Group();parent.add(garden)
 v.mesh(garden,grass).layers.set(1)
 boundFlowers(flowers.finish(garden,grass))
 parent.userData.flowers=garden
 if(mid!==576)return
 const st=new T.Group();parent.add(st)
 st.position.set(mid,5,track(mid));st.rotation.y=angle(mid)
 const paint='#286464',timber='#a26135',cream='#fff3ce'
 // The platform has open sight lines across the waiting area. Distinct
 // courses on the fascia also read when viewed obliquely from the train.
 const iron='#193e43',patina='#367b72',gold='#ce9652',oak='#76402b'
 g.box(0,.243,5.1,33,.664,5.19,'#958674')
 g.box(0,.603,5.1,33.07,.074,5.24,'#cebea0')
 g.box(0,.64,2.61,32.88,.034,.178,cream)
 g.box(0,.64,2.91,32.83,.033,.253,'#dfaa39')
 for(let x=-16;x<=16;x+=.5)g.box(x,.66,2.91,.46,.012,.12,'#ffd569')

 // Paired cast-iron posts, bearing plates, collars and bolted knee braces.
 for(let x=-12;x<=12;x+=6){
   for(let z of [3.45,6.65]){
     g.box(x,.759,z,.394,.26,.394,'#a7a198')
     g.box(x,.934,z,.342,.097,.342,iron)
     g.box(x,1.129,z,.276,.306,.276,paint)
     g.box(x,1.302,z,.316,.057,.316,patina)
     g.box(x,2.771,z,.218,2.915,.221,paint)
     g.box(x,3.084,z,.254,.232,.254,'#eee1b9')
     for(let y of [2.947,3.218,4.111])g.box(x,y,z,.28,.046,.28,iron)
     g.box(x,4.19,z,.327,.115,.322,patina)
     g.box(x,4.265,z,.409,.058,.382,iron)
     for(let s of [-1,1]){
       g.box(x+.086*s,2.14,z-.113,.024,1.584,.027,patina)
       g.beam([x+s*.062,3.22,z],[x+s*1.196,4.342,z],.131,.135,paint)
       g.beam([x+s*.235,3.46,z-.066],[x+s*1.073,4.285,z-.066],.041,.039,patina)
       g.box(x+s*.341,4.262,z,.386,.1,.226,iron)
       g.beam([x+s*.105,3.34,z-.086],[x+s*.105,3.34,z-.139],.044,.044,gold,true)
       g.beam([x+s*.353,4.255,z-.095],[x+s*.353,4.255,z-.14],.041,.041,gold,true)
     }
     g.beam([x,3.318,z],[x,4.453,z+(z<5?1.18:-1.18)],.146,.146,paint)
   }
   g.box(x,4.548,5,.246,.211,5.82,oak)
   g.box(x,4.434,5,.286,.054,5.844,'#ab7043')
   for(let z of [2.18,7.82])g.box(x,4.53,z,.276,.251,.115,iron)
 }
 for(let z of [3.45,6.65]){
   g.box(0,4.359,z,26.89,.135,.222,oak)
   g.box(0,4.299,z,26.94,.041,.254,timber)
   g.box(0,4.445,z,26.98,.052,.284,iron)
 }
 // A dedicated lintel carries the clock and its hanging bracket.
 g.box(0,4.557,4.22,26.9,.17,.185,paint)
 g.box(0,4.467,4.22,26.95,.034,.217,iron)
 g.box(0,4.648,4.22,26.94,.036,.231,patina)

 // Exposed cedar rafters rest on the tie beams. The two slopes meet at a
 // raised, capped ridge, with folded trim and a rain gutter at each eave.
 for(let side of [-1,1]){
   const eave=5+2.92*side
   g.beam([0,5.35,5],[0,4.958,eave],27.16,.17,'#34746b')
   for(let i=-18;i<=18;i++){
     const x=i*.746
     g.beam([x,5.17,5],[x,4.775,eave],.113,.213,i%3?timber:'#935333')
     g.beam([x,5.07,5],[x,4.686,eave],.131,.049,'#c18a52')
   }
   for(let i=-13;i<=13;i++)
     g.beam([i,5.446,5],[i,5.045,eave],.063,.056,'#457e70')
   g.box(0,4.927,eave,27.31,.277,.114,paint)
   g.box(0,4.779,eave,27.32,.052,.147,iron)
   g.box(0,5.059,eave,27.37,.077,.178,patina)
   g.beam([-13.59,4.861,eave+.104*side],[13.59,4.861,eave+.104*side],.15,.15,'#213e42',true)
   for(let x of [-12,12])
     g.cyl(x,2.784,eave+.103*side,.056,.056,4.18,'#31565a',10)
 }
 g.box(0,5.46,5,27.31,.11,.271,paint)
 g.box(0,4.947,5,27.01,.241,.198,'#945c32')
 g.box(0,4.82,5,27.09,.051,.237,'#d09452')
 g.box(0,4.664,5.62,26.96,.148,.133,oak)

 // Enamel shades with a rolled brass rim and warm opal glass.
 const opal=new Batch()
 for(let x of [-10.85,-7.13,-5.24,-1.19,.82,4.81,6.81,10.81]){
   const z=5.62
   g.cyl(x,4.566,z,.116,.091,.081,iron,16)
   g.cyl(x,4.313,z,.018,.018,.443,'#3a3630',10)
   g.cyl(x,4.083,z,.048,.064,.153,gold,14)
   g.cyl(x,4.025,z,.08,.119,.082,paint,20)
   g.cyl(x,3.931,z,.114,.237,.124,iron,24)
   g.cyl(x,3.867,z,.236,.245,.024,gold,24)
   g.cyl(x,3.851,z,.23,.215,.017,cream,24)
   opal.blob(x,3.835,z,.113,.132,.113,'#ffedbb',2)
 }
 opal.mesh(st,new T.MeshBasicMaterial({vertexColors:true}))
 for(let x of [-9,-3,3,9]){
   for(let d of [-1,1]){
     g.box(x+d,.902,6,.14,.513,.524,paint)
     g.box(x+d,.69,6,.21,.113,.613,iron)
     g.beam([x+d,1.096,6.245],[x+d,1.798,6.402],.077,.074,paint)
     g.box(x+d,1.108,6,.165,.072,.694,iron)
   }
   for(let i=0;i<5;i++)g.box(x,1.185,5.733+i*.136,2.78,.088,.119,i%2?timber:'#b97441')
   for(let i=0;i<3;i++)g.box(x,1.398+i*.147,6.246+i*.033,2.78,.123,.081,timber)
 }
 parent.userData.tick=stationClock(st,sky)
 const station=g.mesh(st);station.castShadow=station.receiveShadow=true
}
