import { elevationAt } from './relief.js'
import * as T from 'three'
import wind from '../data/wind.json' with { type: 'json' }
const season = { value: 0 },
  time = { value: 0 }
export function landscapeMaterial(material) {
  const prior = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + '-season'
  material.onBeforeCompile = function (shader, renderer) {
    prior.call(material, shader, renderer)
    Object.assign(shader.uniforms, { season, waterTime: time })
    shader.vertexShader =
      'varying vec3 seasonPos; varying float upFacing;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
  vec4 loc=vec4(transformed,1.);
  vec3 norm=normal;
  #ifdef USE_INSTANCING
    loc=instanceMatrix*loc;
    norm=normalize(mat3(instanceMatrix)*norm);
  #endif
  seasonPos=(modelMatrix*loc).xyz;
  upFacing=normalize(mat3(modelMatrix)*norm).y;
  #include <project_vertex>`,
      )
    shader.fragmentShader =
      'varying vec3 seasonPos; varying float upFacing; uniform float season; uniform float waterTime;\n' +
      shader.fragmentShader.replace(
        '#include <alphatest_fragment>',
        `
  #include <alphatest_fragment>
  vec3 baseTint=diffuseColor.rgb;
  bool green=baseTint.g>baseTint.r*1.22 && baseTint.g>baseTint.b*1.23;
  bool water=baseTint.b>baseTint.r*1.93 && baseTint.g>baseTint.r*1.92 && (seasonPos.y<.4||abs(baseTint.r-.0356)<.004);
  vec2 seaUV=mod(seasonPos.xz,512.);
  float hueShift=sin(seaUV.x*.32+seaUV.y*.17)*.5+.5;
  if(water){
    float wave=sin(seaUV.y*2.7+waterTime*1.55+sin(seaUV.x*1.3+waterTime))*.54+cos(seaUV.x*1.9-seaUV.y*4.2-waterTime)*.46;
    float sharp=1.-smoothstep(80.,490.,distance(cameraPosition,seasonPos));
    diffuseColor.rgb+=sharp*(vec3(.034,.083,.086)*wave+vec3(.33,.46,.43)*smoothstep(.85,1.,wave));
    if(season>2.5) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.54,.67),.36);
  }else if(season>2.5){
    float layer=smoothstep(.22,.78,abs(upFacing));
    if(seasonPos.y<.135)layer=1.;
    if(seasonPos.y<.3 && !green && abs(baseTint.g-baseTint.r)<.08)layer*=.16;
    float snow=(green?.27:0.)+layer*.87;
    diffuseColor.rgb=mix(baseTint,vec3(.82,.895,.97),min(.96,snow));
  }else if(green){
    if(season>1.5)diffuseColor.rgb=mix(baseTint,mix(vec3(.82,.255,.049),vec3(.98,.56,.11),hueShift),seasonPos.y>1.7?.81:.26);
    else if(season>.5)diffuseColor.rgb=mix(baseTint,vec3(.36,.79,.18),.25);
  }`,
      )
  }
  return material
}
export function scenery(scene, state) {
  const pool = (geo, color, n = 600) => {
    const mesh = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ color }), n)
    mesh.frustumCulled = false
    mesh.count = 0
    scene.add(mesh)
    return mesh
  }
  const pole = pool(new T.CylinderGeometry(0.31, 0.53, 1, 10), 0xe6e6db)
  const hub = pool(new T.BoxGeometry(), 0xe6ece7)
  const blade = pool(new T.CylinderGeometry(0.08, 0.51, 1, 5), 0xfaf7ef, 1800)
  const stripe = pool(new T.BoxGeometry(), 0xcf543a, 1800)
  const parts = [pole, hub, blade, stripe],
    tmp = new T.Object3D()
  function place(m, x, y, z, yaw, a, w, h, d) {
    tmp.rotation.set(0, yaw, a, 'YXZ')
    tmp.position.set(x, y + elevationAt(x, z), z)
    tmp.scale.set(w, h, d)
    tmp.updateMatrix()
    m.setMatrixAt(m.count++, tmp.matrix)
  }
  let clock = 0
  return function (view, dt) {
    season.value = ['summer', 'spring', 'autumn', 'winter'].indexOf(state.season)
    if (state.waves) time.value += dt
    clock += dt
    for (const m of parts) m.count = 0
    if (!state.wind || view.d > 12000) return
    const range = Math.min(11000, Math.max(1200, view.d * 1.35))
    for (const [x, z, height] of wind) {
      if (Math.abs(x - view.x) > range || Math.abs(z - view.z) > range || pole.count >= 600) continue
      const h = Math.max(15, Math.min(155, height || 89)),
        l = h * 0.53,
        yaw = 0.51
      const c = Math.cos(yaw),
        s = Math.sin(yaw)
      place(pole, x, h / 2, z, 0, 0, h * 0.057, h, h * 0.057)
      place(hub, x, h, z, yaw, 0, h * 0.056, h * 0.058, h * 0.121)
      for (let j = 0; j < 3; j++) {
        const a = clock * (1.17 - h * 0.0025) + x + (j * 2 * Math.PI) / 3
        for (const mark of [false, true]) {
          const r = l * (mark ? 0.916 : 0.51),
            u = -Math.sin(a) * r,
            v = h * 0.067
          place(
            mark ? stripe : blade,
            x + u * c + s * v,
            h + Math.cos(a) * r,
            z - u * s + c * v,
            yaw,
            a,
            l * (mark ? 0.026 : 0.072),
            l * (mark ? 0.048 : 1),
            l * (mark ? 0.024 : 0.036),
          )
        }
      }
    }
    for (const m of parts) m.instanceMatrix.needsUpdate = true
  }
}
