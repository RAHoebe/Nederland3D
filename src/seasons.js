import { climateUniforms } from './weer.js'
import { lampBrightness } from './kerst.js'
import { treeSeason } from './winterbomen.js'
import { elevationAt } from './relief.js'
import * as T from 'three'
import wind from '../data/wind.json' with { type: 'json' }
const nightPower = { value: 0 }
const season = { value: 0 },
  time = { value: 0 }
// The same uniform drives the detailed tiles, permanent city layer and cached overview.
export function overviewMaterial(material, edge) {
  material.customProgramCacheKey = () => (edge ? 'overview-blend' : 'overview')
  material.onBeforeCompile = (shader) => {
    shader.uniforms.season = season
    Object.assign(shader.uniforms, climateUniforms)
    if (edge) {
      shader.uniforms.mapEdge = edge
      shader.vertexShader =
        'varying vec2 tileXZ;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n tileXZ=(modelMatrix*vec4(transformed,1.)).xz;',
        )
      shader.fragmentShader =
        'varying vec2 tileXZ; uniform vec3 mapEdge;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          'diffuseColor.a *= mix(smoothstep(3200.,5550.,distance(tileXZ,mapEdge.xy)),1.,mapEdge.z);\n #include <opaque_fragment>',
        )
    }
    shader.fragmentShader =
      'uniform float season; uniform vec4 airState,jaar;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
 #include <map_fragment>
 #ifdef USE_MAP
   vec3 tint=sampledDiffuseColor.rgb;
   bool sea=tint.b>tint.r*1.35 && tint.g>tint.r*1.32 && tint.b>tint.g*.96;
   if(!sea){
     if(tint.g>tint.r&&tint.g>tint.b)diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*vec3(.64,.39,.14),.56*jaar.w);
     float wood=clamp((tint.g-tint.r)*2.8,0.,1.);
     vec3 snow=mix(vec3(.84,.91,.98),vec3(.59,.72,.81),wood);
     if(tint.r>.88&&tint.b>.56)snow=vec3(.42,.48,.53);
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*mix(snow,vec3(.92,.96,1.),smoothstep(.2,.65,tint.g)*.42),airState.x);
   }
 #endif`,
      )
  }
  return material
}
export function landscapeMaterial(material, waterSurface = true, role = waterSurface ? 'ground' : 'object') {
  const prior = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + '-season-' + waterSurface + role
  material.onBeforeCompile = function (shader, renderer) {
    prior.call(material, shader, renderer)
    Object.assign(shader.uniforms, { season, waterTime: time, ...climateUniforms })
    shader.vertexShader =
      'varying vec3 seasonPos; varying float upFacing; uniform vec2 gust; uniform float clockSky;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
  vec4 loc=vec4(transformed,1.);
  vec3 norm=normal;
  #ifdef USE_INSTANCING
    loc=instanceMatrix*loc;
    mat3 basis=mat3(instanceMatrix);
    vec3 lengths=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
    norm=normalize(basis*(norm/max(lengths,vec3(.000001))));
  #endif
  seasonPos=(modelMatrix*loc).xyz;
  #if defined(USE_INSTANCING) && defined(USE_INSTANCING_COLOR)
   ${
     role === 'object'
       ? `#ifdef CITY_MODEL
       bool foliage=finishType== -1. && color.g>color.r*1.22;
     #else
       bool foliage=instanceColor.g>instanceColor.r*1.25 && instanceColor.g>instanceColor.b*1.2 && length(instanceMatrix[0].xyz)>1.45 && length(instanceMatrix[2].xyz)>1.45;
     #endif
     if(foliage && length(instanceMatrix[1].xyz)>2. && length(instanceMatrix[0].xyz)<15.){
     float sway=sin(clockSky*2.7+seasonPos.x*.36+seasonPos.z*.39)*max(0.,position.y+.55)*.34;
     transformed.xz+=gust*sway;
   }`
       : ''
   }
  #endif
  upFacing=normalize(mat3(modelMatrix)*norm).y;
  #include <project_vertex>`,
      )
    shader.fragmentShader =
      'varying vec3 seasonPos; varying float upFacing; uniform float season,waterTime,clockSky; uniform vec4 airState,jaar; uniform vec2 gust;\n' +
      shader.fragmentShader.replace(
        '#include <alphatest_fragment>',
        `
  #include <alphatest_fragment>
  vec3 baseTint=diffuseColor.rgb;
  bool green=baseTint.g>baseTint.r*1.22 && baseTint.g>baseTint.b*1.23;
  bool water=${waterSurface ? 'true' : 'false'} && baseTint.b>baseTint.r*1.93 && baseTint.g>baseTint.r*1.92 && baseTint.b>baseTint.g*.96;
  vec2 seaUV=seasonPos.xz;
  float hueShift=sin(seaUV.x*.32+seaUV.y*.17)*.5+.5;
  if(water){
    float wave=sin(seaUV.y*2.7+waterTime*1.55+sin(seaUV.x*1.3+waterTime))*.54+cos(seaUV.x*1.9-seaUV.y*4.2-waterTime)*.46;
    float sharp=1.-smoothstep(80.,490.,distance(cameraPosition,seasonPos));
    diffuseColor.rgb+=sharp*(vec3(.013,.029,.03)*wave+vec3(.08,.11,.09)*smoothstep(.87,1.,wave));
    diffuseColor.rgb+=sharp*.046*length(gust)*sin(seaUV.y*1.2+clockSky*4.5+sin(seaUV.x*.9))*wave;
    bool shallow=abs(baseTint.r-.03955)<.0008 && abs(baseTint.g-.262)<.016;
    float ice=shallow?smoothstep(.46,.93,airState.x):0.;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.54,.77,.83)+.025*hueShift,ice);
  }else{
    // Never use world altitude as a proxy for a road or a lawn.
    float layer=smoothstep(.14,.78,abs(upFacing));
    float snow=${role === 'ground' ? '(green?.975:.92)' : role === 'route' ? '(green?.95:.0)' : role === 'roof' ? 'layer*.963' : '(green?min(1.,.32+.69*layer):.0)'};
    #ifdef CITY_MODEL
     if(finishKind< -1.5)snow=.969*smoothstep(.15,.55,upFacing);
     if(finishKind> -1.5&&finishKind< -.5)green=true;
     if(finishKind>=0.){green=false;snow=0.;}
    #endif
    float textureSnow=.022*sin(seaUV.x*.75+sin(seaUV.y*1.35))+.012*cos(seaUV.y*.54);
    ${
      role === 'object'
        ? `if(baseTint.r>.87&&baseTint.b>.3&&baseTint.g>.26&&baseTint.g<.53&&baseTint.b<.65){
       diffuseColor.rgb=mix(vec3(.18,.42,.071),baseTint,jaar.y);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.19,.014),jaar.w);
    }`
        : ''
    }
    if(green){
      float autumnTint=sin(.94*seaUV.x+.37*seaUV.y)*.5+.5;
      vec3 fall=mix(vec3(.36,.065,.016),vec3(.96,.54,.082),hueShift*.71+autumnTint*.29);
      diffuseColor.rgb=mix(baseTint,fall,jaar.w*${role === 'object' ? '.85' : '.33'});
    if(jaar.y>.0){
      float crown=${role === 'object' ? '1.' : '0.'};
      float clusters=sin(seasonPos.x*.092+seasonPos.z*.116)+cos(seasonPos.z*.178);
      float bloom=crown*smoothstep(.72,1.18,clusters+.23*hueShift);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(mix(baseTint,vec3(.36,.79,.18),.25),mix(vec3(1.,.39,.54),vec3(1.,.82,.81),hueShift),bloom),jaar.y);
    }}
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.88,.96)+textureSnow,snow*airState.x);
    ${
      role === 'route'
        ? `if(!green&&airState.y>.001){
     float pool=smoothstep(1.05,1.66,sin(seaUV.x*.86+sin(seaUV.y*1.7))+.8*cos(seaUV.y*1.02));
     vec3 V=normalize(cameraPosition-seasonPos);
     float reflection=.09+.46*pow(1.-abs(V.y),2.);
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.61+vec3(.61,.71,.84)*(reflection+pool*.25),airState.y);
    }`
        : ''
    }
  }
  float cloudShadow=sin(seaUV.x*.011+clockSky*.073)+cos(seaUV.y*.016-clockSky*.112)+.52*sin((seaUV.x+seaUV.y)*.049+clockSky*.1);
  diffuseColor.rgb*=1.-airState.z*.29*smoothstep(-.46,1.2,cloudShadow);
  `,
      )
  }
  if (role === 'object' || role === 'roof') {
    const setup = material.onBeforeCompile
    material.onBeforeCompile = function (shader, renderer) {
      setup.call(this, shader, renderer)
      shader.uniforms.floodPower = nightPower
      shader.fragmentShader =
        'uniform float floodPower;\n' +
        shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
     #include <emissivemap_fragment>
     if(floodPower>.001){
      vec2 loc=seasonPos.xz;
      float alt=seasonPos.y;
      float tower=1.-smoothstep(8.,13.,length(loc-vec2(15.,-131.)));
      float dom=1.-smoothstep(12.,17.,length(loc-vec2(-18181.,7049.)));
      float martini=1.-smoothstep(10.,15.,length(loc-vec2(80830.,-118545.)));
      float museum=1.-smoothstep(60.,83.,length(loc-vec2(-34348.,-22906.)));
      float detail=.31+.64*pow(abs(cos((loc.x+loc.y)*.87)),2.);
      float uplight=detail*(1.-abs(upFacing)*.52)*smoothstep(2.,11.,alt);
      float crown=smoothstep(52.,82.,alt);
      vec3 gold=vec3(1.,.51,.176);
      vec3 accent=gold*(.81*dom+.75*martini+.45*museum)+tower*mix(gold,vec3(.59,.82,1.),crown)*smoothstep(9.,25.,alt);
      totalEmissiveRadiance+=accent*uplight*floodPower*(.16+1.4*diffuseColor.r);
     }
    `,
        )
    }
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
    treeSeason(scene, state.season === 'winter', state.season === 'autumn' && state.climate?.month >= 10.3)
    nightPower.value = state.light === 'night' ? 1 : state.light === 'twilight' ? 0.72 : 0
    lampBrightness()
    snow.visible = state.climate?.type === 'snow' && view.d < 600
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
    const [dir, windSpeed] = forecast(
      view,
      state.wind && state.auto && !state.past && !state.climate?.live && view.d < 24000,
    )
    const yaw = Number.isFinite(state.climate?.live?.wind_direction_10m)
      ? rotorYaw(state.climate.live.wind_direction_10m)
      : dir
    const speed =
      state.climate?.live?.wind_speed_10m ??
      (['storm', 'thunder'].includes(state.climate?.type) ? 19 : windSpeed)
    clock += dt * (speed < 3 || speed >= 25 ? 0 : Math.min(1.35, speed / 7))
    for (const m of parts) m.count = 0
    if (!state.wind || view.d > 24000 || state.period?.year < 1980) return
    const range = Math.min(22500, Math.max(1200, view.d * 1.35))
    for (const [x, z, height, diameter] of wind) {
      if (Math.abs(x - view.x) > range || Math.abs(z - view.z) > range || pole.count >= 600) continue
      // Approximate commissioning era when a turbine lacks a date.
      if (
        state.period &&
        state.period.year < (height >= 120 ? 2014 : height >= 75 ? 2002 : height >= 45 ? 1992 : 1980)
      )
        continue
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
