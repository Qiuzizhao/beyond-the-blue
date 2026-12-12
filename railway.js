import * as T from 'three'
import {Batch,frame,rail as h,rand,mix,sin,cos,length as loopLength} from './forms.js'

const railTime={value:0},railDusk={value:0},railViewHeight={value:1080}
const viewport=new T.Vector4()
const railSweep={value:0},exposures=new WeakMap()
// All spans share one camera sample per pass. Use separate records for
// the mirror and direct view. Smooth short frame-time variations so they
// don't turn into visible changes in ballast contrast.
function measureView(renderer,scene,camera){
  railViewHeight.value=renderer.getCurrentViewport(viewport).w
  const frame=renderer.info.render.frame
  let sample=exposures.get(camera)
  if(!sample){
    sample={frame,x:camera.position.x,travel:0}
    exposures.set(camera,sample)
  }
  if(sample.frame!==frame){
    const delta=camera.position.x-sample.x
    const distance=Math.abs(delta-loopLength*Math.round(delta/loopLength))
    sample.travel=distance>1 ? 0 : T.MathUtils.lerp(sample.travel,Math.min(.14,.5*distance),.23)
    sample.x=camera.position.x
    sample.frame=frame
  }
  railSweep.value=sample.travel
}
export function railLight(time,dusk=0){
  railTime.value=time
  railDusk.value=dusk
  sprayPaint.color.setRGB(1-.22*dusk,1-.39*dusk,1-.53*dusk)
}

// The material keeps Three's lighting, PCF shadows, distance fog and output
// transform. Local coordinates follow each cutwater around the bends.
const bridgePaint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})
const sprayPaint=new T.MeshBasicMaterial({vertexColors:true})
bridgePaint.onBeforeCompile=program=>{
  Object.assign(program.uniforms,{railTime,railDusk,railViewHeight,railSweep})
  program.vertexShader='attribute vec2 pierUV; attribute vec3 contour; uniform float railViewHeight; varying float pixelSize; varying vec2 pierXZ; varying vec3 railPoint;\n'+
    program.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    pierXZ=pierUV;
    railPoint=position;
    // Give subpixel handrails a continuous projected profile. Limit the
    // expansion to the distant views so the scale is exact in close-ups.
    float z=-(modelViewMatrix*vec4(position,1.)).z;
    pixelSize=max(0.,2.*z/(projectionMatrix[1][1]*railViewHeight));
    if(dot(contour,contour)>0.){
      // Posts have a square section; their corner radius overestimates
      // their face width by sqrt(2). Horizontal rails use the smaller span.
      bool post=contour.y==0.;
      float span=post ? .061 : 2.*abs(contour.y);
      float widen=clamp(1.34*pixelSize/span,1.,post?3.1:3.6);
      transformed+=contour*(widen-1.);
      float energy=mix(1.,post ? .64 : .66,smoothstep(.013,.072,pixelSize));
      vColor.rgb*=energy*mix(1.,.61,smoothstep(1.,3.6,widen));
    }`)
  program.fragmentShader=`
    varying vec2 pierXZ;
    varying vec3 railPoint;
    uniform float railTime,railDusk,railSweep;
    varying float pixelSize;
    float limestoneGrain(vec2 p){
      vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float stoneNoise(vec2 p){
      vec2 k=floor(p),u=fract(p);
      u=u*u*(3.-2.*u);
      return mix(mix(limestoneGrain(k),limestoneGrain(k+vec2(1,0)),u.x),
        mix(limestoneGrain(k+vec2(0,1)),limestoneGrain(k+vec2(1)),u.x),u.y);
    }
    float waveLight(vec2 p,float t,float footprint){
      p+=.22*vec2(cos(2.2*p.y+t),sin(2.6*p.x-t*.72));
      float a=sin(p.x*3.2-t*.71)+sin(p.y*3.7+t)+sin(dot(p,vec2(2.,-1.7))+t*.66);
      float b=cos(p.x*4.1+t*.4)+sin(p.y*2.8+t*1.26)+cos(3.*p.y+1.2*p.x-t);
      float veins=min(abs(a),abs(b));
      // Integrate the narrow caustic over the pixel footprint. Keep the
      // line energy when broadening it so the pier does not brighten.
      float scale=inversesqrt(1.+800.*footprint*footprint);
      return .29*exp(-4.*veins)+.71*scale*exp(-85.*veins*veins*scale*scale);
    }
  `+program.fragmentShader.replace('#include <opaque_fragment>',`
    float day=1.-railDusk;
    float level=railPoint.y;
    // Derivatives must be computed before the fragment-dependent branches.
    vec2 sheet=vec2(dot(railPoint.xz,vec2(.948,.867)),level);
    float sheetWidth=length(fwidth(sheet));
    vec2 deckWidth=fwidth(pierXZ);
    if(level<3.73){
      // Separate the diagonal cast shadow from the upward bounce. The latter
      // picks up moving turquoise ribbons close to the waterline.
      float t=railTime;
      float footprint=sheetWidth;
      float closeup=1.-smoothstep(.012,.043,footprint);
      float veins=mix(waveLight(sheet*vec2(2.05,3.4),t*.82,footprint),.145,
                        smoothstep(.018,.105,footprint));
      float stain=mix(stoneNoise(sheet*vec2(4.6,2.3)),.5,smoothstep(.11,.28,footprint));
      float fines=stoneNoise(sheet*vec2(28.,34.));
      float cloud=stoneNoise(sheet*vec2(2.3,1.3)+stain*.31);
      float grain=.92+.139*cloud+.086*(stain-.5)+closeup*.087*(fines-.5);
      float spotted=smoothstep(.68,.84,fines)*closeup;
      grain-=.056*spotted;
      float shadeEdge=-pierXZ.y+.14*pierXZ.x-.574*(level-1.6)+.052*(cloud-.5);
      float solar=smoothstep(-.13,.13,shadeEdge);
      float cap=1.-smoothstep(3.12,3.62,level);
      float occlusion=.66+.34*cap;
      float wet=.364+.071*stain+.017*sin(sheet.x*12.+t*.6);
      float dry=smoothstep(wet-.031-footprint*.35,wet+.026+footprint*.35,level);
      float bounce=1.-smoothstep(.18,3.22,level);
      vec3 sunWash=vec3(.41,.323,.18)*solar*cap;
      vec3 skyWash=vec3(.068,.119,.146)*(1.-solar);
      vec3 waterWash=(vec3(.006,.152,.176)+vec3(.43,.68,.52)*veins)*bounce;
      vec3 litStone=outgoingLight*(.714+.112*solar)+diffuseColor.rgb*(sunWash+skyWash)+waterWash;
      litStone=mix(litStone*vec3(.226,.406,.447),litStone,dry);
      outgoingLight=mix(outgoingLight*(.59+.41*dry)+waterWash*.27,litStone,day);
      outgoingLight*=grain*occlusion;
    }else{
      // Warm narrow rim at the coping and a cooler bounce below the girder.
      float rim=smoothstep(4.8,4.97,level)*(1.-smoothstep(5.00,5.035,level));
      vec2 uv=pierXZ;
      vec2 footprint=deckWidth;
      float px=max(footprint.x,footprint.y);
      float close=1.-smoothstep(.038,.165,px);
      float sampling=max(px,railSweep);
      float gritFilter=1.-smoothstep(.018,.078,sampling);
      float fine=1.-smoothstep(.006,.034,sampling);
      float lateral=abs(uv.y),railGap=abs(lateral-.61);
      float tieGap=abs(mod(uv.x+.375,.75)-.375);
      if(level>4.975&&level<5.355&&lateral<2.13){
        if(level<5.077&&lateral<1.585){
          // Broken aggregate, dust and contact shadows underneath ties.
          float pebble=stoneNoise(uv*15.4);
          float chips=stoneNoise(uv*31.7);
          float sand=stoneNoise(uv*86.);
          // Retain the stone pattern across the track, but average the
          // fast longitudinal component over the camera's travel.
          float rock=stoneNoise(uv*vec2(5.1,14.));
          float grit=mix((rock-.5)*.46*close,(pebble-.5)*.68,gritFilter)
            +fine*(chips-.5)*.66+(1.-smoothstep(.003,.013,sampling))*(sand-.5)*.33;
          float ash=stoneNoise(uv*2.07);
          vec3 stone=vec3(.78,.835,.93)+grit+vec3(.19,.13,.1)*(ash-.5);
          float shade=(1.-smoothstep(.104-.27*sampling,.233+.27*sampling,tieGap))*(1.-smoothstep(1.06,1.21,lateral));
          outgoingLight*=stone*(1.-.53*shade*close-.19*(1.-close));
          outgoingLight*=.66+.34*smoothstep(.066,.28,railGap);
        }else if(level<5.201&&lateral<1.12){
          vec2 grain=vec2(uv.x*63.,uv.y*3.9);
          float w=stoneNoise(grain+stoneNoise(uv*7.)*.69);
          float gap=smoothstep(.092-.33*sampling,.135+.33*sampling,tieGap);
          outgoingLight*=.87+.31*gap*close+.56*(w-.5)*fine;
          outgoingLight*=.52+.48*smoothstep(.16,.28,railGap);
        }else if(level>5.345&&railGap<.0675){
          float polish=1.-smoothstep(.018,.062,railGap);
          outgoingLight=mix(outgoingLight,vec3(.44,.53,.60)*(.41+.59*day),.76);
          outgoingLight+=mix(vec3(.72,.24,.105),vec3(.62,.58,.49),day)*mix(.54,polish,close);
          outgoingLight*=1.-.37*smoothstep(.046,.165,pixelSize);
        }else if(lateral>1.585){
          float joint=abs(mod(uv.x+1.5,3.)-1.5);
          float halfSpan=max(.0001,.5*max(footprint.x,railSweep));
          float seam=clamp((min(joint+halfSpan,.012)-max(joint-halfSpan,-.012))/(halfSpan*2.),0.,1.);
          outgoingLight*=1.+.25*(stoneNoise(uv*5.37)-.5)*close-.55*seam*close;
        }
      }
      // When a tie covers less than a pixel the metal plates, wooden
      // sleepers and gravel should converge to their area-averaged tone.
      if(level>=5.069&&level<5.28&&lateral<1.585){
        float merge=smoothstep(.047,.178,pixelSize);
        if(level<5.201)merge=max(merge,.83*smoothstep(.103,.425,px));
        vec3 average=mix(vec3(.089,.052,.039),vec3(.136,.106,.09),day);
        outgoingLight=mix(outgoingLight,average,.80*merge);
      }
      outgoingLight+=day*vec3(.155,.102,.041)*rim;
      outgoingLight+=vec3(.008,.033,.044)*(1.-smoothstep(3.74,4.6,level))*(.35+.65*day);
    }
    #include <opaque_fragment>`)
}

export function viaduct(parent,x0){
 const g=new Batch(),b=new Batch(),r=rand(x0+63),x1=x0+96
 const rails=[],deck=[]
 const steel='#505867',base='#d8c4a0',edge='#928678'
 const p=(x,y,z=0)=>{let [u,w]=frame(x,z);return [u,h+y,w]}
 function box(x,y,z,w,H,d,c){
   const [X,Z,a]=frame(x,z),start=g.p.length/3
   g.box(X,h+y,Z,w,H,d,c,a)
   // Untextured hardware must still have a lateral coordinate, otherwise
   // its foot is mistaken for ballast by the track-surface shader.
   if(Math.abs(z)>1.58)for(let i=start;i<g.p.length/3;i++){
     deck[2*i]=x-x0;deck[2*i+1]=z
   }
 }
 function strip(y,z,width,height,c,step=3,thin=false){
   let last
   for(let x=x0;x<=x1;x+=step){
     let is=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([i,j])=>g.vertex(...p(x,y+i*height*.5,z+j*width*.5),c))
     // Reuse pierUV for a continuous longitudinal/lateral deck coordinate.
     // x is relative to the segment so the gravel retains precision on long runs.
     for(let i=0;i<4;i++){
       deck[2*is[i]]=x-x0
       deck[2*is[i]+1]=z+(i===1||i===2?.5:-.5)*width
     }
     if(thin)rails.push([is[0]*3,g.p.length,p(x,y,z)])
     if(last) for(let i=0;i<4;i++)g.quad(last[i],last[(i+1)%4],is[(i+1)%4],is[i])
     last=is
   }
 }
 // Extrude only the exposed outline. Stacked rectangular strips
 // previously generated two coincident faces along every weld.
 function section(sign,outline,step=3){
   let last
   for(let x=x0;x<=x1;x+=step){
     let row=[]
     for(let j=0;j<outline.length;j++){
       const tint=outline[j][2]
       for(const [y,z] of [outline[j],outline[(j+1)%outline.length]]){
         const id=g.vertex(...p(x,y,z*sign),tint)
         deck[2*id]=x-x0;deck[2*id+1]=z*sign
         row.push(id)
       }
     }
     if(last)for(let i=0;i<row.length;i+=2){
       if(sign===1)g.quad(last[i],last[i+1],row[i+1],row[i])
       else g.quad(row[i],row[i+1],last[i+1],last[i])
     }
     last=row
   }
 }
 // Painted plate girders, recess under the walkway, bright edge on the rail.
 strip(-.493,0,4.48,.246,base)
 strip(-.676,0,3.98,.137,'#715f54')
 strip(-.964,0,3.23,.511,'#474250')
 strip(-.35,0,3.16,.14,'#726963')
 for(let s of [-1,1]){
   if(Math.abs(x0+48-576)>48&&Math.abs(x0+48-1632)>48){
    strip(.63,s*2.14,.058,.065,'#fff1d8',3,true)
    strip(.165,s*2.14,.042,.05,'#ebdece',3,true)
    for(let x=x0;x<x1;x+=3){
       let first=g.p.length
       box(x,.18,s*2.14,.061,.884,.061,'#fff1da')
       rails.push([first,g.p.length,p(x,.18,s*2.14),true])
       box(x,-.12,s*2.14,.123,.22,.11,steel)
    }
   }
   strip(-.943,s*1.691,.16,.591,'#785f51')
   strip(-1.247,s*1.683,.416,.086,'#433f46')
   strip(-1.184,s*1.694,.391,.054,'#c0926a')
   strip(-.656,s*1.84,.424,.087,'#987764')
   const bronze='#b39478',sand='#ffda9d',rim='#ffedbf'
   section(s,[
     [-.595,2.1825,bronze],[-.595,2.2875,bronze],[-.405,2.2875,sand],
     [-.405,2.298,sand],[-.300,2.298,sand],[-.300,2.271,rim],
     [-.236,2.271,rim],[-.236,2.097,rim],[-.300,2.097,rim],
     [-.300,2.136,sand],[-.405,2.136,sand],[-.405,2.1825,bronze]
   ])
   const rust='#965c43',head='#e3d6b9'
   section(s,[
     [-.167,.564,rust],[-.167,.656,rust],[-.041,.656,head],
     [-.041,.676,head],[.001,.676,head],[.001,.544,head],
     [-.041,.544,head],[-.041,.564,rust]
   ],1.5)
   for(let x=x0;x<x1;x+=2){
     box(x,-.928,s*1.808,.105,.51,.134,edge)
     box(x,-.611,s*2.096,.18,.096,.249,steel)
   }
 }
 for(let x=x0;x<x1;x+=.75){
   const first=g.p.length,[X,Z,a]=frame(x),C=cos(a),S=sin(a)
   box(x,-.226,0,.265,.15,2.19,mix('#4c433e','#81614e',r()))
   for(let sign of [-1,1]){
     box(x,-.139,.61*sign,.194,.032,.354,'#4a4040')
     for(let z of [.49,.73])box(x,-.101,z*sign,.073,.051,.063,'#8a674e')
   }
   for(let i=first;i<g.p.length;i+=3){
     const dx=g.p[i]-X,dz=g.p[i+2]-Z
     deck[2*i/3]=x-x0+C*dx-S*dz
     deck[2*i/3+1]=S*dx+C*dz
   }
 }
 const localStart=g.p.length/3,coords=[]
 for(let x=x0+6;x<x1;x+=12){
   const [X,Z,a]=frame(x),C=cos(a),S=sin(a)
   // Cut chamfers into all four edges of the tapered pier, including its
   // stepped granite footing. Each course shares a continuous silhouette.
   const stone=mix('#e0d6bc','#fbf1cf',r(.18,.86))
   function corner(u,v,y,c){
     coords.push(u,v)
     return g.vertex(X+u*C+v*S,y,Z-u*S+v*C,c)
   }
   function ring(y,w,d,bev,c){
     let u=w/2,v=d/2
     return [[u,-v+bev],[u,v-bev],[u-bev,v],[-u+bev,v],[-u,v-bev],[-u,-v+bev],[-u+bev,-v],[u-bev,-v]].map(([i,j])=>corner(i,j,y,c))
   }
   let bottom
   for(const [y,w,d,bevel,c] of [
     [-.35,2.02,2.772,.169,'#7f9287'],
     [.259,1.994,2.744,.167,'#a6b6a0'],
     [.327,1.90,2.65,.149,'#cad0b7'],
     [.489,1.878,2.624,.141,stone],
     [3.328,1.476,1.973,.103,stone],
     [3.517,1.47,1.97,.102,'#d7c4a6'],
     [3.559,1.556,2.09,.102,'#bfae92'],
     [3.688,1.84,2.478,.11,'#c9bca0']
   ]){
     const next=ring(y,w,d,bevel,c)
     if(bottom)for(let i=0;i<8;i++){
       let j=(i+1)%8
       g.quad(bottom[i],next[i],next[j],bottom[j])
     }
     bottom=next
   }
   const start=g.p.length/3
   box(x,-1.637,0,1.907,.142,2.956,'#b5a387')
   box(x,-1.482,0,2.044,.188,3.788,'#e0caaa')
   box(x,-1.385,0,2.099,.064,3.81,'#f4ddb4')
   for(let s of [-1,1]){
     box(x,-1.319,s*1.485,1.268,.099,.616,'#433c3d')
     box(x,-1.285,s*1.471,1.413,.053,.766,'#91715e')
   }
   for(let i=start;i<g.p.length/3;i++){
     let u=g.p[i*3]-X,v=g.p[i*3+2]-Z
     coords.push(C*u-S*v,S*u+C*v)
   }

   // Broken arcs of foam curl around the masonry at sea level. Flat, irregular
   // pentagons keep even the longest views down the viaduct inexpensive.
   function foam(u,v,height,w,d,c){
     const outline=[]
     for(const [dx,dz] of [[1,.17],[.31,-.91],[-.76,-.58],[-.97,.48],[.42,.96]]){
       const i=u+w*dx,j=v+d*dz
       outline.push(b.vertex(X+i*C+j*S,height,Z-i*S+j*C,c))
     }
     b.quad(...outline.slice(0,4))
     b.tri(outline[0],outline[3],outline[4])
   }
   for(let side of [-1,1]){
     for(let j=0;j<11;j++){
       let u=r(-1.07,1.07),v=(1.387+r(0,.182)-.14*u*u)*side
       foam(u,v,.052,r(.046,.24),r(.038,.101),'#d9ffff')
       u=(1.015+r(0,.134))*side;v=r(-1.255,1.255)
       foam(u,v,.037,r(.032,.075),r(.098,.295),'#d1f5ed')
     }
   }
 }
 const contour=new Float32Array(g.p.length)
 for(const [start,end,center,vertical] of rails){
   for(let i=start;i<end;i+=3){
     contour[i]=g.p[i]-center[0]
     contour[i+1]=vertical?0:g.p[i+1]-center[1]
     contour[i+2]=g.p[i+2]-center[2]
   }
 }
 const bridge=g.mesh(parent,bridgePaint)
 bridge.geometry.setAttribute('contour',new T.BufferAttribute(contour,3))
 bridge.onBeforeRender=measureView
 const local=new Float32Array(bridge.geometry.attributes.position.count*2)
 for(let k=0;k<deck.length;k++)local[k]=deck[k]||0
 local.set(coords,localStart*2)
 bridge.geometry.setAttribute('pierUV',new T.BufferAttribute(local,2))
 bridge.receiveShadow=bridge.castShadow=true
 b.mesh(parent,sprayPaint)
 return bridge
}
