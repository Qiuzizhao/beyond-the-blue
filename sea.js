import * as T from 'three'
import skyURL from './cumulus.webp'
import eveningURL from './dusk.webp'
import spectrum from './wave_field.bin'

// Radiance is accumulated in linear light, including values above display white.
// Fog, sky and its reflected image share the same horizon and solar directions.
const skyModel = `
  uniform sampler2D clouds, evening;
  uniform float t, dusk;
  uniform bool ready, eveningReady;
  uniform vec3 sunDir;
  const vec3 blueHaze=vec3(.718,.901,.963);
  vec3 linearRGB(vec3 c){return sRGBTransferEOTF(vec4(max(c,vec3(0.)),1.)).rgb;}
  vec3 horizon(){return linearRGB(mix(blueHaze,vec3(.987,.596,.483),dusk));}
  vec3 skyLight(vec3 ray,float level){
    float el=asin(clamp(ray.y,0.,1.));
    vec2 uv=vec2(atan(ray.x,-ray.z)*.159154943+.62+.006*sin(t*.019),el*.95492966);
    vec2 dayUV=uv+vec2(0.,.048*(1.-smoothstep(.035,.32,el)));
    vec3 day=ready ? textureLod(clouds,dayUV,level).rgb : mix(blueHaze,vec3(.065,.48,.87),smoothstep(0.,.31,ray.y));
    // A second low bank sits behind the towers, broken up by distance haze.
    if(el<.142 && ready && dusk<.999){
      vec3 bank=textureLod(clouds,vec2(uv.x*2.+.415,el*2.72+.082),level+.56).rgb;
      float soft=smoothstep(.60,.975,bank.r)*(1.-smoothstep(.018,.142,el));
      day=mix(day,bank,.78*soft);
    }
    day=mix(day,vec3(.132,.364,.754),smoothstep(.89,1.36,el));
    vec3 warm=eveningReady && dusk>.001 ? textureLod(evening,uv,level).rgb : day;
    // More chroma on the evening cloud faces with cooler, violet undersides.
    float lightness=dot(warm,vec3(.27,.62,.11));
    warm=mix(vec3(lightness),warm,1.19);
    warm+=vec3(.006,-.038,.048)*(1.-smoothstep(.44,.87,lightness));
    float cloud=smoothstep(.65,.97,day.r);
    float air=smoothstep(.0,.022,ray.y);
    vec3 col=linearRGB(mix(day,warm,dusk));
    col*=1.+cloud*.115*(1.-dusk);
    float a=max(dot(ray,sunDir),0.);
    vec3 glow=mix(vec3(1.,.955,.79),vec3(1.,.636,.105),dusk);
    col+=glow*((.075+.061*dusk)*pow(a,14.)+(.26+.22*dusk)*pow(a,137.)+.40*pow(a,720.));
    return mix(horizon(),col,air);
  }
`
const skyVertex=`
  varying vec3 direction;
  void main(){
    direction=position;
    vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    #ifdef USE_REVERSED_DEPTH_BUFFER
      gl_Position=vec4(clip.xy,0.,clip.w);
    #else
      gl_Position=clip.xyww;
    #endif
  }
`
const skyFragment=skyModel+`
  varying vec3 direction;
  void main(){
    vec3 d=normalize(direction);
    // The daytime panorama spans 8192 texels around the azimuth. Use
    // direction derivatives so crossing its longitude seam cannot spike LOD.
    float angularPixel=max(length(dFdx(d)),length(dFdy(d)));
    float panoramaLod=max(0.,log2(1304.*angularPixel));
    vec3 color=skyLight(d,panoramaLod);
    float ds=length(d-sunDir);
    float disk=1.-smoothstep(.0125+.004*dusk,.0145+.004*dusk,ds);
    color+=mix(vec3(1.,.985,.93),vec3(1.,.78,.36),dusk)*
      (disk*5.4+.74*exp(-ds*48.)+.14*exp(-ds*8.));
    gl_FragColor=vec4(color,1.);
  }
`
const waterVertex=`
  varying vec3 worldPos;
  void main(){
    worldPos=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(worldPos,1.);
  }
`
const waterFragment=skyModel+`
  varying vec3 worldPos;
  uniform sampler2D field,mirror;
  uniform mat4 textureMatrix;
  uniform vec2 mirrorPixel;
  float lineAt(float x){
    return 34.*(cos(x*.0109083078)-1.)+8.*(cos(x*.0163624617)-1.);
  }
  // Each lattice closes exactly after the train's 2304-metre loop.
  vec2 lattice(vec2 p,vec2 f){
    return mat2(f.x,f.y,-f.y,f.x)*p*(1./2304.);
  }
  vec2 grad(vec4 w){return (w.rg-.50196)*6.89189;}
  float sq(float x){return x*x;}
  float relief(vec2 uv){return texture2D(field,uv).a;}
  // A common world-space footprint keeps successive levels of refraction
  // from multiplying each other's derivatives. The minimum footprint also
  // integrates the shortest waves over a fraction of one moving frame.
  vec4 filteredField(vec2 uv,float lod){
    return textureLod(field,uv,max(0.,lod));
  }
  void main(){
    vec2 p=worldPos.xz;
    vec3 v=worldPos-cameraPosition;
    float dist=max(.01,length(v));
    v/=dist;
    float down=clamp(-v.y,.0,1.);
    vec2 axis=normalize(v.xz+vec2(.00001));
    vec2 crossWind=vec2(-axis.y,axis.x);
    vec2 px=dFdx(p),py=dFdy(p);
    float span=sqrt(dot(px,px)+dot(py,py));
    // Fixed integration width in metres avoids pumping when frame times
    // vary. At cruise speed adjacent samples are about 12 cm apart at 60 Hz.
    float footprint=sqrt(sq(.176)+sq(1.07*span));
    float fieldLod=log2(footprint*(512./2304.));
    float unresolved=smoothstep(.08,.84,span);

    // Long surface folds, opposing wind ripples and short capillary waves.
    // LOD offsets are log2 of each lattice frequency's magnitude.
    vec4 fold=filteredField(lattice(p,vec2(36.,9.))+t*vec2(.0023,-.0081),fieldLod+5.21);
    vec4 wave=filteredField(lattice(p,vec2(61.,-88.))+t*vec2(-.0041,.0147),fieldLod+6.74);
    vec4 ripple=filteredField(lattice(p,vec2(-181.,203.))+t*vec2(.013,-.018)+.002*grad(fold),fieldLod+8.09);
    vec4 fine=filteredField(lattice(p,vec2(325.,162.))+t*vec2(-.008,.032),fieldLod+8.51);
    vec2 swell=.67*grad(fold)+.48*mat2(.57,.821,-.821,.57)*grad(wave);
    vec2 slopes=swell+(.27*grad(ripple)+.115*grad(fine))*(1.-.85*unresolved);
    float across=dot(slopes,crossWind),along=dot(slopes,axis);
    float nearWater=1.-smoothstep(24.,190.,dist);
    vec3 n=normalize(vec3(slopes.x*.0107,1.,slopes.y*.0107));
    vec3 ray=reflect(v,n);
    // A well-resolved cloud reflection with fine horizontal bands at grazing angles.
    // A normal perturbation deflects the reflected ray by twice the slope.
    // The RMS slope change of the packed spectrum saturates at grazing
    // angles. Use a continuous estimate rather than the instantaneous
    // derivative of one noisy facet (which would flicker between mip levels).
    float support=sqrt(sq(span)+sq(.074));
    float slopeRms=.54*support/(.166+support);
    float cloudSpan=2.*.0107*1304.*slopeRms;
    float skyLod=.5*log2(4.8+sq(.73*cloudSpan));
    vec3 sky=skyLight(ray,skyLod);
    float facing=clamp(-dot(v,n),0.,1.);
    float fresnel=pow(1.-facing,3.6);
    float skyAmount=mix(.078+.39*fresnel,.31+.56*fresnel,dusk);
    skyAmount*=1.-.72*smoothstep(.80,.995,down);
    skyAmount*=1.-.43*smoothstep(.94,.995,1.-down);

    // Sample a stationary, refracted seabed. Macro bathymetry and small coral
    // colonies occupy different scales from the travelling surface patterns.
    vec2 bank=lattice(p,vec2(7.,-5.));
    vec2 bend=vec2(relief(bank),relief(bank.yx+vec2(.53,.08)))-.5;
    float sandbar=relief(bank+.079*bend+vec2(.14,.37));
    float lagoon=relief(lattice(p,vec2(-13.,19.))+.078*bend);
    float bankHeight=.76*sandbar+.24*lagoon;
    float shelf=smoothstep(.27,.688,bankHeight);
    float depth=mix(8.2,1.48,shelf);
    vec3 bedNormal=normalize(vec3(swell.x*.0094,1.,swell.y*.0094));
    vec3 refracted=refract(v,bedNormal,.75019);
    vec2 bed=p+depth*refracted.xz/max(.15,-refracted.y);
    vec2 stone=lattice(bed,vec2(49.,-38.));
    float strata=filteredField(stone+.10*bend,fieldLod+5.96).a;
    float pebbles=filteredField(stone*4.0+vec2(.37,.28),fieldLod+7.96).a;
    float grain=filteredField(stone*13.0+pebbles*.022,fieldLod+9.66).a;
    float coral=smoothstep(.465,.713,.58*strata+.28*pebbles+.14*grain);
    depth+=.91*(strata-.48)+.31*(grain-.49);
    vec3 bottom=mix(vec3(.87,.99,.79),vec3(.34,.495,.375),coral);
    bottom*=.64+.45*pebbles+.34*grain;
    // Refracted sun rays concentrate on the sand along moving, broken filaments.
    vec2 cu=lattice(bed,vec2(96.,12.))+.0027*grad(fold);
    float lens1=filteredField(cu+vec2(.006,-.008)*t,fieldLod+6.82).b;
    float lens2=filteredField(cu.yx*1.5+vec2(.013,.004)*t+.003*grad(wave),fieldLod+7.41).b;
    float caustic=pow(max(.0,lens1+lens2-.44),2.);
    bottom*=1.+(.91*caustic+.11*(lens1+lens2)-.09)*nearWater;
    // Wavelength-dependent extinction lets the blue persist in the deep channel.
    vec3 deep=vec3(.005,.116,.243);
    float path=depth*(.78+.21/max(.55,-refracted.y));
    vec3 transmission=exp(-path*vec3(1.61,.288,.414));
    vec3 sea=mix(deep,bottom,transmission);
    sea+=vec3(.0,.064,.044)*shelf;
    float mist=smoothstep(.064,.186,down);
    sea=mix(vec3(.007,.113,.245),sea,mist);
    float shadowBank=relief(lattice(p,vec2(-4.,3.))+vec2(.03,-.002*t));
    sea*=.82+.28*smoothstep(.32,.69,shadowBank);
    sea=mix(sea,vec3(.022,.038,.120)+sea*vec3(.028,.048,.112),dusk);

    // Shadows under the deck, on the projected bottom, and at each footing.
    float under=abs(p.y-lineAt(p.x));
    vec2 projected=p+sunDir.xz*4.5/max(sunDir.y,.14);
    float band=abs(projected.y-lineAt(projected.x))+.053*along;
    float shade=(1.-smoothstep(1.9,3.15,band))*(1.-.66*dusk);
    float bedShadow=abs(bed.y-lineAt(bed.x));
    sea*=mix(vec3(1.),vec3(.35,.50,.64),shade);
    sea*=.60+.40*smoothstep(.2,3.6,bedShadow);
    vec3 col=mix(sea,sky*vec3(.74,.856,.982),skyAmount);
    // Filter the mirrored scene in the direction in which ripples spread it.
    vec4 projectedUV=textureMatrix*vec4(worldPos,1.);
    vec2 uv=projectedUV.xy/projectedUV.w;
    vec2 distortion=vec2(.0018,.0064)*(.45+.55*nearWater)*(1.-.52*unresolved);
    vec2 waves=vec2(across,along)*distortion;
    vec2 lookup=uv+waves;
    // Offset two taps along the long axis of the footprint instead of
    // smearing verticals (masts, windows, piers) equally in both directions.
    vec2 extent=distortion*slopeRms/mirrorPixel;
    float mirrorLod=.5*log2(1.+sq(max(extent.x,.46*extent.y)));
    vec2 tap=mirrorPixel*vec2(.31,.65+.38*extent.y);
    vec4 reflected=textureLod(mirror,lookup,mirrorLod)*.48+
       (textureLod(mirror,lookup+tap,mirrorLod)+textureLod(mirror,lookup-tap,mirrorLod))*.26;
    vec2 border=min(lookup,1.-lookup);
    float mask=smoothstep(.0,.014,min(border.x,border.y))*reflected.a;
    float weight=(.76-.23*down)*(1.-smoothstep(130.,353.,dist));
    vec3 reflectedLight=reflected.rgb/max(reflected.a,.006);
    col=mix(col,reflectedLight*vec3(.63,.78,.86),mask*weight);
    float gap=under-.35;
    float footing=max(abs(mod(p.x,12.)-6.)-.945,gap-1.0);
    float shore=footing+.077*along+.032*across;
    col*=.65+.35*smoothstep(-.24,.74,shore);
    float lace=(1.-smoothstep(.012,.17+.12*min(span,1.),abs(shore-.105)))*(1.-unresolved);
    col=mix(col,mix(vec3(.82,.99,.94),vec3(.55,.35,.40),dusk),lace*(.37+.53*ripple.a));

    // Anisotropic sun track. Faint silver ripples surround individual hot facets.
    vec2 sunAxis=normalize(sunDir.xz);
    float cosSun=max(dot(axis,sunAxis),0.);
    float miss=dot(crossWind,sunAxis);
    float horizonWeight=1.-smoothstep(.61,.96,down);
    float streak=exp(-sq(miss*(4.75+1.25*dusk)))*smoothstep(.4,.8,cosSun);
    float incidence=exp(-sq((ray.y-sunDir.y)*2.85));
    float lobe=exp(-sq((miss+across*.028)*11.))*smoothstep(.6,.95,cosSun);
    // Short crests catch narrow flecks of sunlight across a wider penumbra.
    vec4 comb=filteredField(lattice(p,vec2(398.,-103.))+t*vec2(.018,-.034),fieldLod+8.68);
    float fineWave=.445*along+.197*dot(grad(fine),axis)+.226*dot(grad(ripple),axis)+.135*grad(comb).g;
    // Broaden only unresolved facets. Transfer their energy to the silver
    // streak instead of letting subpixel points pop on and off at distance.
    // Integrate the nonlinear specular threshold over the same spatial
    // footprint. An instantaneous fwidth here produced shimmering 2x2 quads.
    float fwidthWave=.205+.178*unresolved+.475*slopeRms;
    float threshold=mix(1.32,.665,pow(streak,.59));
    float shard=smoothstep(threshold-fwidthWave,threshold+fwidthWave,fineWave);
    float clear=horizonWeight*(1.-mask*.94)*(1.-.96*shade)*(.28+.72*smoothstep(.01,.10,down));
    float radiance=(.057*streak+.108*lobe)*(.45+.55*incidence);
    radiance+=shard*(.285+.75*streak)*(.62+.38*incidence)*(1.-.48*dusk)*(1.-.95*unresolved);
    radiance+=.043*streak*unresolved*(1.-.65*dusk);
    float silver=smoothstep(.45,1.55,fineWave)*(.04+.18*pow(streak,.39));
    radiance+=silver*(1.-.65*dusk);
    float sunsetBeam=exp(-sq(miss*22.))*smoothstep(.75,.95,cosSun);
    radiance+=dusk*(.13*streak+.67*sunsetBeam)*(.26+incidence)*(1.-.86*smoothstep(.10,.46,down));
    col+=mix(vec3(1.,.987,.86),vec3(1.,.668,.15),dusk)*radiance*clear;
    col+=vec3(.016,.026,.039)*(.5+.5*along)*nearWater;
    float fogDistance=dist*sqrt(19./max(cameraPosition.y,19.));
    float veil=smoothstep(110.,416.,fogDistance);
    col=mix(col,linearRGB(mix(vec3(.42,.716,.882),vec3(.717,.391,.533),dusk)),veil*.40);
    col=mix(col,horizon(),smoothstep(310.,728.,fogDistance));
    gl_FragColor=vec4(max(vec3(.0),col),1.);
  }
`

export function createSea(scene){
  const field=new T.DataTexture(spectrum,512,512,T.RGBAFormat)
  field.wrapS=field.wrapT=T.RepeatWrapping
  field.magFilter=T.LinearFilter
  field.minFilter=T.LinearMipmapLinearFilter
  field.generateMipmaps=true
  field.anisotropy=4
  field.needsUpdate=true
  // A failed map also completes its manager and leaves the sky fallback active.
  const manager=new T.LoadingManager()
  const loaded=new Promise(resolve=>{manager.onLoad=resolve})
  const loader=new T.TextureLoader(manager),ready={value:false},eveningReady={value:false}
  const clouds=loader.load(skyURL,()=>{ready.value=true})
  const evening=loader.load(eveningURL,()=>{eveningReady.value=true})
  clouds.wrapS=evening.wrapS=T.RepeatWrapping
  const uniforms={
    field:{value:field},clouds:{value:clouds},evening:{value:evening},ready,eveningReady,
    t:{value:0},dusk:{value:0},sunDir:{value:new T.Vector3()},
    mirror:{value:null},textureMatrix:{value:new T.Matrix4()},mirrorPixel:{value:new T.Vector2()}
  }
  const sky=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
    uniforms,vertexShader:skyVertex,fragmentShader:skyFragment,side:T.BackSide,depthWrite:false
  }))
  sky.frustumCulled=false
  sky.renderOrder=3
  const ocean=new T.Mesh(new T.PlaneGeometry(4000,4000).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms,vertexShader:waterVertex,fragmentShader:waterFragment
  }))
  ocean.renderOrder=2
  scene.add(ocean,sky)
  const update=(time,camera,x,dusk=0)=>{
    uniforms.dusk.value=dusk
    uniforms.t.value=time
    uniforms.sunDir.value.set(-.972,.477-.383*dusk,-.205+.114*dusk).normalize()
    ocean.position.set(camera.position.x,0,camera.position.z)
  }
  update.loaded=loaded
  update.sky=sky
  update.ocean=ocean
  update.sun=uniforms.sunDir.value
  update.setReflection=(tex,matrix)=>{
    uniforms.mirror.value=tex
    uniforms.textureMatrix.value=matrix
    uniforms.mirrorPixel.value.set(1/tex.image.width,1/tex.image.height)
  }
  return update
}
