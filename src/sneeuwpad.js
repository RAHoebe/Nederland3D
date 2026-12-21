import * as T from 'three'
import { climateUniforms } from './weer.js'

// Coordinates follow the centre line of the path in metres. After terrain
// subdivision the prints stay on the path, including bends and steep ground.
const prints = `
float sole(vec2 p){
 float stepNo=floor(p.x/.603);
 float foot=mod(stepNo,2.)*2.-1.;
 float along=mod(p.x,.603)-.3015;
 float crossStep=p.y-.114*foot-.037*sin(stepNo*2.75)-along*foot*.14;
 vec2 toe=vec2((along-.048)/.103,crossStep/.062);
 vec2 heel=vec2((along+.085)/.052,crossStep/.048);
 float shape=min(dot(toe,toe),dot(heel,heel));
 return 1.-smoothstep(.59,1.08,shape);
}
float footsteps(vec2 p,float detail){
 float wear=.54+.25*sin(p.x*1.013)+.18*cos(p.x*.31);
 p.y+=.112*sin(p.x*.329)+.08*cos(p.x*.571);
 float lane=1.-smoothstep(.06,.68,abs(p.y));
 return (.079+.057*wear)*lane+detail*sole(p)*(.17+.16*wear);
}
`
export function snowSurface(material, role) {
  const previous = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + '-footprints-' + role
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer)
    shader.uniforms.pathSnow = climateUniforms.airState
    shader.vertexShader =
      'varying vec2 pathCoord; varying vec3 pathWorld;\n' +
      (role === 'street' ? 'attribute vec2 walkUV;\n' : '') +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
  vec4 pathPos=vec4(transformed,1.);
  #ifdef USE_INSTANCING
   pathPos=instanceMatrix*pathPos;
  #endif
  pathWorld=(modelMatrix*pathPos).xyz;
  ${role === 'street' ? 'pathCoord=walkUV;' : role === 'square' ? 'pathCoord=pathWorld.xz;' : 'pathCoord=vec2(position.x*length(instanceMatrix[0].xyz),position.z*length(instanceMatrix[2].xyz));'}
  #include <project_vertex>`,
      )
    shader.fragmentShader =
      'varying vec2 pathCoord; varying vec3 pathWorld;uniform vec4 pathSnow;\n' +
      prints +
      shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `
  if(pathSnow.x>.001 ${role === 'street' ? '&& pathCoord.x>0.' : ''}){
    float detail=1.-smoothstep(42.,155.,distance(cameraPosition,pathWorld));
    float noiseOffset=.013*sin(pathWorld.x*1.3+cos(pathWorld.z*2.12))+.009*cos(pathWorld.z*2.37);
    vec2 p=pathCoord;
    ${
      role === 'square'
        ? `
     vec2 q=mat2(.8,.6,-.6,.8)*p;
     float trace=max(footsteps(vec2(q.x,mod(q.y+1.5*sin(q.x*.072),6.)-3.),detail),
       footsteps(vec2(-q.y,mod(q.x+sin(q.y*.09),9.5)-4.75),detail)*.8);
    `
        : `
     float trace=footsteps(p,detail);
     trace=max(trace,.74*footsteps(vec2(-p.x+.41,p.y-.72),detail));
    `
    }
    vec3 snowPath=vec3(.813,.888,.954)+noiseOffset-vec3(1.,.88,.75)*trace;
    diffuseColor.rgb=mix(diffuseColor.rgb,snowPath,.94*pathSnow.x);
  }
  #include <normal_fragment_begin>`,
      )
  }
  return material
}
export const parkPath = snowSurface(new T.MeshLambertMaterial(), 'park')
export const squareSurface = snowSurface(new T.MeshLambertMaterial(), 'square')
