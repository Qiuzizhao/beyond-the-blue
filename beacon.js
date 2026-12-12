import * as T from 'three'
import {Batch,cos,sin,tau,rand,dim,mix,PI} from './forms.js'

const polar=(a,y,d)=>[d*sin(a),y,d*cos(a)]
const sat=x=>Math.max(0,Math.min(1,x))
const iron='#254052',cop='#32616a',white='#fff5db',gold='#d59c55',jade='#3f7d79'
const copies=new WeakMap()

// Mip-filtered limewash and mineral grain. The texture is locked to the
// island, so passing between world tiles never changes the surface pattern.
function mineral(whitewash){
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const r=rand(509),values=Uint8Array.from({length:128*128},()=>Math.floor(r(0,256)))
 const grain=new T.DataTexture(values,128,128,T.RedFormat)
 grain.wrapS=grain.wrapT=T.RepeatWrapping
 grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter
 grain.generateMipmaps=grain.needsUpdate=true
 mat.customProgramCacheKey=()=>whitewash?'beacon-lime':'beacon-granite'
 mat.onBeforeCompile=s=>{
   s.uniforms.grain={value:grain}
   s.vertexShader='varying vec3 surfacePos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurfacePos=position;')
   s.fragmentShader='varying vec3 surfacePos; uniform sampler2D grain;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 q=surfacePos.xy+surfacePos.z*vec2(.69,.39);
     float mottling=texture2D(grain,.032*q).r*.55+texture2D(grain,.151*q).r*.45-.5;
     float speckle=texture2D(grain,.465*q).r-.5;
     `+(whitewash?`
       outgoingLight*=1.+.105*mottling+.053*speckle;
       float base=smoothstep(7.36,7.86,surfacePos.y);
       float wash=1.-smoothstep(7.41,8.64,surfacePos.y+.35*mottling);
       outgoingLight*=1.-base*wash*.16;
       outgoingLight+=diffuseColor.rgb*.048;
     `:`
       outgoingLight*=1.+.38*mottling+.14*speckle;
       outgoingLight+=vec3(.015,.032,.034)*(1.-smoothstep(.02,.51,surfacePos.y));
     `)+`
     #include <opaque_fragment>`)
 }
 return mat
}

// Closed rings share their side normals, including across the angular seam.
function lathe(g,profile,n=64){
 let prev
 for(const [y,d,c] of profile){
   const ring=Array.from({length:n},(_,i)=>g.vertex(...polar(i*tau/n,y,d),c))
   if(prev)for(let i=0;i<n;i++){const j=(i+1)%n;g.quad(prev[i],prev[j],ring[j],ring[i])}
   prev=ring
 }
}

function shore(g,f,r){
 function ground(x,z){
   const k=x*x/315+z*z/187
   return Math.max(-1,6.53-4.2*k-3.3*k*k+.4*sin(x*1.3+cos(z))*Math.min(k,1)+.21*cos(z*1.47))
 }
 const road=z=>3*sin(z*.24)
 const shadow=(x,z)=>{
   const tower=sat((Math.hypot(x,z)-3.45)/1.3)
   const house=sat(Math.max(Math.abs(x+6.3)-2.7,Math.abs(z-2)-2.4))
   const path=z>2.5?sat((Math.abs(x-road(z))-.51)/.74):1
   return .46+.54*Math.min(tower,house,path)
 }
 let last
 for(let i=-40;i<=40;i++){
   let now=[]
   for(let j=-33;j<=33;j++){
     const x=i*.5,z=j*.5,y=ground(x,z)
     const grass=mix('#427340','#b8cb43',.51+.14*sin(.54*x+z)+.13*sin(x*1.31-z*.54)+r(-.13,.13))
     const col=mix('#64533c',grass,sat((y-.5)*.45))
     now.push(g.vertex(x,y,z,dim(col,shadow(x,z))))
   }
   if(last)for(let k=0;k<now.length-1;k++)g.quad(last[k],last[k+1],now[k+1],now[k])
   last=now
 }
 // Weathered granite with eroded edges, dark wet feet and a band of lichens.
 const rocks=new Batch(),foam=new Batch()
 for(let i=0;i<348;i++){
   const a=r(0,tau),d=r(.807,1.135),X=17*d*sin(a),Z=13*d*cos(a)
   const R=r(.31,1.42)*(1.51-.6*d),H=Math.max(-.15,ground(X,Z)*.83-.13)
   if(Z>8&&Math.abs(X-road(Z))<1.28+R*1.41)continue
   const base=mix('#49576a','#b3a797',r()),lean=r(-.37,.37),height=r(.62,1.24)
   let prev
   for(let j=0;j<=6;j++){
     let ring=[],q=j*PI/6
     for(let k=0;k<10;k++){
       let t=k*tau/10,u=sin(q)**.63*r(.88,1.11),v=-Math.sign(cos(q))*Math.abs(cos(q))**.79
       let dx=u*cos(t),dz=1.17*u*sin(t)
       let x=X+R*(dx*cos(a)+dz*sin(a)),z=Z+R*(dz*cos(a)-dx*sin(a))
       let y=H+R*(v*height+lean*dx+r(-.08,.08)*u)
       const moss=y>1.45&&j>3?sat(.62+.55*sin(x*1.85-z*.52)-r(.1,.8)):0
       let c=mix('#294655',mix(base,'#8a9b54',moss),sat((y-.04)*1.72))
       ring.push(rocks.vertex(x,y,z,dim(c,(.48+.62*sat(v+.37))*r(.89,1.09))))
     }
     if(prev)for(let k=0;k<10;k++){let m=(k+1)%10;rocks.quad(prev[m],prev[k],ring[k],ring[m])}
     prev=ring
   }
   if(H<.4){
     let prev
     for(let j=0;j<=20;j++){
       const t=j*tau/20,d=R*(1.01+.061*sin(t*6+a))
       const fan=[0,1,2].map(k=>foam.vertex(X+sin(t)*(d+.18*k),.031,Z+cos(t)*(d+.18*k),['#ceffff','#f4fff7','#86d9d7'][k]))
       if(prev&&sin(5*t+a)>-.6)for(let k=0;k<2;k++)foam.quad(prev[k],fan[k],fan[k+1],prev[k+1])
       prev=fan
     }
   }
 }
 const rock=rocks.mesh(f,mineral(false))
 rock.receiveShadow=rock.castShadow=true
 // The foam rings share the sea plane visually. Do not let the depth
 // buffer decide which overlapping ribbon is brightest at a distance.
 const surf=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.64,side:T.DoubleSide,depthWrite:false,forceSinglePass:true})
 surf.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   diffuseColor.a*=1.-smoothstep(87.,164.,vFogDepth);
   #include <opaque_fragment>`)}
 foam.mesh(f,surf)

 // Soft shrub crowns with shadows at their roots and sunlit leaves.
 const leaves=new Batch()
 function rosette(x,y,z,h,c,tint){
   const crown=leaves.vertex(x,y+h,z,dim(c,1.26))
   let prev
   const n=tint?7:5
   for(let level=0;level<(tint?2:1);level++){
     const row=[]
     for(let j=0;j<n;j++){
       const a=tau*j/n+x,radius=h*(tint?(level?1.53:1.18):1)
       row.push(leaves.vertex(x+radius*sin(a),y+h*(tint?(level?-.3:.54+.13*sin(3*a)):.31),z+radius*cos(a),dim(c,tint?(level?.34:.85+.17*cos(3*a)):.91)))
     }
     for(let j=0;j<n;j++){
       const k=(j+1)%n
       if(prev)leaves.quad(row[j],row[k],prev[k],prev[j])
       else leaves.tri(row[j],row[k],crown)
     }
     prev=row
   }
 }
 for(let i=0;i<3300;i++){
   const X=r(-15,15),Z=r(-12,12),y=ground(X,Z)
   if(y<1.25||X*X+Z*Z<15||Math.abs(X+6.3)<2.83&&Math.abs(Z-2)<2.68||Z>0&&Math.abs(X-road(Z))<1.06)continue
   const H=r(.075,.39),hue=r(),base=mix('#197258','#accd39',hue)
   rosette(X,y-.02,Z,H,base,true)
   for(let j=0;j<4;j++){
     const x=X+r(-H,H),z=Z+r(-H,H),h=r(.11,.32)
     const a=r(0,tau),w=r(.02,.055),c=mix(base,'#dee061',r(.15,.67))
     leaves.tri(leaves.vertex(x-w,y,z,dim(c,.5)),leaves.vertex(x+w,y,z,dim(c,.54)),leaves.vertex(x+.12*cos(a),y+H+h,z+.15*sin(a),c))
   }
   if(i%3===0){
     const k=r(),color=k<.38?'#fffcda':k<.56?'#ffabcf':k<.8?'#ffcc32':'#a599ff'
     for(let j=0;j<5;j++){
       const x=X+r(-H,H),z=Z+r(-H,H)
       rosette(x,y+H+r(.02,.12),z,.076,color,false)
     }
   }
 }
 const bush=leaves.mesh(f,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 bush.receiveShadow=true
 const post=(x,y,z)=>{
   g.box(x,y+.49,z,.089,1.05,.089,white)
   g.box(x,y+1.02,z,.12,.06,.12,'#cda972')
 }
 for(let side of [-1,1]){
   let prev
   for(let j=0;j<=36;j++){
     const z=3+j*.33,x=road(z),y=Math.max(.83,ground(x,z)+.28)
     if(side<0){
       g.box(x,y-.29,z,1.71,.49,.426,'#73523d')
       g.box(x,y-.04,z,1.72,.088,.325,mix('#ad7e54','#ceaa77',r()))
     }
     if(j%3===0){
       const X=x+side*.79;post(X,y,z)
       if(prev)for(let h of [.58,.96])g.beam([prev[0],prev[1]+h,prev[2]],[X,y+h,z],.067,.074,white)
       prev=[X,y,z]
     }
   }
 }
 for(let j=0;j<21;j++)g.box(-3.88+.238*j,.744,16.1,.227,.13,2.1,mix('#8b5133','#ca9265',r()))
 for(let Z of [15.4,16.86]){
   g.box(-1.5,.58,Z,5,.18,.17,'#674532')
   for(let X of [-3.64,-1,.61]){
     g.cyl(X,.41,Z,.099,.121,1.32,'#503e34')
     g.cyl(X,1,Z,.105,.107,.13,iron)
   }
 }
}

function cottage(g,windows){
 const red='#b84c2e',trim='#efdbba'
 g.box(-6.3,6.74,2,5.1,3.72,4.5,white)
 g.box(-6.3,5.32,2,5.39,.69,4.82,'#737b7c')
 g.box(-6.3,5.74,2,5.27,.19,4.72,'#b0a58c')
 g.box(-6.3,8.45,2,5.48,.15,4.72,'#6e493b')
 g.box(-7.88,9.61,2.55,.56,1.52,.51,'#995741')
 g.box(-7.88,10.42,2.55,.73,.17,.68,trim)
 g.box(-7.88,10.56,2.55,.58,.14,.55,iron)
 for(let k of [-1,1]){
   g.quad(g.vertex(-6.3,10.1,-.86,red),g.vertex(-6.3,10.1,4.86,red),g.vertex(-6.3+3*k,8.47,4.86,red),g.vertex(-6.3+3*k,8.47,-.86,red))
   for(let j=0;j<22;j++)g.beam([-6.3,10.11,-.84+j*.27],[-6.3+k*3,8.51,-.84+j*.27],.088,.081,'#da753e',true)
   const Z=2+k*2.25
   g.tri(g.vertex(-8.85,8.6,Z,white),g.vertex(-3.75,8.6,Z,white),g.vertex(-6.3,10.06,Z,white))
   for(let side of [-1,1]){
     const x=-6.3+side*1.51
     g.beam([-6.3,10.05,2+2.83*k],[-6.3+side*3,8.42,2+2.83*k],.16,.15,trim)
     g.box(x,7.25,Z+k*.04,1.27,1.42,.145,cop)
     windows.box(x,7.25,Z+k*.12,1.07,1.21,.046,white)
     g.box(x,7.25,Z+k*.15,.059,1.23,.055,trim)
     g.box(x,7.35,Z+k*.15,1.16,.06,.055,trim)
     g.box(x,6.51,Z+k*.18,1.4,.097,.36,white)
     g.box(x,6.26,Z+k*.22,1.18,.25,.24,'#9b5538')
     for(let j=0;j<7;j++)g.blob(x-.48+j*.16,6.43,Z+k*.29,.109,.12,.108,j%2?'#f69098':'#688e42')
   }
   g.box(-6.3,7.01,Z+k*.08,1.16,2.52,.21,iron)
   g.box(-6.3,7.,Z+k*.19,.93,2.36,.045,jade)
   g.box(-6.3,7.47,Z+k*.23,.68,.72,.04,iron)
   g.box(-6.3,6.46,Z+k*.23,.68,.86,.04,cop)
   g.blob(-5.99,6.92,Z+k*.29,.065,.07,.069,gold,1)
   g.box(-6.3,8.19,Z+k*.326,1.48,.115,.67,'#965133')
   for(let i=0;i<3;i++)g.box(-6.3,5.73-i*.14,Z+k*(.4+i*.31),1.35,.17,.38,'#baa887')
   g.box(-6.3+2.57*k,7.34,2,.17,1.42,2.02,cop)
   windows.box(-6.3+2.66*k,7.32,2,.05,1.24,1.84,white)
   for(let i of [-1,0,1])g.box(-6.3+2.693*k,7.34,2+.46*i,.06,1.26,.059,trim)
   g.box(-6.3+2.693*k,7.34,2,.06,.062,1.85,trim)
 }
 g.beam([-6.3,10.14,-.91],[-6.3,10.14,4.91],.21,.21,red,true)
}

// The close-up uses small machined mouldings, a weathered copper roof,
// and a stack of annular prisms around a warm central bull's-eye lens.
// The stair meets the tower at an angle. Rotate the entire doorway,
 // including the arch and its recessed fanlight, toward the landing.
function entry(g,m){
 const a=Math.atan2(3*sin(.72),3)
 const at=(x,h,d)=>[sin(a)*d+cos(a)*x,h,cos(a)*d-sin(a)*x]
 const block=(x,h,d,w,H,t,c)=>g.box(...at(x,h,d),w,H,t,c,a)
 for(let i=0;i<3;i++)block(0,6.969+i*.128,3.07-i*.153,1.51-i*.12,.14,.72-i*.09,'#d9c9a7')
 block(0,8.175,2.551,1.22,1.85,.30,iron)
 for(let i=-3;i<=3;i++)block(i*.144,8.184,2.715,.136,1.72,.044,i%2?'#226065':'#2e7173')
 for(let k of [-1,1]){
   block(.624*k,8.08,2.547,.168,1.993,.456,'#dfcda8')
   block(.626*k,9.034,2.576,.244,.123,.49,white)
   block(0,8.18+k*.659,2.751,.984,.096,.055,cop)
 }
 m.blob(...at(.32,8.15,2.819),.058,.061,.063,gold,1)
 const base=g.vertex(...at(0,9.08,2.618),iron)
 let prev
 for(let j=0;j<=16;j++){
   const u=PI*j/16
   const arc=(r,d)=>at(r*cos(u),9.08+r*sin(u),d)
   const cur=g.vertex(...arc(.625,2.618),cop)
   if(j)g.tri(base,prev,cur)
   if(j%4===0)m.beam(at(0,9.08,2.667),arc(.59,2.667),.037,.041,gold)
   if(j>0)g.beam(arc(.629,2.536),at(.629*cos(u-PI/16),9.08+.629*sin(u-PI/16),2.536),.208,.42,j%2?'#e3d8bf':white)
   prev=cur
 }
 block(0,9.738,2.547,.206,.262,.49,white)
}
function lantern(g,metal,lens){
 const rim=(h,d,th,col)=>metal.cyl(0,h,0,d,d,th,col,64)
 function rail(y,d,w,c,n=48){
   const line=new T.TorusGeometry(d,w,7,n).rotateX(PI*.5)
   metal.shape(line,0,y,0,1,1,1,c)
 }
 lathe(g,[
   [5.58,3.93,'#78776b'],[6.72,3.83,'#b0ac99'],[6.86,3.78,'#d4c6a8'],
   [6.91,3.67,'#efe0b8'],[6.91,2.9,'#aba287'],[6.91,2.51,'#756e60']
 ])
 lathe(g,[
   [7.13,2.5,'#a79e87'],[7.42,2.48,'#e4d9be'],[8.2,2.43,white],
   [16.84,1.85,white],[18.25,1.75,'#e6e0cf'],[18.91,1.72,'#aaa89e'],
   [19.1,1.78,'#b0aca2'],[19.26,1.93,'#fffaec'],[19.82,2.54,'#b5b6ae']
 ])
 rim(7.1,2.66,.45,cop)
 rail(7.31,2.56,.072,jade)
 for(const [h,d,w,c] of [
   [18.96,1.85,.137,cop],[19.81,2.59,.105,cop],[19.94,2.76,.21,iron],
   [20.066,2.7,.065,jade],[20.18,2.,.31,cop],[20.37,1.94,.078,gold],
   [20.74,1.67,.12,iron],[20.84,1.64,.07,'#b88542'],[23.47,1.61,.08,gold],
   [23.58,1.9,.16,cop],[23.69,1.98,.065,jade],[23.79,1.88,.15,iron]
 ])rim(h,d,w,c)
 lathe(metal,[[20.39,1.83,iron],[20.69,1.66,cop],[20.78,1.64,iron]])
 rail(19.98,2.75,.032,'#82a099')
 rail(21.15,2.53,.04,cop);rail(20.66,2.53,.025,iron)
 for(let i=0;i<24;i++){
   const a=tau*i/24
   metal.cyl(...polar(a,20.61,2.53),.027,.037,1.14,iron,8)
   metal.cyl(...polar(a,20.14,2.53),.061,.083,.145,cop,8)
   metal.blob(...polar(a,21.15,2.53),.054,.051,.054,'#95ae9f',1)
   metal.blob(...polar(a,19.93,2.76),.049,.049,.04,gold,1)
   if(i%2===0){
     metal.beam(polar(a,19.1,1.81),polar(a,19.79,2.53),.117,.134,'#6d827d')
     metal.cyl(...polar(a,22.15,1.535),.054,.064,2.76,iron,12)
     for(const h of [20.94,23.36])metal.cyl(...polar(a,h,1.535),.079,.081,.105,'#cca466',12)
     metal.beam(polar(a,20.88,1.53),polar(a+tau/12,23.4,1.53),.023,.023,cop,true)
   }
 }
 rail(22.15,1.527,.022,cop)
 const cap=[]
 for(let i=0;i<=18;i++){
   const a=i*PI/36
   cap.push([23.86+1.39*sin(a),1.81*cos(a),mix('#224955','#588f85',sin(a))])
 }
 lathe(metal,cap)
 for(let i=0;i<12;i++){
   const a=tau*i/12
   for(let k=1;k<cap.length;k++){
     const [Y,D]=cap[k-1],[y,d]=cap[k]
     metal.beam(polar(a,Y,D),polar(a,y,d),.04,.043,'#608379',true)
   }
 }
 rail(23.87,1.807,.062,cop)
 for(const [h,d,w,c] of [[25.24,.41,.14,cop],[25.36,.303,.17,iron],[25.49,.31,.081,gold],[25.63,.184,.25,cop]])rim(h,d,w,c)
 metal.blob(0,25.8,0,.165,.18,.165,gold,2)
 metal.cyl(0,26.73,0,.021,.047,1.93,iron,12)
 rim(21.01,.94,.134,iron);rim(23.27,.94,.134,iron)
 for(let h of [21.11,21.73,22.57,23.18])rail(h,.913,.039,'#b68844')
 const facets=[]
 for(let j=0;j<5;j++){
   const y=21.09+j*.127
   facets.push([y,.858,white],[y+.038,.924,white],[y+.106,.904,white],[y+.123,.858,white])
 }
 for(let i=0;i<=18;i++){
   const a=i*PI/18
   facets.push([21.723+i*.0474,.857+.139*sin(a),white])
 }
 for(let j=0;j<5;j++){
   const y=22.58+j*.127
   facets.push([y,.858,white],[y+.021,.904,white],[y+.088,.924,white],[y+.122,.858,white])
 }
 lathe(lens,facets,64)
 for(let i=0;i<6;i++)metal.cyl(...polar(i*PI/3+.18,22.15,.944),.021,.021,2.12,'#9c773f',8)
}

function glassMaterial(u,outer){
 const mat=new T.ShaderMaterial({
   transparent:outer,depthWrite:!outer,fog:true,
   uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...u},
   vertexShader:`
     varying vec3 pos,eye,nn;
     #include <fog_pars_vertex>
     void main(){
       vec4 mvPosition=modelViewMatrix*vec4(position,1.);
       pos=position;
       nn=normalize(mat3(modelMatrix)*normal);
       eye=-mvPosition.xyz*mat3(viewMatrix);
       gl_Position=projectionMatrix*mvPosition;
       #include <fog_vertex>
     }`,
   fragmentShader:`
     uniform sampler2D dayMap,nightMap;
     uniform float late,seconds;
     varying vec3 pos,eye,nn;
     #include <fog_pars_fragment>
     void main(){
       vec3 v=normalize(eye),n=normalize(nn);
       vec3 reflected=reflect(-v,n);
       vec2 uv=vec2(atan(reflected.x,-reflected.z)*.159155+.62,asin(clamp(abs(reflected.y),.0,1.))*.955);
       // A single pixel can cover several Fresnel prisms in a long shot.
       // Use ray derivatives, not wrapped longitude, to choose a mip.
       float span=length(fwidth(reflected))/max(.22,length(reflected.xz));
       float lod=clamp(log2(max(4.,1304.*span)),2.,10.);
       vec3 sky=mix(textureLod(dayMap,uv,lod).rgb,textureLod(nightMap,uv,lod).rgb,late);
       sky=sky*sky*mix(.26,1.,smoothstep(-.15,.2,reflected.y));
       float rim=pow(max(0.,1.-dot(n,v)),3.);
       float a=atan(pos.x,pos.z);
       float y=pos.y-22.15;
       vec3 lamp=vec3(1.,.585,.163);
       `+(outer?`
       float streak=smoothstep(.989,1.,cos(12.*a+y*.51));
       streak=mix(streak,.026,smoothstep(.014,.17,length(fwidth(pos.xz))));
       vec3 tint=sky*.81+vec3(.034,.095,.118)+streak*vec3(.14,.201,.235);
       tint+=lamp*.41*late*exp(-y*y*2.);
       gl_FragColor=vec4(tint,.17+.31*rim+.104*streak);
       `:`
       vec3 ray=refract(-v,n,.664);
       float through=dot(ray,normalize(vec3(pos.x,0.,pos.z)));
       float focus=exp(-16.*(1.+through));
       float height=abs(y-ray.y*.87);
       float band=1.-smoothstep(.017,.063,abs(fract((y+.032)/.127)-.5));
       float center=exp(-height*height*13.);
       float edge=mix(abs(y)>.427?band:0.,.054,smoothstep(.009,.094,fwidth(y)));
       float sweep=.5+.5*cos(a*3.-seconds*1.22);
       float intensity=.235+.61*focus+1.47*center+1.34*pow(sweep,7.)*focus;
       vec3 glass=.31*sky+vec3(.036,.101,.147)+vec3(.115,.20,.234)*rim;
       vec3 flash=mix(lamp,vec3(1.,.89,.56),center*focus)*intensity;
       gl_FragColor=vec4((glass+flash*(.096+late*1.78))*(1.-edge*.48)+edge*vec3(.25,.167,.05),1.);
       `)+`
       #include <fog_fragment>
     }`
 })
 return mat
}

export function beacon(parent,x,z){
 const world=parent.parent||parent
 if(copies.has(world)){
   const {root,update}=copies.get(world)
   const instance=root.clone()
   instance.position.set(x,0,z)
   parent.add(instance)
   return update
 }
 const root=new T.Group(),g=new Batch(),metal=new Batch(),lens=new Batch(),windows=new Batch()
 root.position.set(x,0,z);parent.add(root)
 shore(g,root,rand(107))
 cottage(g,windows)
 lantern(g,metal,lens)
 entry(g,metal)
 for(let k=0;k<4;k++){
   const a=k*PI*.5
   for(let i=0;i<3;i++){
     const h=9.32+i*3.23,d=2.49-(h-7.2)*.065
     g.box(...polar(a,h,d),.98,1.68,.29,'#c3bba7',a)
     g.box(...polar(a,h,d+.135),.84,1.48,.092,cop,a)
     windows.box(...polar(a,h,d+.192),.689,1.33,.037,white,a)
     g.box(...polar(a,h,d+.214),.056,1.38,.05,white,a)
     for(let j of [-1,1])g.box(...polar(a,h+j*.225,d+.214),.75,.045,.046,white,a)
     g.box(...polar(a,h-.79,d+.143),1.14,.116,.36,'#ecdbb8',a)
     g.box(...polar(a,h+.821,d+.082),1.08,.11,.256,white,a)
   }
 }
 const tower=g.mesh(root,mineral(true))
 tower.castShadow=tower.receiveShadow=true
 tower.userData.shoreIndices=tower.geometry.index.count
 const hardware=metal.mesh(root,new T.MeshPhongMaterial({vertexColors:true,specular:0x827766,shininess:34,side:T.DoubleSide}))
 hardware.castShadow=hardware.receiveShadow=true
 hardware.userData.shoreIndices=hardware.geometry.index.count
 const sky=parent.parent?.children.find(o=>o.material?.uniforms?.clouds)?.material.uniforms
 const u={late:{value:0},seconds:{value:0},dayMap:sky?.clouds||{value:null},nightMap:sky?.evening||{value:null}}
 hardware.material.onBeforeCompile=shader=>{
   shader.uniforms.late=u.late
   shader.fragmentShader='uniform float late;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 V=normalize(vViewPosition);
     vec3 W=transformDirectionByInverseViewMatrix(normal,viewMatrix);
     float edge=pow(1.-clamp(dot(V,normal),0.,1.),3.);
     float skylight=smoothstep(-.25,.76,W.y);
     outgoingLight+=mix(vec3(.06,.15,.184),vec3(.185,.108,.073),late)*(.095+skylight*.52+edge*.78);
     outgoingLight+=edge*mix(vec3(.132,.194,.23),vec3(.274,.126,.032),late);
     #include <opaque_fragment>`)
 }
 lens.mesh(root,glassMaterial(u,false))
 const shell=new T.Mesh(new T.CylinderGeometry(1.52,1.52,2.61,12,1,true).translate(0,22.15,0),glassMaterial(u,true))
 root.add(shell)
 const lamp=new T.MeshBasicMaterial({vertexColors:true})
 windows.mesh(root,lamp)
 const day=new T.Color('#345569'),night=new T.Color('#ffde86')
 const update=(t,dusk=0)=>{
   u.late.value=dusk;u.seconds.value=t
   lamp.color.copy(day).lerp(night,dusk*.93)
 }
 copies.set(world,{root,update})
 return update
}
