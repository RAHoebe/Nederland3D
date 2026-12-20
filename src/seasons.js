import { elevationAt } from './relief.js'
import * as T from 'three'
import wind from '../data/wind.json' with { type: 'json' }
const season = { value: 0 },
  time = { value: 0 }
export function landscapeMaterial(material, waterSurface = true) {
  const prior = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + '-season-' + waterSurface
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
  bool water=${waterSurface ? 'true' : 'false'} && baseTint.b>baseTint.r*1.93 && baseTint.g>baseTint.r*1.92 && (seasonPos.y<.4||abs(baseTint.r-.0356)<.004);
  vec2 seaUV=seasonPos.xz;
  float hueShift=sin(seaUV.x*.32+seaUV.y*.17)*.5+.5;
  if(water){
    float wave=sin(seaUV.y*2.7+waterTime*1.55+sin(seaUV.x*1.3+waterTime))*.54+cos(seaUV.x*1.9-seaUV.y*4.2-waterTime)*.46;
    float sharp=1.-smoothstep(80.,490.,distance(cameraPosition,seasonPos));
    diffuseColor.rgb+=sharp*(vec3(.013,.029,.03)*wave+vec3(.08,.11,.09)*smoothstep(.87,1.,wave));
    if(season>2.5) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.54,.67),.36);
  }else if(season>2.5){
    float layer=smoothstep(.22,.78,abs(upFacing));
    if(seasonPos.y<.135)layer=1.;
    if(seasonPos.y<.3 && !green && abs(baseTint.g-baseTint.r)<.08)layer*=.16;
    float snow=(green?.27:0.)+layer*.87;
    diffuseColor.rgb=mix(baseTint,vec3(.82,.895,.97),min(.96,snow));
  }else if(green){
    if(season>1.5)diffuseColor.rgb=mix(baseTint,mix(vec3(.82,.255,.049),vec3(.98,.56,.11),hueShift),seasonPos.y>1.7?.81:.26);
    else if(season>.5){
      float crown=smoothstep(1.7,4.7,seasonPos.y);
      float clusters=sin(seasonPos.x*.092+seasonPos.z*.116)+cos(seasonPos.z*.178);
      float bloom=crown*smoothstep(.72,1.18,clusters+.23*hueShift);
      diffuseColor.rgb=mix(mix(baseTint,vec3(.36,.79,.18),.25),mix(vec3(1.,.39,.54),vec3(1.,.82,.81),hueShift),bloom);
    }
  }`,
      )
  }
  return material
}
// Meteorological direction is measured clockwise from north (-Z), toward the source.
export const rotorYaw = (degrees) => Math.PI - (degrees * Math.PI) / 180
function windModel() {
  const slider = document.getElementById('windAngle'),
    label = document.getElementById('windStatus')
  let region = '',
    since = 0,
    request = 0,
    expires = 0,
    current = null,
    busy = false
  return (view, live) => {
    const lat = (52.154 - view.z / 111270).toFixed(1),
      lon = (5.387 + view.x / 68430).toFixed(1)
    const id = live ? lat + ',' + lon : '',
      now = performance.now()
    if (id !== region) {
      region = id
      current = null
      request++
      busy = false
      expires = 0
      since = now
    }
    if (
      (typeof __SIM_ONLY__ === 'undefined' || !__SIM_ONLY__) &&
      live &&
      !busy &&
      now > expires &&
      now - since > 1400
    ) {
      const seq = ++request
      busy = true
      fetch(
        'https://api.open-meteo.com/v1/forecast?latitude=' +
          lat +
          '&longitude=' +
          lon +
          '&current=wind_direction_80m,wind_speed_80m&wind_speed_unit=ms',
        { signal: AbortSignal.timeout(8000), credentials: 'omit' },
      )
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then(({ current: c }) => {
          if (seq !== request) return
          if (!Number.isFinite(c?.wind_direction_80m) || !Number.isFinite(c.wind_speed_80m)) throw Error()
          current = c
          expires = performance.now() + 900000
        })
        .catch(() => {
          if (seq === request) {
            current = null
            expires = performance.now() + 90000
          }
        })
        .finally(() => {
          if (seq === request) busy = false
        })
    }
    const deg = current?.wind_direction_80m ?? Number(slider.value)
    const text =
      'Wind uit ' +
      deg +
      '° · ' +
      (current ? current.wind_speed_80m + ' m/s · Open-Meteo, 80 m' : 'simulatie')
    if (label.textContent !== text) label.textContent = text
    slider.disabled = !!current
    return [rotorYaw(deg), current?.wind_speed_80m ?? 7]
  }
}
export function scenery(scene, state) {
  const pool = (geo, color, n = 600) => {
    const mesh = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ color }), n)
    mesh.frustumCulled = false
    mesh.count = 0
    scene.add(mesh)
    return mesh
  }
  const pole = pool(new T.CylinderGeometry(0.37, 0.58, 1, 10), 0xe6e6db)
  const hub = pool(new T.BoxGeometry(), 0xe6ece7)
  const blade = pool(new T.CylinderGeometry(0.115, 0.54, 1, 5), 0xfaf7ef, 1800)
  const stripe = pool(new T.BoxGeometry(), 0xcf543a, 1800)
  const parts = [pole, hub, blade, stripe],
    tmp = new T.Object3D()
  function place(m, x, y, z, yaw, a, w, h, d) {
    tmp.rotation.set(0, yaw, a, 'YXZ')
    tmp.position.set(x, y + foundation, z)
    tmp.scale.set(w, h, d)
    tmp.updateMatrix()
    m.setMatrixAt(m.count++, tmp.matrix)
  }
  const forecast = windModel()
  const flakes = new Float32Array(1500 * 3)
  for (let i = 0; i < flakes.length; i++) flakes[i] = (Math.random() - 0.5) * 140
  const snowGeo = new T.BufferGeometry()
  snowGeo.setAttribute('position', new T.BufferAttribute(flakes, 3))
  const snow = new T.Points(
    snowGeo,
    new T.PointsMaterial({
      color: 0xffffff,
      size: 0.135,
      opacity: 0.73,
      transparent: true,
      depthWrite: false,
    }),
  )
  snow.frustumCulled = false
  scene.add(snow)
  let clock = 0,
    foundation = 0
  return function (view, dt) {
    season.value = ['summer', 'spring', 'autumn', 'winter'].indexOf(state.season)
    snow.visible = state.season === 'winter' && view.d < 420
    if (snow.visible) {
      const size = Math.max(0.35, Math.min(3, view.d / 80))
      snow.scale.setScalar(size)
      snow.position.set(view.x, elevationAt(view.x, view.z) + 27 * size, view.z)
      for (let i = 0; i < flakes.length; i += 3) {
        flakes[i] += (dt * 0.8) / size
        flakes[i + 1] -= (dt * (2.1 + (i % 11) * 0.19)) / size
        if (flakes[i + 1] < -70) flakes[i + 1] += 140
        if (flakes[i] > 70) flakes[i] -= 140
      }
      snowGeo.attributes.position.needsUpdate = true
    }
    if (state.waves) time.value += dt
    const [yaw, speed] = forecast(view, state.wind && state.auto && view.d < 24000)
    clock += dt * (speed < 3 || speed >= 25 ? 0 : Math.min(1.35, speed / 7))
    for (const m of parts) m.count = 0
    if (!state.wind || view.d > 24000) return
    const range = Math.min(22500, Math.max(1200, view.d * 1.35))
    for (const [x, z, height, diameter] of wind) {
      if (Math.abs(x - view.x) > range || Math.abs(z - view.z) > range || pole.count >= 600) continue
      const h = Math.max(3, Math.min(180, height || 89)),
        l = diameter > 0 ? Math.min(h * 0.95, diameter / 2) : h * 0.53,
        visibility = Math.min(2.6, Math.max(1, view.d / 2100))
      foundation = elevationAt(x, z)
      const c = Math.cos(yaw),
        s = Math.sin(yaw)
      place(pole, x, h / 2, z, 0, 0, h * 0.063 * visibility, h, h * 0.063 * visibility)
      place(hub, x, h, z, yaw, 0, h * 0.064 * visibility, h * 0.067 * visibility, h * 0.121 * visibility)
      for (let j = 0; j < 3; j++) {
        const a = clock * (1.17 - h * 0.0025) + x + (j * 2 * Math.PI) / 3
        for (const mark of [false, true]) {
          const r = l * (mark ? 0.916 : 0.51),
            u = -Math.sin(a) * r,
            v = h * 0.067 * visibility
          place(
            mark ? stripe : blade,
            x + u * c + s * v,
            h + Math.cos(a) * r,
            z - u * s + c * v,
            yaw,
            a,
            l * (mark ? 0.031 : 0.08) * visibility,
            l * (mark ? 0.048 : 1),
            l * (mark ? 0.029 : 0.04) * visibility,
          )
        }
      }
    }
    for (const m of parts) m.instanceMatrix.needsUpdate = true
  }
}
