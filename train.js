import * as THREE from 'three';

// The Aomi line. Dimensions in metres from rail level, +X is the leading cab.
const PI = Math.PI;
const red = 0x159dc2, scarlet = 0xebb961, wine = 0x205370, enamel = 0xfff7da;
const steel = 0x939fa4, chrome = 0xe2e7df, navy = 0x26384a, rubber = 0x172637;
const metal = 0x415263, wood = 0xa4633c, cedar = 0xe1ab67;
const vec = (...v) => new THREE.Vector3(...v);

// Bake the fittings into indexed buffers by surface, instead of keeping a scene
// graph node and a draw call for each screw, strip, wheel and handrail.
function batch() {
  const positions = [], normals = [], colors = [], uv = [], indices = [];
  const point = vec(), normal = vec(), tint = new THREE.Color(), nm = new THREE.Matrix3();
  function append(shape, matrix, color, rect = [0, 0, 1, 1]) {
    const start = positions.length / 3;
    const {position:p, normal:n, uv:t} = shape.attributes;
    nm.getNormalMatrix(matrix);
    tint.setHex(color);
    for(let i=0; i<p.count; ++i) {
      point.fromBufferAttribute(p,i).applyMatrix4(matrix);
      normal.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();
      positions.push(point.x,point.y,point.z);
      normals.push(normal.x,normal.y,normal.z);
      colors.push(tint.r,tint.g,tint.b);
      uv.push(rect[0]+t.getX(i)*rect[2], rect[1]+t.getY(i)*rect[3]);
    }
    for(const v of shape.index.array) indices.push(v+start);
  }
  function finish(parent, material, shadow) {
    if (!positions.length) return;
    const geometry = new THREE.BufferGeometry();
    for(const [key, values, size] of [['position',positions,3], ['normal',normals,3],
        ['color',colors,3], ['uv',uv,2]]) {
      geometry.setAttribute(key,new THREE.Float32BufferAttribute(values,size));
    }
    geometry.setIndex(indices);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = mesh.castShadow = !!shadow;
    parent.add(mesh);
    return mesh;
  }
  return {append, finish};
}

function typeSheet() {
  const sheet = document.createElement('canvas');
  sheet.width=1024; sheet.height=1024;
  const c = sheet.getContext('2d');
  c.textAlign='center';
  c.textBaseline='middle';
  function label(x,y,str,size,fill,font = '"Hiragino Kaku Gothic ProN", "Microsoft YaHei", sans-serif') {
    c.font='bold '+size+'px '+font;
    c.fillStyle=fill;
    c.fillText(str,x,y);
  }
  // Destination blind, headmark, fleet numbers and interior route diagram.
  c.fillStyle='#112235'; c.fillRect(0,0,1024,256);
  c.fillStyle='#cd3928'; c.fillRect(20,20,235,216);
  label(140,128,'普通',93,'#fff6d8');
  label(640,104,'青　海',168,'#fff7d7');
  label(640,217,'A O M I',56,'#ffdda2','Arial');
  c.save();
  c.translate(256,512);
  c.fillStyle='#fff6d5'; c.beginPath(); c.arc(0,0,252,0,2*PI); c.fill();
  c.beginPath(); c.arc(0,0,230,0,2*PI); c.clip();
  c.fillStyle='#07588b'; c.fillRect(-240,-240,480,480);
  c.fillStyle='#ffa35b'; c.beginPath(); c.arc(32,-66,88,0,2*PI); c.fill();
  for(const side of [-1,1]) {
    c.fillStyle='#ffffff'; c.beginPath(); c.moveTo(0,-12);
    c.quadraticCurveTo(side*108,-149,side*207,-118);
    c.quadraticCurveTo(side*79,-107,0,40); c.fill();
  }
  c.fillStyle='#2bd2d4'; c.beginPath(); c.moveTo(-264,36);
  c.bezierCurveTo(-168,-31,-140,126,240,0); c.lineTo(240,260);
  c.lineTo(-264,260); c.fill();
  label(0,115,'う み',96,'#fffde1');
  c.restore();
  for(let i=0;i<3;i++) label(768,336+i*167,String(812+i),139,'#fff7da','Arial');
  label(588,856,'海 岸 鉄 道',148,'#ffe6a7','serif');
  label(588,976,'C O A S T A L    R A I L W A Y',54,'#ffe6a7','serif');
  c.strokeStyle='#ffd982';c.lineWidth=9;
  c.beginPath();c.arc(125,903,103,0,PI*2);c.stroke();
  for(let h=0;h<3;h++) {
    const y=890+h*28;
    c.beginPath();c.moveTo(58,y);c.bezierCurveTo(96,y-36,133,y+36,189,y);c.stroke();
  }
  c.beginPath();c.arc(125,851,16,0,PI*2);c.fill();
  const texture = new THREE.CanvasTexture(sheet);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=8;
  return texture;
}

function seaGlass(clock,night,sky) {
  // The inside face is clear. The outside reflects a band of sky and moving
  // streaks of light. Its angle comes from the actual camera and pane normal.
  return new THREE.ShaderMaterial({
    // Outward faces only. The inside view remains unobstructed. Writing a
    // single depth sample here keeps the opposite window and seats from
    // flickering through the reflections, particularly at grazing angles.
    side:THREE.FrontSide,depthWrite:true,uniforms:{clock,night,clouds:sky.clouds,evening:sky.evening},
    vertexShader:`
      attribute vec3 paneData;
      varying vec3 refl;
      varying vec2 st;
      varying float glancing;
      varying vec3 panel;
      void main(){
        vec4 viewPos=modelViewMatrix*vec4(position,1.);
        vec3 n=normalize(mat3(modelMatrix)*normal);
        // Compute in camera space first: distant track tiles should not
        // lose the small pane-to-eye vector by subtracting world positions.
        vec3 eye=normalize(-viewPos.xyz)*mat3(viewMatrix);
        glancing=1.-clamp(dot(n,eye),0.,1.);
        refl=reflect(-eye,n);
        // Per-pane dimensions and style are constant over both triangles.
        panel=paneData;
        st=uv;
        gl_Position=projectionMatrix*viewPos;
      }`,
    fragmentShader:`
      varying vec3 refl;
      varying vec2 st;
      varying float glancing;
      varying vec3 panel;
      uniform float clock,night;
      uniform sampler2D clouds,evening;
      // Analytic coverage for chrome, seals and the two sliding sashes.
      // For a line smaller than one pixel the integral tends to its area.
      float stripe(float p,float halfWidth,float footprint){
        float halfPixel=footprint*.5;
        return clamp((min(p+halfPixel,halfWidth)-max(p-halfPixel,-halfWidth))/footprint,0.,1.);
      }
      float inset(vec2 p,vec2 ext,vec2 fp){
        return stripe(p.x,ext.x,fp.x)*stripe(p.y,ext.y,fp.y);
      }
      void main(){
        float h=0.55+refl.y*1.6+st.y*0.29;
        float a=dot(refl.xz,vec2(4.1,5.7))+clock*.075;
        float sweep=a*.83+st.y*.25;
        float s=fract(sweep);
        float aa=clamp(.52*fwidth(sweep),.008,.18);
        vec3 paint=mix(vec3(.012,.041,.098),vec3(.091,.336,.584),
          clamp(h*.59+.36*(1.-st.y),0.,1.));
        paint+=vec3(.085,.16,.205)*(1.-smoothstep(.015,.14,abs(h-.67+.032*sin(a*5.))));
        paint+=vec3(.055,.11,.13)*(smoothstep(.238-aa,.238+aa,s)-smoothstep(.415-aa,.415+aa,s)+
          smoothstep(.45-aa,.45+aa,s)-smoothstep(.495-aa,.495+aa,s));
        paint+=vec3(.045,.20,.25)*glancing*glancing;
        paint*=1.-.52*smoothstep(.79,.99,st.y);
        // Use the actual panorama and a smooth, angle-dependent footprint.
        // Filter the direction before the longitude wrap at +/- pi.
        vec3 ray=normalize(refl);
        vec2 skyUV=vec2(atan(ray.x,-ray.z)*.15915494+.62+.006*sin(clock*.019),
                        clamp(.062+abs(ray.y)*.56+st.y*.145,.032,.68));
        // Both reflected direction and the vertical window gradient
        // contribute to the texture footprint. Keep longitude continuous
        // when the reflected sky crosses the panorama seam.
        float latitude=fwidth(skyUV.y)*1365.;
        float longitude=length(fwidth(ray.xz))*1304./max(.17,length(ray.xz));
        float lod=clamp(log2(max(2.1,max(latitude,longitude))),1.,10.);
        vec3 reflectedSky=mix(textureLod(clouds,skyUV,lod).rgb,
                             textureLod(evening,skyUV,lod).rgb,night);
        vec3 radiance=sRGBTransferEOTF(vec4(reflectedSky,1.)).rgb;
        float glow=pow(max(0.,1.-abs(st.y-.79)*1.8),2.);
        paint=mix(paint,paint*.24+vec3(.69,.29,.063)*(.3+.7*glow),night);
        paint=paint*mix(.84,.965,glancing)+vec3(.006,.011,.017);
        paint=mix(paint,radiance*vec3(.60,.77,.84),.265+.29*glancing);
        float rim=min(st.x,1.-st.x);
        float pixelSpan=fwidth(st.x);
        float edgeShade=smoothstep(-.4*pixelSpan,.11+.4*pixelSpan,rim);
        paint*=mix(.76+.24*edgeShade,.966,smoothstep(.12,.56,pixelSpan));
        vec2 ext=panel.xy*.5;
        vec2 p=(st-.5)*panel.xy;
        vec2 fp=max(fwidth(p),vec2(.0002));
        // When several beadings project onto one pixel, approximate
        // their joint footprint instead of resolving every bright sliver.
        vec2 narrow=smoothstep(vec2(.025),vec2(.169),fp);
        fp*=1.+.72*narrow;
        float day=1.-night;
        vec3 gasket=vec3(.021,.041,.068);
        vec3 trim=mix(vec3(.32,.177,.117),vec3(.58,.666,.697),day);
        if(panel.z>.5){
          if(panel.z>1.5&&panel.z<2.5){
            float bar=stripe(p.y-.395,.028,fp.y);
            float center=stripe(p.x,.017,fp.x);
            paint=mix(paint,gasket,bar);
            paint=mix(paint,trim*.81,stripe(p.y-.411,.009,fp.y));
            paint=mix(paint,trim*.68,center);
          }
          // Integrate the entire gasket, including its outer bevel, on one
          // face rather than stacking four almost coincident metal sheets.
          bool door=panel.z>2.5;
          if(door)ext-=vec2(.018,.019);
          vec2 border=door?vec2(.047,.05):vec2(.037,.04);
          float seal=inset(p,ext-border,fp);
          float metal=inset(p,ext-border*.39,fp);
          paint=mix(gasket,paint,seal);
          paint+=max(0.,metal-inset(p,ext-border*.76,fp))*trim*.78;
          if(door){
            float bevel=inset(p,ext,fp);
            vec3 edge=mix(vec3(.42,.23,.14),vec3(.64,.62,.495),day);
            paint=mix(edge,paint,bevel);
          }
          // Pre-filter the high-frequency outer gasket toward the
          // adjacent enamel. Keep the central reflected clouds intact.
          vec2 margin=max(ext-abs(p),vec2(0.));
          vec2 borderMix=narrow*(1.-smoothstep(vec2(0.),.62*fp+border,margin));
          vec3 rimTint=mix(vec3(.32,.181,.10),vec3(.32,.418,.492),day);
          paint=mix(paint,rimTint,max(borderMix.x,borderMix.y)*.57);
        }
        gl_FragColor=vec4(paint,1.);
        #include <colorspace_fragment>
      }`
  });
}

export function createTrain(sky) {
  const clock={value:0}, night={value:0};
  const body = new THREE.MeshLambertMaterial({vertexColors:true});
  // Use the mip-filtered coverage of each glyph. A hard alpha cutoff makes
  // individual strokes pop as the train moves through a pixel.
  const signs = new THREE.MeshBasicMaterial({
    map:typeSheet(),transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-.12,polygonOffsetUnits:-2
  });
  // Downsample lettering as a coverage mask. Filtering its colour against
  // transparent black and then blending by alpha would lose the ink twice.
  signs.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 du=dFdx(vMapUv),dv=dFdy(vMapUv);
      bool lettering=vMapUv.y<.25;
      float width=lettering?1.32:1.;
      vec4 signTex=textureGrad(map,vMapUv,width*du,width*dv);
      if(lettering){
        signTex.rgb=vec3(.98,.71,.345);
        float span=1024.*max(length(du),length(dv));
        signTex.a*=1.-.48*smoothstep(25.,98.,span);
      }
      diffuseColor*=signTex;
    `);
  };
  const light = new THREE.MeshBasicMaterial({vertexColors:true});
  const reflection = seaGlass(clock,night,sky);
  const cube = new THREE.BoxGeometry(), square = new THREE.PlaneGeometry();
  const tubes = new Map(), loop = new THREE.TorusGeometry(.066,.011,5,14);
  const up=vec(0,1,0), rot=new THREE.Quaternion(), mat=new THREE.Matrix4();
  function carriage(id) {
    const car = new THREE.Group();
    car.name='Aomi '+(812+id);
    const paint=batch(), pane=batch(), decals=batch(), glow=batch();
    const paneStyles=[];
    function box(color,x,y,z,w,h,d,angle=0) {
      mat.makeRotationY(angle).scale(vec(w,h,d)).setPosition(x,y,z);
      paint.append(cube,mat,color);
    }
    function rod(color, start, end, radius, count=7, layer=paint) {
      if(!tubes.has(count)) tubes.set(count,new THREE.CylinderGeometry(1,1,1,count));
      const a=vec(...start), b=vec(...end), dir=b.clone().sub(a);
      const length=dir.length();
      rot.setFromUnitVectors(up,dir.normalize());
      mat.compose(a.lerp(b,.5),rot,vec(radius,length,radius));
      layer.append(tubes.get(count),mat,color);
    }
    function plane(layer,x,y,z,w,h,angle,rect,style=0) {
      if(layer===pane)for(let j=0;j<4;j++)paneStyles.push(w,h,style);
      mat.makeRotationY(angle).scale(vec(w,h,1)).setPosition(x,y,z);
      layer.append(square,mat,0xffffff,rect);
    }
    function number(x,y,z,w,angle) {
      plane(decals,x,y,z,w,w*.33,angle,[.5,(1024-419-id*167)/1024,.5,164/1024]);
    }
    // Loft the rolled steel shell. The intermediate storey leaves the sides
    // open for glazed and recessed door panels, and the view from the seats.
    function band(color,bottom,top,a,b=a,ends=false) {
      const path=[], triangles=[], precision=6;
      for(let corner=0;corner<4;corner++) {
        const x=corner===0||corner===3 ? 7.62:-7.62, z=corner<2?1.03:-1.03;
        for(let j=0;j<=precision;j++) {
          const t=(corner+j/precision)*PI/2;
          for(const [offset,y] of [[a,bottom],[b,top]])
            path.push(x+offset*Math.cos(t),y,z+offset*Math.sin(t));
          if(!ends||j<precision||corner%2) {
            const v=path.length/3-2, k=(v+2)%(8*(precision+1));
            triangles.push(v,v+1,k+1, v,k+1,k);
          }
        }
      }
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(path,3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(path.length/3*2),2));
      geo.setIndex(triangles); geo.computeVertexNormals();
      paint.append(geo,mat.identity(),color);
    }
    band(wine,.84,.93,.25,.325);
    // The outer shell is open at windows, but the radii of every
    // adjoining strip must agree to avoid bright slits on grazing views.
    band(scarlet,.93,.967,.325);
    band(red,.967,1.67,.325);
    band(red,1.67,1.71,.325,.327);
    band(red,1.71,1.807,.327);
    band(scarlet,1.807,1.83,.327,.325);
    band(enamel,1.83,3.34,.325,.325,true);
    band(enamel,3.34,3.52,.325);
    band(navy,3.52,3.575,.325,.33);
    band(0xb5967b,3.575,3.615,.33,.335);
    band(chrome,3.615,3.662,.335,.348);
    band(0x848e95,3.662,3.77,.348,.30);
    band(0xbfc7c7,3.77,3.86,.30,.17);
    band(0xd1d4cb,3.86,3.917,.17,.006);
    box(0xd1d4cb,0,3.894,0,15.29,.056,2.12);
    box(0xf6dcad,0,3.57,0,15.83,.14,2.61);
    box(0x6f5142,0,1,0,15.8,.17,2.62);
    box(rubber,0,.84,0,15.52,.19,2.53);
    const front = id===0 ? 1 : id===2 ? -1 : 0;
    for(const s of [-1,1]) {
      const angle = s>0?0:PI;
      function edge(tint,x,y,w,h,at,thickness) {
        box(tint,x,y,s*at,w,h,thickness);
      }
      // Three picture windows, a pair of double-leaf doors and two end bays.
      for(const x of [-2.36,0,2.36,-6.41,6.41]) {
        const w=Math.abs(x)>5?1.85:2.14;
        edge(0xecc490,x,1.84,w+.15,.12,1.30,.14);
        edge(cedar,x,3.271,w+.12,.162,1.298,.106);
        edge(enamel,x,1.84,w+.14,.085,1.35,.055);
        edge(enamel,x,3.295,w+.14,.13,1.35,.055);
        for(const k of [-1,1]) {
          edge(navy,x+k*(w*.5+.035),2.555,.022,1.30,1.362,.082);
        }
        edge(navy,x,1.892,w+.092,.026,1.362,.082);
        edge(navy,x,3.22,w+.092,.030,1.362,.082);
        edge(wood,x,1.885,w+.12,.048,1.25,.16);
        edge(cedar,x,1.922,w+.13,.026,1.25,.174);
        plane(pane,x,2.555,s*1.403,w+.048,1.30,angle,undefined,id===1?1:2);
      }
      for(const k of [-1,1]) {
        edge(enamel,k*1.18,2.58,.134,1.531,1.316,.101);
        edge(enamel,k*3.56,2.58,.18,1.53,1.316,.101);
        edge(enamel,k*5.37,2.58,.172,1.53,1.316,.101);
        edge(enamel,k*7.50,2.58,.244,1.53,1.316,.101);
        const dx=k*4.46;
        // One skin with two actual openings. Each glass pane shares its
        // perimeter with the painted sheet. In particular, there is no
        // dark metal rectangle behind the glass at a competing depth.
        const skin=1.418;
        const panel=(tint,left,right,base,top)=>{
          mat.makeRotationY(angle).scale(vec(right-left,top-base,1))
            .setPosition(dx+(left+right)*.5,(base+top)*.5,s*skin);
          paint.append(square,mat,tint);
        };
        const paneHalf=.625*.5,centre=.403;
        const jamb=centre+paneHalf,stile=centre-paneHalf;
        const sill=2.52-.632,head=2.52+.632;
        for(const side of [-1,1]){
          // Exposed return edges sit outside the opening. They close
          // the step between the shell and door when seen end-on.
          edge(rubber,dx+side*.824,2.188,.068,2.278,1.361,.114);
          panel(enamel,side<0?-.79:jamb,side<0?-jamb:.79,sill,head);
          plane(pane,dx+side*centre,2.52,s*skin,.625,1.264,angle,undefined,3);
        }
        panel(enamel,-stile,stile,sill,head);
        panel(enamel,-.79,.79,head,3.307);
        panel(enamel,-.79,.79,1.83,sill);
        panel(scarlet,-.79,.79,1.807,1.83);
        panel(red,-.79,.79,1.068,1.807);
        edge(rubber,dx,3.326,1.58,.038,1.36,.116);
        edge(steel,dx,1.035,1.70,.066,1.374,.12);
        edge(0x8f928c,dx,.934,1.62,.047,1.364,.118);
        // The chrome nose starts at the tread lip. No overlapping
        // side walls or matching depth at the two end caps.
        edge(chrome,dx,.947,1.608,.023,1.44,.034);
        edge(0x167092,dx,3.41,1.76,.031,1.37,.086);
        edge(enamel,dx,3.447,1.784,.045,1.39,.11);
        for(const p of [-1,1]) {
          const handle=dx+p*.746;
          edge(0x576468,handle,1.872,.048,.283,1.436,.036);
          edge(0x8f999a,handle,1.872,.029,.249,1.477,.026);
          for(const h of [1.757,1.987])edge(0x99aaa9,handle,h,.037,.024,1.455,.054);
        }
        edge(0x15506a,k*6.65,1.254,1.15,.30,1.362,.022);
        for(let n=0;n<5;n++) edge(red,k*6.65,1.15+.055*n,1.12,.027,1.381,.031);
        edge(0x853a2b,k*5.369,3.419,.135,.147,1.36,.04);
        edge(0xff9f48,k*5.369,3.421,.088,.102,1.39,.041);
      }
      number(2.36*s,1.39,s*1.365,.76,angle);
      plane(decals,0,1.356,s*1.367,2.25,.606,angle,[0,.001,.999,.248]);
      edge(navy,-2.37*s,3.425,1.03,.238,1.366,.045);
      plane(decals,-2.37*s,3.425,s*1.397,.96,.213,angle,[.002,.752,.996,.246]);
      // Cedar-framed interior, fabric seating, luggage racks and straps.
      edge(0xb77345,0,1.44,15.58,.82,1.259,.137);
      edge(0xe2bd85,0,3.423,15.48,.253,1.274,.099);
      for (const k of [-1,1]) {
        for(const x of [1.18,3.56,5.37,7.49]) {
          edge(wood,k*x,2.606,.109,1.524,1.235,.114);
          edge(cedar,k*x,2.551,.068,1.49,1.177,.031);
        }
        edge(0xb77b50,k*4.46,2.262,1.62,2.39,1.26,.041);
        for(const p of [-1,1]) edge(0x294458,k*4.46+p*.401,2.53,.53,1.17,1.227,.043);
      }
      for(const x of [0,6.45,-6.45]) {
        const w=x?2.16:6.94;
        if(id!==1){
        edge(0x29414d,x,1.244,w-.04,.338,.928,.57);
        edge(0x215966,x,1.457,w,.122,.911,.611);
        edge(0x439193,x,1.535,w-.017,.045,.908,.554);
        edge(0x2a6d77,x,1.686,w-.034,.282,1.148,.115);
        edge(0x5caaa2,x,1.843,w-.022,.042,1.143,.12);
        }
        edge(0x8d5636,x,3.162,w,.051,1.121,.196);
        edge(cedar,x,3.19,w-.018,.023,1.121,.208);
        rod(chrome,[x-w/2,3.163,s*.943],[x+w/2,3.163,s*.943],.022);
        for(const k of [-1,1]) {
          const a=x+k*w/2;
          if(id!==1) rod(steel,[a,1.307,s*.657],[a,3.47,s*.657],.022);
          rod(chrome,[a,3.162,s*.657],[a,3.162,s*1.29],.022);
        }
        if(id!==1 && !x) {
          for(let dx=-(x?1:4);dx<=(x?1:4);dx++) {
            const a=x+dx*.723;
            edge(0xfbe2b9,a,3.032,.042,.26,.943,.016);
            edge(0x906440,a,2.927,.051,.057,.943,.026);
            mat.makeRotationY(.34*dx).setPosition(a,2.856,s*.943);
            paint.append(loop,mat,0xffefd1);
          }
        }
      }
      
      if(id!==1) edge(0xfff1d7,0,3.47,14.8,.085,.461,.184);
    }

    for(const s of [-1,1]) {
      const faceAngle=s*PI/2;
      const face=(c,x,y,z,w,h,d)=>box(c,s*x,y,z,d,h,w);
      // A windscreen has one optical surface. Its bevels surround the
      // aperture, so their dark backs cannot break through the reflection.
      function surround(c,x,y,z,w,h,innerW,innerH,d){
        for(const k of [-1,1]){
          face(c,x,y,z+k*(w+innerW)*.25,(w-innerW)*.5,innerH,d);
          face(c,x,y+k*(h+innerH)*.25,z,w,(h-innerH)*.5,d);
        }
      }
      face(0x754035,7.74,2.22,0,2.421,2.53,.18);
      face(navy,7.606,2.45,0,1.42,1.965,.113);
      face(metal,7.97,.83,0,2.317,.185,.107);
      face(rubber,8.009,.59,0,.47,.349,.31);
      face(steel,8.174,.59,0,.379,.243,.034);
      if(front!==s) {
        face(navy,8.076,2.21,0,1.787,2.538,.341);
        for(let i=0;i<3;i++) face(metal,7.98+i*.104,2.21,0,1.878,2.61,.059);
        continue;
      }
      const lens=(color,x,y,z,r,depth,layer=paint)=>rod(color,[s*x,y,z],[s*(x+depth),y,z],r,18,layer);
      face(enamel,7.958,2.551,0,2.083,1.505,.033);
      for(const k of [-1,1]) {
        const z=k*.79;
        surround(navy,7.995,2.57,z,.804,1.293,.764,1.253,.070);
        surround(steel,8.000,2.57,z,.764,1.253,.718,1.208,.060);
        surround(rubber,8.006,2.57,z,.718,1.208,.695,1.19,.048);
        plane(pane,8.030*s,2.57,z,.695,1.19,faceAngle);
        face(chrome,8.044,2.099,z,.703,.037,.019);
        rod(rubber,[8.069*s,1.926,z+k*.244],[8.069*s,2.572,z-k*.075],.016);
        rod(navy,[8.070*s,2.296,z-k*.11],[8.070*s,2.893,z-k*.067],.019);
        face(wine,7.991,1.434,z,.658,.407,.101);
        face(red,8.041,1.434,z,.63,.368,.038);
        const lz=z+k*.083;
        lens(navy,8.054,1.43,lz,.171,.062);
        lens(chrome,8.110,1.43,lz,.146,.036);
        lens(wine,8.139,1.43,lz,.113,.018);
        lens(id===0?0xff8b43:0xff3010,8.154,1.43,lz,.088,.019,glow);
        lens(chrome,8.054,1.43,z-k*.166,.055,.046);
        face(metal,7.883,3.498,z,.406,.384,.242);
        lens(navy,7.994,3.493,z,.19,.072);
        lens(chrome,8.063,3.493,z,.166,.038);
        lens(id===0?0xffd684:0x4e6570,8.101,3.493,z,.141,.021,glow);
        if(id===0) lens(0xfffece,8.116,3.493,z,.116,.019,glow);
        face(chrome,8.023,.838,k*.864,.542,.037,.109);
        rod(rubber,[8.023*s,.874,k*.407],[8.074*s,.25,k*.587],.038);
        rod(steel,[8.041*s,.256,k*.578],[7.764*s,.28,k*.944],.037);
      }
      face(0x125977,7.983,2.118,0,.762,2.264,.046);
      face(red,8.012,1.421,0,.705,.854,.042);
      surround(enamel,8.015,2.573,0,.702,1.447,.573,1.225,.049);
      surround(navy,8.047,2.573,0,.573,1.225,.525,1.171,.036);
      plane(pane,s*8.065,2.573,0,.525,1.171,faceAngle);
      face(steel,8.048,1.846,0,.711,.039,.05);
      lens(wine,8.031,1.42,0,.36,.063);
      lens(chrome,8.094,1.42,0,.339,.024);
      plane(decals,s*8.125,1.42,0,.667,.667,faceAngle,[0,.25,.5,.5]);
      number(s*8.046,1.102,s*.784,.443,faceAngle);
      face(enamel,7.981,3.496,0,1.167,.44,.17);
      face(navy,8.071,3.496,0,1.094,.372,.047);
      plane(decals,8.102*s,3.496,0,1.047,.331,faceAngle,[0,.752,1,.246]);
      face(steel,8.121,3.698,0,1.202,.046,.233);
    }

    if(id===1) salon(car,box,rod,paint,glow,clock,night);

    // Sprung bogies, brake pads, battery boxes and roof-mounted vents.
    for(const s of [-1,1]) {
      const x=s*5.314;
      box(navy,x,.644,0,3.959,.311,2.157);
      for(const k of [-1,1]){
        const dx=x+k*1.051;
        rod(rubber,[dx,.37,-.914],[dx,.37,.914],.089,8);
        for(const p of [-1,1]){
          rod(rubber,[dx,.37,p*.532],[dx,.37,p*.702],.37,16);
          rod(metal,[dx,.37,p*.701],[dx,.37,p*.744],.285,12);
          box(metal,dx,.439,p*1.039,.55,.373,.205);
          rod(steel,[dx,.423,p*1.116],[dx,.423,p*1.172],.13,9);
          box(rubber,dx,.723,p*1.053,.506,.178,.345);
          for(let i=0;i<3;i++)
            box(steel,x+k*.467,.393+.085*i,p*1.118,.346,.04,.111);
        }
        box(metal,x,.612,k*1.065,3.65,.154,.165);
        box(rubber,x,.332,k*1.061,1.54,.111,.145);
      }
      box(0x414e60,s*1.955,.524,0,2.671,.469,2.053);
      for(const k of [-1,1]) {
        box(0x62707b,s*1.959,.544,k*1.03,2.124,.364,.063);
        for(let i=-4;i<=4;i++) box(metal,s*1.959+i*.226,.544,k*1.072,.036,.373,.051);
        if(s>0) rod(steel,[7.31,3.854,k*1.118],[-7.31,3.854,k*1.118],.022);
      }
    }
    box(navy,0,.567,0,1.145,.384,2.29);
    for(const x of [-6.18,-3.107,0,3.107,6.18]){
      box(0x697983,x,3.947,0,1.739,.094,1.548);
      box(0xa9b5b7,x,4.054,0,1.649,.219,1.395);
      box(0xd7dcce,x,4.171,0,1.716,.064,1.451);
      for(const s of [-1,1]) {
        for(let i=0;i<3;i++) box(metal,x,4+.061*i,s*.701,1.266,.028,.036);
      }
      box(steel,x,4.21,0,1.244,.023,1.056);
      for(let i=-3;i<=3;i++) box(0xd7dcce,x+i*.15,4.235,0,.036,.039,1.064);
    }
    paint.finish(car,coachLighting(body,clock,night,id===1),true);
    const glass=pane.finish(car,reflection);
    glass.geometry.setAttribute('paneData',new THREE.Float32BufferAttribute(paneStyles,3));
    decals.finish(car,signs);
    glow.finish(car,light);
    return car;
  }
  const cars=[0,1,2].map(carriage);
  return {cars,update(time,dusk=0){clock.value=time;night.value=dusk;}};
}

function salon(car,box,rod,paint,glow,clock,night) {
  const sphere=new THREE.SphereGeometry(1,10,7),matrix=new THREE.Matrix4();
  // A bevel large enough to catch light at seat height. Keep the long flats
  // planar and share the same indexed mould across rows of upholstery.
  const moulds=new Map();
  function eased(w,h,d,r){
    const key=[w,h,d,r].join('/');
    if(moulds.has(key))return moulds.get(key);
    const shape=new THREE.BoxGeometry(1,1,1,3,3,3);
    const {position,normal}=shape.attributes;
    for(let i=0;i<position.count;i++){
      const v=vec().fromBufferAttribute(position,i);
      const n=vec(...v.toArray().map(a=>Math.abs(a)>.4?Math.sign(a):0)).normalize();
      const q=vec(Math.sign(v.x)*(w/2-r),Math.sign(v.y)*(h/2-r),Math.sign(v.z)*(d/2-r)).addScaledVector(n,r);
      position.setXYZ(i,q.x,q.y,q.z);normal.setXYZ(i,n.x,n.y,n.z);
    }
    moulds.set(key,shape);return shape;
  }
  function cushion(c,x,y,z,w,h,d,r,angle=0){
    matrix.makeRotationY(angle).setPosition(x,y,z);
    paint.append(eased(w,h,d,r),matrix,c);
  }
  function oval(c,x,y,z,a,b,d,theta=0,layer=paint) {
    matrix.makeRotationY(theta).scale(vec(a,b,d)).setPosition(x,y,z);
    layer.append(sphere,matrix,c);
  }
  const brass=0xeeb458;
  // Inset maple flooring, globe lights and facing seats.
  for(let i=-8;i<=8;i++) box(i%2?0x975037:0xa45e3b,0,1.085,i*.15,15.33,.013,.147);
  box(0x794535,0,3.489,0,15.46,.039,.434);
  for(let i=-4;i<=4;i++) {
    let x=i*1.689;
    box(0xb5a486,x,3.474,0,.047,.052,2.41);
    rod(wood,[x,3.46,0],[x,3.378,0],.17,20);
    rod(brass,[x,3.39,0],[x,3.35,0],.194,20);
    rod(0x69472c,[x,3.355,0],[x,3.334,0],.168,28);
    oval(0xffda8b,x,3.357,0,.144,.121,.144,0,glow);
    rod(brass,[x,3.247,0],[x,3.229,0],.048,12);
  }
  for(const s of [-1,1]){
    // The end of the aisle is framed by a varnished sliding vestibule door.
    box(0x674331,7.536*s,2.246,0,.062,2.306,1.431);
    box(0xa46a41,7.486*s,2.147,0,.053,2.094,.946);
    box(0x613a2c,7.448*s,2.504,0,.039,1.119,.757);
    box(0x244e60,7.427*s,2.504,0,.025,1.043,.684);
    box(brass,7.406*s,2.226,0,.023,.024,.743);
    box(0x774528,7.452*s,1.53,0,.033,.594,.711);
    box(0x955934,7.431*s,1.53,0,.021,.53,.657);
    rod(brass,[s*7.396,1.93,.419],[s*7.396,2.286,.419],.019,10);
    for(const y of [1.95,2.265])rod(brass,[s*7.396,y,.419],[s*7.47,y,.419],.021);
    box(brass,0,1.096,s*.281,15.42,.009,.017);
    for(let j=0;j<4;j++) box(cedar,0,3.183,s*(.714+.09*j),15.12,.036,.039);
    for(const a of [-6.94,-5.8,-3.1,-2.02,-.991,.991,2.02,3.1,5.8,6.94]){
      let dir=a<0?1:-1;
      for(const z of [.56,1.00]){
        const t=s*z;
        box(navy,a+.18*dir,1.25,t,.41,.324,.331);
        box(wood,a+.214*dir,1.408,t,.513,.074,.438);
        cushion(0x177894,a+.214*dir,1.493,t,.48,.114,.401,.041);
        cushion(0x115977,a,1.87,t,.116,.817,.42,.037);
        cushion(0x147997,a+.046*dir,1.86,t,.106,.684,.391,.044);
        cushion(0xe5d6b0,a,2.254,t,.177,.157,.412,.038);
        cushion(0xf6e6c0,a+.083*dir,2.235,t,.048,.152,.364,.021);
        const back=a-.063*dir;
        for(const k of [-1,1]){
          box(0x32758b,back,1.862,t+.159*k,.013,.561,.009);
          rod(brass,[back,2.107,t+.128*k],[back-.011*dir,2.107,t+.128*k],.012);
        }
        rod(0x9a723e,[back-.007*dir,2.108,t-.128],[back-.007*dir,2.108,t+.128],.006);
        box(0x194e66,back,1.732,t,.024,.196,.301);
        box(0x418198,back-.015*dir,1.825,t,.011,.017,.308);
      }
      box(brass,a+.189*dir,1.571,s*.341,.05,.286,.035);
      cushion(wood,a+.16*dir,1.713,s*.341,.39,.091,.076,.026);
      cushion(cedar,a+.16*dir,1.757,s*.341,.354,.022,.064,.01);
    }
    for(const x of [0,2.36,-2.36,-6.41,6.41]){
      let w=Math.abs(x)>5?1.83:2.106;
      box(navy,x,2.997,1.288*s,w,.032,.049);
      box(brass,x,3.014,1.259*s,w-.024,.01,.034);
      box(brass,x,2.986,1.248*s,.109,.042,.032);
      box(brass,x,1.964,s*1.26,w,.01,.022);
    }
  }

  // A continuous ripple travelling through the gathered linen.
  // At grazing angles a fold covers only some MSAA samples. Interpolate
  // on covered cloth, never extrapolate its shading from outside the fold.
  const cloth=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,uniforms:{clock,night},
    vertexShader:`
      uniform float clock;
      centroid varying vec2 st;
      centroid varying float ripple;
      void main(){
        st=uv;
        vec3 p=position;
        float low=1.-uv.y;
        float phase=clock*1.59+position.x*1.73-uv.y*3.8;
        float f=uv.x*25.+sin(phase)*low;
        ripple=sin(f)*.151+cos(f*2.)*.044+.026*sin(uv.y*13.+f);
        p.z+=.027*cos(f)-sign(position.z)*low*(.08+.069*sin(phase))+.006*cos(f*2.2+uv.y*5.);
        p.x+=low*(.069*cos(phase)+.032*sin(2.8*phase));
        p.y+=low*(.017*cos(f)+.026*sin(phase));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      centroid varying vec2 st;
      centroid varying float ripple;
      uniform float night;
      void main(){
        float aa=max(.003,.5*fwidth(st.y));
        float hem=1.-smoothstep(.014-aa,.014+aa,abs(st.y-.054));
        float line=1.-smoothstep(.001,.002+aa,min(abs(st.y-.021),abs(st.y-.077)));
        float selvedge=1.-smoothstep(.02,.029+fwidth(st.x),min(st.x,1.-st.x));
        float weaveSpan=max(fwidth(st.x)*533.,fwidth(st.y)*1385.);
        float weave=sin(st.x*533.)*sin(st.y*1385.)*(1.-smoothstep(1.4,3.1,weaveSpan));
        vec3 c=vec3(.97,.934,.84)*(.735+ripple-.072*hem-.32*smoothstep(.72,1.,st.y)-.1*selvedge-.09*line+.042*weave);
        gl_FragColor=vec4(c*mix(vec3(1.),vec3(.54,.36,.25),night),1.);
        #include <colorspace_fragment>
      }`
  });
  const fabrics=batch(),fabric=new THREE.PlaneGeometry(1,1,34,14);
  for(const s of [-1,1]) for(const x of [0,-2.36,2.36,-6.41,6.41])for(const k of [-1,1]){
    const len=(x===0&&k<0)?1.135:.816;
    const offset=Math.abs(x)>5?.804:.94;
    matrix.makeScale(.274,len,1).setPosition(x+k*offset,3.14-len*.5,s*1.162);
    fabrics.append(fabric,matrix,0xffffff);
  }
  fabrics.finish(car,cloth);

  // A sunlit writing desk and hand-painted shadows, in tabletop coordinates.
  const desk=new THREE.Mesh(eased(1.292,.066,.645,.009),
    new THREE.ShaderMaterial({uniforms:{clock,night},
      vertexShader:`
        varying vec3 p;
        varying vec3 n;
        void main(){p=position; n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`
        varying vec3 p;
        varying vec3 n;
        uniform float clock,night;
        float fiberNoise(vec2 uv){
          vec2 f=fract(uv);f=f*f*(3.-2.*f);
          vec2 a=floor(uv);
          vec4 t=vec4(dot(a,vec2(1.,157.)))+vec4(0.,1.,157.,158.);
          vec4 v=fract(sin(t)*135.361);
          return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y)-.5;
        }
        void main(){
          float u=p.z+sin(p.x*4.+.83)*.006+sin(13.*p.x+p.z*31.)*.0018+.007*fiberNoise(p.xz*vec2(4.,17.));
          float footprint=fwidth(u);
          float fiber=.21*fiberNoise(vec2(p.x*5.,u*251.))*(1.-smoothstep(.002,.009,footprint))
                    +.16*fiberNoise(vec2(p.x*21.,u*984.))*(1.-smoothstep(.0004,.002,footprint))
                    +.19*fiberNoise(vec2(p.x*2.,u*44.));
          vec3 c=vec3(.694,.33,.109)*(1.+fiber);
          float sway=sin(clock*.65)*.017;
          float lightEdge=-p.x+.46*p.z+sway;
          float windowShadow=smoothstep(.315,.342,lightEdge);
          c*=mix(vec3(1.),vec3(.244,.263,.34),windowShadow);
          float shade=abs(p.x-.29*p.z+.01*sin(clock*1.3))-.528;
          c*=mix(vec3(1.2,1.35,1.58),vec3(.39,.37,.46),smoothstep(-.01,.012,shade));
          float dx=p.x+.11-(.7+sway)*(p.z+.12);
          float sh=length(vec2(.88*dx,(p.z+.002)*.309));
          c*=1.-.61*(1.-smoothstep(.041,.079,sh));
          float stalk=abs(dx-.009*sin(12.*p.z));
          c*=1.-.44*(1.-smoothstep(.006,.023,stalk))*smoothstep(.115,.19,p.z);
          float petals=length(vec2(dx*.84,p.z-.298))+.011*sin(dx*155.+p.z*68.)+.013*cos(dx*58.-p.z*119.);
          c*=1.-.37*(1.-smoothstep(.051,.086,petals));
          c+=vec3(.018,.14,.14)*exp(-abs(sh-.066)*197.)*smoothstep(-.06,.07,p.z);
          vec2 q=p.xz-vec2(.291,-.076);
          q=mat2(.988,.157,-.157,.988)*q;
          c*=.99-.66*(1.-smoothstep(-.009,.026,max(abs(q.y)-.113,abs(q.x)-.156)));
          float base=length(p.xz-vec2(-.11,-.124));
          c*=.58+.42*smoothstep(.045,.094,base);
          c+=vec3(.025,.165,.142)*exp(-abs(base-.069)*223.);
          if(n.y<.4)c*=.35;
          gl_FragColor=vec4(c*mix(vec3(1.),vec3(.41,.31,.25),night),1.);
          #include <colorspace_fragment>
        }`}));
  desk.position.set(0,1.817,-.846);car.add(desk);
  box(wood,0,1.747,-.85,1.224,.095,.589);
  box(brass,0,1.775,-.54,1.29,.017,.037);
  // Clothbound travel books, gilt spine and inset printed cover.
  const labels=batch(),flat=new THREE.PlaneGeometry();
  const sheet=document.createElement('canvas');sheet.width=1024;sheet.height=640;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#b5522a';ctx.fillRect(0,0,1024,640);
  ctx.strokeStyle='#e6b06a';ctx.lineWidth=4;
  for(let p of [24,36])ctx.strokeRect(p,p,1024-2*p,640-2*p);
  ctx.fillStyle='#f8d696';ctx.fillRect(251,107,522,423);
  ctx.fillStyle='#395a64';ctx.fillRect(270,128,484,381);
  ctx.fillStyle='#efc373';ctx.beginPath();ctx.arc(512,239,50,0,2*PI);ctx.fill();
  for(let i=0;i<4;i++){
    const y=287+14*i;
    ctx.beginPath();ctx.moveTo(372,y);ctx.bezierCurveTo(455,y-40,560,y+41,652,y);ctx.stroke();
  }
  ctx.fillStyle='#ffe7b4';ctx.textAlign='center';ctx.font='bold 60px serif';ctx.fillText('夏 の 航 路',512,419);
  ctx.font='24px serif';ctx.fillText('S U M M E R   V O Y A G E',512,478);
  const atlas=new THREE.CanvasTexture(sheet);atlas.colorSpace=THREE.SRGBColorSpace;atlas.anisotropy=8;
  for(let i=0;i<2;i++){
    const x=.284-i*.024,y=1.874+i*.048,z=-.93-i*.015,w=.313-i*.05,d=.213-i*.026,a=.158-i*.329,c=i?0xb5522a:0x1b4661;
    const X=(u,v)=>x+u*Math.cos(a)+v*Math.sin(a),Z=(u,v)=>z-u*Math.sin(a)+v*Math.cos(a);
    for(let j=0;j<12;j++) {
      const b=.00325,offset=.0013*Math.sin(j*15.77);
      box([0xd7bc90,0xe9d3ac,0xf0deb9,0xd8c49f][j%4],x,y+(j-5.5)*b,z,w-.009+offset,b,d-.011+offset,a);
    }
    for(const k of [-1,1])cushion(c,x,y+k*.021,z,w,.006,d,.0026,a);
    cushion(c,X(0,d*.49),y,Z(0,d*.49),w-.001,.046,.017,.007,a);
    for(let j of [-.39,-.361,.361,.39]){
      const v=d*.49+.0083;
      box(0xd3a456,X(j*w,v),y,Z(j*w,v),.0024,.035,.0016,a);
    }
    const u=i?-.046:.037;
    box(i?0xc49346:0xb74331,X(u,-d*.54),y-.009,Z(u,-d*.54),.014,.0014,.042,a);
    if(!i) continue;
    matrix.makeRotationY(a).multiply(new THREE.Matrix4().makeRotationX(-PI/2)).scale(vec(w-.012,d-.011,1)).setPosition(x,y+.0247,z);
    labels.append(flat,matrix,0xffffff);
  }
  labels.finish(car,new THREE.MeshLambertMaterial({map:atlas,polygonOffset:true,polygonOffsetUnits:-1}));

  // A blown glass bottle with a heavy foot, raised lip, liquid surface and
  // directional window reflections. Its bands are hollow, so stems stay visible.
  const profile=[[.007,.002],[.051,.002],[.059,.003],[.064,.008],[.066,.017],[.067,.068],[.066,.089],[.063,.106],[.056,.12],[.041,.139],[.032,.152],[.027,.169],[.026,.201],[.027,.212],[.031,.216],[.032,.222],[.031,.226],[.028,.229],[.024,.229],[.022,.227],[.022,.217],[.021,.207],[.022,.169]];
  const bottle=new THREE.LatheGeometry(profile.map(v=>new THREE.Vector2(...v)),56);
  const glass=new THREE.ShaderMaterial({
    uniforms:{night},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 N,E;varying float y;
      void main(){
        y=position.y;
        N=normalize(normalMatrix*normal);
        vec4 eye=modelViewMatrix*vec4(position,1.);
        E=-eye.xyz;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec3 N,E;varying float y;
      uniform float night;
      void main(){
        vec3 n=normalize(N),v=normalize(E);
        float edge=pow(1.-clamp(dot(n,v),0.,1.),2.);
        float l=reflect(-v,n).x;
        float streak=exp(-abs(l+.67)*21.)+.58*exp(-abs(l-.81)*58.);
        float wet=1.-smoothstep(.089,.091,y);
        float rim=exp(-abs(y-.09)*684.)+.75*exp(-abs(y-.219)*308.)+.9*exp(-abs(y-.012)*250.);
        vec3 c=mix(vec3(.018,.32,.466),vec3(.002,.168,.302),wet);
        c+=vec3(.015,.212,.255)*(smoothstep(.011,.034,y)-smoothstep(.036,.081,y));
        c+=vec3(.81,.96,1.)*(streak*.87+rim*.55+edge*.27);
        gl_FragColor=vec4(c*mix(vec3(1.),vec3(.67,.45,.35),night),min(1.,.45+.22*wet+.29*edge+.56*streak+.29*rim));
        #include <colorspace_fragment>
      }`
  });
  const vase=new THREE.Mesh(bottle,glass);
  vase.position.set(-.11,1.85,-.97);car.add(vase);
  const water=new THREE.Mesh(new THREE.CircleGeometry(.061,48),new THREE.MeshBasicMaterial({color:0x62d9df,transparent:true,opacity:.51,depthWrite:false,side:THREE.DoubleSide}));
  water.rotation.x=-PI/2;water.position.set(-.11,1.94,-.97);water.renderOrder=1;
  vase.renderOrder=2;car.add(water);
  for(const [y,r] of [[1.87,.066],[1.956,.063],[2.068,.031]]){
    matrix.makeRotationX(PI/2).setPosition(-.11,y,-.97);
    paint.append(new THREE.TorusGeometry(r+.00025,.00115,6,52),matrix,brass);
  }

  // Curved stems and leaves, staggered petals around a pollen disc.
  const petal=new THREE.SphereGeometry(1,8,4),pollen=new THREE.SphereGeometry(1,5,3);
  const petals=petal.attributes.position;
  for(let i=0;i<petals.count;i++){
    const x=petals.getX(i),y=petals.getY(i),z=petals.getZ(i);
    petals.setXYZ(i,x,y*(.97+.35*x),z*.66+.86*y*y+.63*x*x);
  }
  petal.computeVertexNormals();
  for(let i=0;i<12;i++){
    const theta=i*2.4,r=.024+i*.009;
    const x=-.11+Math.cos(theta)*r,z=-.97+Math.sin(theta)*r;
    const y=2.279-.092*(i/12)+.035*Math.sin(4.2*i);
    const bend=vec(-.11+.014*Math.cos(theta),2.073,-.97+.014*Math.sin(theta));
    const stem=0x658039;
    rod(stem,[-.11-.034*Math.sin(theta),1.868,-.97+.031*Math.cos(theta)],bend.toArray(),.00134);
    const curve=new THREE.QuadraticBezierCurve3(bend,vec((x+bend.x)*.5+.014*Math.sin(theta),y-.069,(z+bend.z)*.5),vec(x,y,z));
    for(let j=0;j<5;j++)rod(j<3?stem:0x849d39,curve.getPoint(j/5).toArray(),curve.getPoint((j+1)/5).toArray(),.00168);
    for(let j=0;j<(i%3===0?2:1);j++){
      const p=curve.getPoint(.176+j*.29);
      const m=theta+2.65*j;
      const dir=vec(Math.cos(m),.66,Math.sin(m)).normalize();
      matrix.makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(vec(1,0,0),dir)).scale(vec(.021,.0034,.005)).setPosition(p.addScaledVector(dir,.018));
      paint.append(petal,matrix,j?0x86aa43:0x547d35);
    }
    const frame=new THREE.Matrix4().makeRotationY(-.46+.63*Math.cos(theta)).multiply(new THREE.Matrix4().makeRotationX(-.54+.44*Math.sin(theta)));
    const scale=.78+.21*Math.cos(theta*1.9);
    for(let j=0;j<15;j++){
      const a=j*PI*2/15+.046*Math.sin(i+j),dx=Math.cos(a),dy=Math.sin(a);
      const dir=vec(dx,dy,.16*Math.sin(a*4.)).transformDirection(frame);
      const f=scale*(1+.1*Math.cos(a*6.));
      matrix.copy(frame).multiply(new THREE.Matrix4().makeRotationZ(a)).multiply(new THREE.Matrix4().makeRotationY(.18*Math.sin(a*4.))).scale(vec(.013*f,.0039*f,.0014*f)).setPosition(x+dir.x*.015*f,y+dir.y*.015*f,z+dir.z*.015*f);
      paint.append(petal,matrix,[0xfff7e0,0xfffdfa,0xfff3d5][j%3]);
    }
    oval(0xe9a322,x,y,z,.007*scale,.007*scale,.006*scale);
    for(let j=0;j<9;j++){
      const a=j*2*PI/9;
      const p=vec(Math.cos(a)*.004,Math.sin(a)*.004,.005).applyMatrix4(frame).multiplyScalar(scale);
      matrix.makeScale(.0017,.0017,.0017).setPosition(x+p.x,y+p.y,z+p.z);
      paint.append(pollen,matrix,0xffcf43);
    }
  }
}

// Window-blind shadows and warm pool of light underneath each brass fitting.
// Model-space lighting keeps the moving train independent of the shadow atlas.
function coachLighting(base,clock,night,hasSalon){
  const surface=base.clone();
  if(hasSalon)surface.defines={SALON:1};
  surface.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{sunTime:clock,duskFactor:night});
    shader.vertexShader='varying vec3 cabinPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncabinPos=position;');
    shader.fragmentShader='varying vec3 cabinPos; uniform float sunTime,duskFactor;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 p=cabinPos;
      float joint=abs(p.x)-4.46;
      vec3 footprint=fwidth(p);
      float halfPixel=max(.00001,.51*footprint.x);
      float paneFilter=smoothstep(.036,.241,length(footprint.xz));
      if(abs(p.z)>1.324||abs(p.x)>7.91){
        float rake=1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.);
        float skyBounce=smoothstep(1.,1.91,p.y);
        float gloss=(.04+.42*rake*rake)*(.27+.73*skyBounce);
        vec3 wash=mix(vec3(.23,.48,.72),vec3(.67,.23,.087),duskFactor);
        float rimShade=1.-.37*smoothstep(3.25,3.53,p.y)*(1.-smoothstep(3.53,3.59,p.y));
        float skirt=.71+.29*smoothstep(.9,1.35,p.y);
        outgoingLight*=rimShade*skirt;
        float lobe=exp(-60.*pow(abs(p.y-1.64),2.));
        outgoingLight+=wash*(gloss+.075*lobe)*smoothstep(.79,.98,p.y);
        outgoingLight+=diffuseColor.rgb*vec3(.08,.12,.12)*lobe;
        if(abs(abs(p.z)-1.418)<.0008&&p.y>1.068&&p.y<3.307){
          float gasket=clamp((min(joint+halfPixel,.016)-max(joint-halfPixel,-.016))/(2.*halfPixel),0.,1.);
          outgoingLight=mix(outgoingLight,vec3(.034,.058,.078),gasket);
        }
        // Acrylic paint, sliding seals and window posts alternate rapidly
        // on a receding coach. Blend only their subpixel contrast, leaving
        // the nearby bevels, handles and the large body panels unchanged.
        if(abs(p.z)>1.324 && abs(p.x)<7.5 && p.y>1.85 && p.y<3.33){
          vec3 averageTrim=mix(vec3(.363,.408,.418),vec3(.33,.198,.119),duskFactor);
          outgoingLight=mix(outgoingLight,averageTrim,.66*paneFilter);
        }
      }
      #ifdef SALON
      if(p.y>1.08&&p.y<3.54&&abs(p.z)<1.29&&abs(p.x)<7.81){
        vec3 lightDist=vec3(mod(p.x+.8445,1.689)-.8445,p.y-3.379,p.z);
        float warmth=1./(.10+dot(lightDist,lightDist)*11.);
        float sunX=p.x+.48*p.z+.05*sin(.61*sunTime);
        float gap=abs(mod(sunX+1.18,2.36)-1.18);
        float beam=(1.-smoothstep(.86,.93,gap))*(1.-smoothstep(2.62,3.0,p.y+.88*p.z));
        float floorFade=1.-.59*smoothstep(.21,.54,abs(p.z))*(1.-smoothstep(1.1,1.38,p.y));
        outgoingLight*=floorFade;
        if(p.y>1.41&&p.y<2.34&&abs(p.z)>.335&&abs(p.z)<1.221&&abs(p.x)>.87&&diffuseColor.b>diffuseColor.r*1.3){
          vec2 fabric=vec2(p.x+p.z,p.y)*48.;
          vec2 st=fract(fabric)-.5;
          // Use the derivatives from before the seat/material branch.
          float lod=48.*max(footprint.x+footprint.z,footprint.y);
          float motif=1.-smoothstep(.045,.114+lod*.45,abs(length(st)-.315));
          outgoingLight*=1.+(motif-.32)*.137*(1.-smoothstep(.19,.72,lod));
        }
        outgoingLight+=diffuseColor.rgb*vec3(1.,.77,.36)*beam*.38*(1.-duskFactor)*floorFade;
        outgoingLight+=(vec3(.17,.052,.01)+diffuseColor.rgb*vec3(1.,.57,.24))*warmth*(.66+.5*duskFactor);
        outgoingLight+=duskFactor*diffuseColor.rgb*vec3(.33,.16,.075);
      }
      #endif
      #include <opaque_fragment>`);
  };
  return surface;
}
