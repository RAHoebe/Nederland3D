import * as T from 'three'
import { elevationAt } from './relief.js'
const clamp = T.MathUtils.clamp
export const climateUniforms = {
  jaar: { value: new T.Vector4(0, 0, 1, 0) },
  airState: { value: new T.Vector4() },
  gust: { value: new T.Vector2() },
  clockSky: { value: 0 },
  lightning: { value: 0 },
}
export function precipitation(type) {
  return ['rain', 'storm', 'thunder'].includes(type)
}
export function snowCover(c, old, dt) {
  if (c.weather === 'auto') return c.weights[0]
  if (c.type === 'snow') return Math.min(1, old + dt * 0.065)
  return Math.max(
    c.live?.temperature_2m > 4 ? 0 : c.weights[0] * (precipitation(c.type) ? 0.23 : 1),
    old - dt * 0.24,
  )
}
export function atmosphere(scene, sky, sun, dusk, glass) {
  const uniforms = climateUniforms
  let elapsed = 0,
    cover = null,
    wind = 0,
    wet = 0
  const rainPoints = new Float32Array(2200 * 6),
    drops = new T.BufferGeometry()
  for (let j = 0; j < rainPoints.length; j += 6) {
    for (let i = 0; i < 3; i++) rainPoints[j + i] = Math.random() * 160 - 80
  }
  drops.setAttribute('position', new T.BufferAttribute(rainPoints, 3))
  const rain = new T.LineSegments(
    drops,
    new T.LineBasicMaterial({ color: 0xbce8ff, transparent: true, opacity: 0.46, depthWrite: false }),
  )
  rain.frustumCulled = false
  scene.add(rain)
  const boltPoints = new Float32Array(25 * 3),
    wire = new T.BufferGeometry()
  wire.setAttribute('position', new T.BufferAttribute(boltPoints, 3))
  const bolt = new T.Line(
    wire,
    new T.LineBasicMaterial({ color: 0xf1edff, transparent: true, fog: false, depthWrite: false }),
  )
  bolt.frustumCulled = false
  scene.add(bolt)
  const sparks = new Float32Array(660 * 3),
    colors = new Float32Array(sparks.length),
    fire = new T.BufferGeometry()
  fire.setAttribute('position', new T.BufferAttribute(sparks, 3))
  fire.setAttribute('color', new T.BufferAttribute(colors, 3))
  const sparksPaint = new T.PointsMaterial({
    vertexColors: true,
    size: 0.96,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  sparksPaint.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
   float radius=length(gl_PointCoord-.5)*2.;
   diffuseColor.a*=1.-smoothstep(.06,1.,radius);
   #include <opaque_fragment>`,
    )
  }
  const bursts = new T.Points(fire, sparksPaint)
  bursts.frustumCulled = false
  scene.add(bursts)
  const col = new T.Color(),
    nightColor = new T.Color(0x102335),
    cloudColor = new T.Color(0x91a6b0)
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  let lastBolt = -1
  return (view, c, dt) => {
    const { type, weather, sun: solar, weights, live } = c
    const windy = ['storm', 'thunder'].includes(type)
    const cloud = live
      ? clamp((live.cloud_cover ?? 40) / 100, 0, 1)
      : { clear: 0.05, cloud: 0.78, fog: 0.67, rain: 0.91, snow: 0.52, storm: 0.96, thunder: 1 }[type]
    const dark = clamp((6 - solar.altitude) / 12, 0, 1)
    const visibility = type === 'fog' ? 1 : windy ? 0.5 : precipitation(type) ? 0.26 : 0
    elapsed += dt
    const ease = 1 - Math.exp(-dt * 2.7)
    const target = live
      ? clamp((live.wind_speed_10m ?? 3) / 15, 0.04, 1.5)
      : windy
        ? 1.13
        : precipitation(type)
          ? 0.54
          : 0.16
    wind += (target - wind) * ease
    wet += ((precipitation(type) ? 1 : 0) - wet) * ease
    cover = snowCover(c, cover ?? (weather === 'auto' ? weights[0] : 0), dt)
    uniforms.jaar.value.set(...weights)
    uniforms.airState.value.set(cover, wet, cloud, visibility)
    const dir = (((live?.wind_direction_10m ?? 235) + 90) * Math.PI) / 180
    uniforms.gust.value.set(wind * Math.cos(dir), wind * Math.sin(dir))
    uniforms.clockSky.value = elapsed
    const ground = elevationAt(view.x, view.z)
    const scale = clamp(view.d / 85, 0.42, 4.8)
    if ((rain.visible = precipitation(type) && view.d < 1800)) {
      rain.position.set(view.x, ground + 32 * scale, view.z)
      rain.scale.setScalar(scale)
      for (let j = 0; j < rainPoints.length; j += 6) {
        const len = (0.94 + (j % 17) * 0.085) / Math.sqrt(scale)
        rainPoints[j + 1] -= ((19 + (j % 9)) * dt) / scale
        if (rainPoints[j + 1] < -80) rainPoints[j + 1] += 160
        for (let i of [0, 2]) {
          const v = (i ? uniforms.gust.value.y : uniforms.gust.value.x) * 0.39
          rainPoints[j + i] = ((rainPoints[j + i] + (v * 22 * dt) / scale + 240) % 160) - 80
          rainPoints[j + 3 + i] = rainPoints[j + i] + v * len
        }
        rainPoints[j + 4] = rainPoints[j + 1] - len
      }
      drops.attributes.position.needsUpdate = true
    }
    const flash = type === 'thunder' && !reduced ? Math.max(0, 1 - ((elapsed + 6.6) % 9) / 0.64) ** 2 : 0
    uniforms.lightning.value = flash
    bolt.visible = flash > 0.02 && view.d < 5500
    if (bolt.visible) {
      const index = Math.floor((elapsed + 6.6) / 9)
      if (index !== lastBolt) {
        for (let i = 0; i < 25; i++)
          boltPoints.set([(Math.random() - 0.5) * 8 + i * 0.49, i * 6, (Math.random() - 0.5) * 6], 3 * i)
        wire.attributes.position.needsUpdate = true
        lastBolt = index
      }
      bolt.scale.setScalar(scale)
      bolt.position.set(
        view.x - Math.sin(view.yaw) * view.d * 0.28,
        ground,
        view.z - Math.cos(view.yaw) * view.d * 0.28,
      )
      bolt.material.opacity = flash
    }
    bursts.visible =
      c.event === 'Jaarwisseling' &&
      c.automatic &&
      (c.hour >= 20 || c.hour < 3) &&
      dark > 0.25 &&
      view.d < 5500
    if (bursts.visible) {
      const range = clamp(view.d / 120, 0.5, 5)
      sparksPaint.size = 0.97 * range
      bursts.position.set(view.x, ground, view.z)
      bursts.scale.setScalar(range)
      for (let i = 0; i < 660; i++) {
        const n = Math.floor(i / 110),
          q = elapsed * 0.49 + n * 0.457,
          u = q % 1,
          h = Math.floor(q) * 9.7 + n * 2.4
        const a = i * 2.39996,
          v = (i % 110) / 55 - 1,
          r = (1 - Math.exp(-3.2 * u)) * (10 + (i % 13) * 0.75),
          p = Math.sqrt(1 - v * v) * r
        sparks.set(
          [
            Math.cos(h) * 27 + Math.cos(a) * p,
            23 + 10 * Math.sin(h) + v * r - 10 * u * u,
            Math.sin(h) * 29 + Math.sin(a) * p,
          ],
          i * 3,
        )
        col
          .setHex([0xff392a, 0xffbb39, 0x42caff, 0x54f991, 0xe739c5, 0xbf70ff][(n + Math.floor(q)) % 6])
          .multiplyScalar((1 - u) * 1.8)
        colors.set([col.r, col.g, col.b], 3 * i)
      }
      fire.attributes.position.needsUpdate = fire.attributes.color.needsUpdate = true
    }
    const twilight = 1 - Math.abs(2 * dark - 1)
    dusk.value = dark
    glass.emissiveIntensity = dark * 0.78
    sky.intensity = 1.28 - dark * 0.58 + flash * 0.41
    sun.intensity =
      (0.72 + 1.96 * Math.sqrt(Math.max(0, solar.up))) * (1 - 0.66 * cloud) * (1 - 0.46 * dark) + flash * 1.72
    sun.color.setHex(0xfff4e3).lerp(col.setHex(0xffb069), twilight).lerp(col.setHex(0xa6c8ef), dark)
    scene.background
      .setHex(0xc8deed)
      .lerp(cloudColor, cloud * 0.75)
      .lerp(col.setHex(0xedbc9d), twilight * 0.65)
      .lerp(nightColor, dark)
    scene.fog.color.copy(scene.background).lerp(col.setHex(0xcbd8db), visibility * (1 - dark) * 0.68)
    if (view.d < 10000) scene.fog.density += visibility / Math.max(135, view.d * 0.98)
  }
}
