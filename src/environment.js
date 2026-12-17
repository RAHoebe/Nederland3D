import * as T from 'three'
import { dusk } from './geometry.js'

// Atmospheric colour and small-scale relief, generated locally without texture requests.
const noise = `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float valueNoise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
`
export function skyDome(scene) {
  const mesh = new T.Mesh(
    new T.SphereGeometry(12400, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { dusk },
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      }
    `,
      fragmentShader: `
      varying vec3 ray;
      uniform float dusk;
      ${noise}
      void main(){
        vec3 dir=normalize(ray);
        vec3 horizon=mix(vec3(.99,.823,.655),vec3(.61,.227,.35),dusk);
        vec3 zenith=mix(vec3(.19,.57,.99),vec3(.048,.06,.24),dusk);
        vec3 shade=mix(horizon,zenith,smoothstep(-.046,.28,dir.y));
        vec2 uv=dir.xz/max(.06,dir.y+.08)*1.8;
        float mist=valueNoise(uv)*.6+valueNoise(uv*2.35)*.27+valueNoise(uv*5.2)*.13;
        float clouds=smoothstep(.52,.76,mist)*smoothstep(.008,.1,dir.y);
        gl_FragColor=vec4(mix(shade,mix(vec3(1.,.94,.83),vec3(.87,.41,.42),dusk),clouds*.88),1.);
        #include <colorspace_fragment>
      }
    `,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = -2
  scene.add(mesh)
}

export function grain(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vWorldSpot;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vec4 spot=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          spot=instanceMatrix*spot;
        #endif
        vWorldSpot=(modelMatrix*spot).xyz;
        #include <project_vertex>
      `,
      )
    shader.fragmentShader =
      'varying vec3 vWorldSpot;\n' +
      noise +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        vec2 p = vWorldSpot.xz;
        float detail=1.-smoothstep(80.,360.,distance(vWorldSpot,cameraPosition));
        if (diffuseColor.g > diffuseColor.r*1.52 && diffuseColor.g > diffuseColor.b*1.2) {
          float grassTone=valueNoise(p*.068)*.23+valueNoise(p*.42)*.1;
          diffuseColor.rgb *= .79+grassTone+.07*hash(floor(p*8.))*detail;
        } else if (diffuseColor.b > diffuseColor.r*3. && diffuseColor.g > diffuseColor.r*3. && vWorldSpot.y<.13){
          float wave=valueNoise(p*vec2(.68,4.8));
          diffuseColor.rgb*= .73+.34*valueNoise(p*.23)+.23*wave;
          diffuseColor.rgb+=vec3(.24,.33,.31)*smoothstep(.8,1.,wave)*detail;
        } else {
          diffuseColor.rgb *= .98+.04*hash(floor(vWorldSpot.xz*4.))*detail;
          if(vWorldSpot.y>.38 && diffuseColor.r > diffuseColor.g*1.83 && diffuseColor.g>diffuseColor.b*1.25){
            vec2 brick=vec2((p.x+p.y)*1.7,vWorldSpot.y*4.4);
            brick.x+=.5*mod(floor(brick.y),2.);
            diffuseColor.rgb*=1.+detail*(hash(floor(brick))-.5)*.24;
          }
        }
      `,
      )
  }
  return material
}
