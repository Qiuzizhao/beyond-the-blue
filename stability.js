import {ShaderChunk} from 'three'

// The built-in PCF rotates the kernel from the screen pixel. A fixed,
// symmetric footprint follows the surface instead while the camera pans.
// Remain on the bundled Three shadow pipeline for bias and light transforms.
export function stabilizeSurfaces(){
  const key='shadowmap_pars_fragment'
  const start=ShaderChunk[key].indexOf('// Use IGN to rotate sampling pattern')
  const end=ShaderChunk[key].indexOf('return mix( 1.0, shadow, shadowIntensity );',start)
  if(start!==-1&&end!==-1){
    ShaderChunk[key]=ShaderChunk[key].slice(0,start)+`
      vec2 x=vec2(.87*radius.x,0.);
      vec2 y=vec2(0.,.87*radius.y);
      vec3 uv=shadowCoord.xyz;
      shadow=(4.*texture(shadowMap,uv)
        +2.*(texture(shadowMap,uv+vec3(x,0.))+texture(shadowMap,uv-vec3(x,0.))
            +texture(shadowMap,uv+vec3(y,0.))+texture(shadowMap,uv-vec3(y,0.)))
        +texture(shadowMap,uv+vec3(x+y,0.))+texture(shadowMap,uv-vec3(x+y,0.))
        +texture(shadowMap,uv+vec3(x-y,0.))+texture(shadowMap,uv-vec3(x-y,0.)))/16.;
      // Avoid a hard rectangular cut at the moving edge of the shadow map.
      // A low sun can project distant rails onto valid XY texels beyond
      // the depth range. Fade all six faces, including reversed Z's far end.
      vec3 border=min(uv,1.-uv);
      float coverage=smoothstep(.004,.097,min(border.x,border.y))*smoothstep(.003,.082,border.z);
      shadow=mix(1.,shadow,coverage);
    }
    `+ShaderChunk[key].slice(end)
  }
  // On leaves thinner than a pixel the pixel centre can lie outside
  // the primitive. Interpolate colour at a covered sample in that case.
  for(const name of ['color_pars_vertex','color_pars_fragment']){
    ShaderChunk[name]=ShaderChunk[name].replace('varying vec4 vColor;', 'centroid varying vec4 vColor;')
  }
}
