import * as T from 'three'
import { dusk, tileCourses } from './facades.js'

// These two surfaces already have seasonal lighting. Retain the snow layer.
export function surfaceDetail(material, roof = false) {
  const base = material.onBeforeCompile,
    key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + (roof ? '-courses' : '-masonry')
  material.onBeforeCompile = (sh, renderer) => {
    base.call(material, sh, renderer)
    sh.uniforms.detailNight = dusk
    const fields = 'varying vec3 partPos; flat varying vec3 partSize; varying vec3 partAxis;\n'
    sh.vertexShader =
      fields +
      sh.vertexShader.replace(
        '#include <project_vertex>',
        `
   partPos=position;
   partAxis=abs(normal);
   #ifdef USE_INSTANCING
     partSize=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   #else
     partSize=vec3(0.);
   #endif
   #include <project_vertex>`,
      )
    sh.fragmentShader =
      fields +
      'uniform float detailNight;\n' +
      (roof ? tileCourses : '') +
      sh.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
   float nearDetail=1.-smoothstep(68.,180.,length(vViewPosition));
   if(nearDetail>.001 && partSize.x>.01){
    vec3 localMetres=partPos*partSize;
    float hor=partAxis.x>partAxis.z?localMetres.z:localMetres.x;
    float pixelWidth=max(.001,length(vViewPosition)*.00074);
    vec3 tint=diffuseColor.rgb;
    ${
      roof
        ? `
     if(upFacing>.25&&partSize.y>1.3&&partSize.z>1.2&&airState.x<.18){
       float vertical=partPos.y*length(partSize.xy*vec2(.5,1.));
       float pattern=tilesAt(vec2(hor,vertical),pixelWidth,step(tint.g*1.65,tint.r));
       outgoingLight*=mix(1.,pattern,nearDetail);
     }
    `
        : `
     bool vertical=partAxis.y<.03;
     float thickness=min(partSize.x,partSize.z);
     if(vertical&&partSize.y>2.&&max(partSize.x,partSize.z)>2.&&thickness>.4&&tint.r>tint.g*1.52&&tint.g>tint.b*1.17){
       float alt=localMetres.y+.5*partSize.y;
       float occlusion=1.-.33*exp(-max(0.,alt)*.95)-.28*exp(-max(0.,partSize.y-alt)*1.8);
       vec2 grid=vec2(hor/.43,alt/.183);
       grid.x+=.5*mod(floor(grid.y),2.);
       vec2 edge=abs(fract(grid)-.5);
       float joint=smoothstep(.32,.5,max(edge.x,edge.y));
       float brick=1.+.14*(hash(floor(grid))-.5)+.19*joint;
       outgoingLight*=mix(1.,occlusion*mix(1.,brick,1.-smoothstep(.023,.12,pixelWidth)),nearDetail);
     }
     if(vertical&&tint.b>tint.r*1.48&&tint.g>tint.r*1.28&&partSize.y>.42&&partSize.y<6.2&&thickness<1.02){
       float glint=smoothstep(.69,.88,sin((hor-localMetres.y*.64)*.86))*.16;
       outgoingLight+=nearDetail*(1.-detailNight)*vec3(.028,.075,.105)*(.21+.76*smoothstep(-.43,.32,partPos.y)+glint);
     }
     if(max(partAxis.x,max(partAxis.y,partAxis.z))>.99&&partSize.y>.15&&airState.x<.4){
       vec3 edges=(.5-abs(partPos))*partSize+step(.995,partAxis)*1e3;
       float edge=min(edges.x,min(edges.y,edges.z));
       float width=smoothstep(.06,.32,min(thickness,partSize.y));
       if(edge>=-.005)outgoingLight*=1.+nearDetail*width*(.32*(1.-smoothstep(.0,.043+pixelWidth,edge))-.09*exp(-max(edge,0.)*4.));
     }
    `
    }
   }
   #include <opaque_fragment>`,
      )
  }
}

// The vehicle meshes already carry a per-vertex lamp and glass code.
export const fleetPaint = new T.MeshLambertMaterial({ vertexColors: true })
fleetPaint.onBeforeCompile = (sh) => {
  sh.uniforms.dusk = dusk
  sh.vertexShader =
    'varying vec3 objectNormalDir;varying vec3 vVehicle;attribute float glow; varying float intensity;\n' +
    sh.vertexShader.replace(
      '#include <begin_vertex>',
      `
  #include <begin_vertex>
  objectNormalDir=normal; vVehicle=position;intensity=glow;`,
    )
  sh.fragmentShader =
    'varying vec3 objectNormalDir; varying vec3 vVehicle;uniform float dusk;varying float intensity;\n' +
    sh.fragmentShader
      .replace(
        '#include <emissivemap_fragment>',
        `
  #include <emissivemap_fragment>
  totalEmissiveRadiance+=vec3(1.,.55,.18)*intensity*dusk;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
  vec3 eyeRay=normalize(vViewPosition);
  float nearPaint=1.-smoothstep(70.,212.,length(vViewPosition));
  float rim=1.-max(0.,dot(eyeRay,normal));
  vec3 refl=inverseTransformDirection(reflect(-eyeRay,normal),viewMatrix);
  float stripe=smoothstep(.15,.43,refl.y)-smoothstep(.48,.83,refl.y);
  float gloss=pow(max(0.,dot(refl,normalize(vec3(-.57,.82,.22)))),24.);
  float metal=nearPaint*(1.-dusk*.88);
  if(intensity>.88&&intensity<.95){
    float grad=smoothstep(-.32,.37,refl.y+.15*sin(vVehicle.y*3.7+.2));
    float inner=sin(vVehicle.x*2.7+vVehicle.z*1.1+.25*vVehicle.y);
    vec3 pane=mix(vec3(.014,.047,.075),vec3(.29,.50,.66),grad);
    pane+=vec3(.09,.138,.17)*smoothstep(.42,.98,inner)*(.22+.78*grad);
    outgoingLight=mix(outgoingLight,pane,metal*mix(.56,.29,smoothstep(.86,1.,abs(objectNormalDir.x))));
    outgoingLight+=metal*vec3(.21,.33,.41)*(rim*rim+.15*stripe+gloss*.43);
  }else if(intensity<.01){
    float skirt=.75+.25*smoothstep(.18,1.33,vVehicle.y);
    float ribs=exp(-abs(vVehicle.y-1.08)*16.);
    outgoingLight*=mix(1.,skirt+.045*ribs,nearPaint);
    outgoingLight+=metal*(vec3(.076,.098,.125)*rim*rim+vec3(.09,.095,.105)*(gloss+.47*stripe));
  }
  #include <opaque_fragment>`,
      )
}
