import * as T from 'three'
import lamps from '../data/lichtmasten.json' with { type: 'json' }
import { dusk } from './geometry.js'
import { bulb } from './kerst.js'
import { sporting } from './sportkalender.js'

// Quarter-metre pole positions from the local extract. Group shopping streets
// with the adjacent strings so that a single light source is used in December.
export function lightSites(key, sites, strings, blocked) {
  const [tx, tz] = key.split(',').map(Number)
  const data = atob(lamps[key] || '')
  const nearby = (sites.lamp = [])
  const grid = new Map()
  const code = (x, z) => Math.floor(x / 16) * 100000 + Math.floor(z / 16)
  function add(x, z, a, h, mapped, festive = false) {
    const k = code(x, z),
      r = mapped ? 1.6 : 15
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        if (grid.get(k + i * 100000 + j)?.some((s) => Math.hypot(s.x - x, s.z - z) < r)) return
    const p = {
      x,
      z,
      a,
      w: h,
      kind: festive || strings.some(([u, v]) => Math.hypot(x - u, z - v) < 14),
      mapped,
      id: k,
    }
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k).push(p)
    nearby.push(p)
  }
  for (let i = 0; i < data.length; i += 3) {
    const n = (data.charCodeAt(i) << 16) | (data.charCodeAt(i + 1) << 8) | data.charCodeAt(i + 2)
    const x = tx * 1000 + (n >> 12) * 0.25,
      z = tz * 1000 + (n & 4095) * 0.25
    add(x, z, 0, 5.35 + (n % 3) * 0.51, true)
  }
  // Incomplete municipalities get inferred lamps only on streets with buildings.
  if (nearby.length < 80) {
    const homes = sites.home || []
    for (const p of [...(sites.road || []), ...(sites.path || [])]) {
      if (
        p.kind !== 33 &&
        (p.kind < 27 ||
          p.kind > 32 ||
          !(
            homes.some((h) => Math.hypot(p.x - h.x, p.z - h.z) < 70) ||
            sites.garden?.some((h) => Math.hypot(p.x - h.x, p.z - h.z) < 40)
          ))
      )
        continue
      for (const sign of [1, -1]) {
        const x = p.x - Math.sin(p.a) * sign * (p.w + 0.86),
          z = p.z + Math.cos(p.a) * sign * (p.w + 0.86)
        if (blocked(x, z, 0.29)) continue
        add(x, z, p.a - (sign * Math.PI) / 2, p.kind === 33 ? 4.65 : 6.25, false, p.kind === 33)
        break
      }
    }
    for (const p of sites.square || []) {
      for (const a of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
        const x = p.x + Math.cos(a) * p.w,
          z = p.z + Math.sin(a) * p.w
        if (!blocked(x, z, 0.32)) add(x, z, a + Math.PI, 5.2, false)
      }
    }
  }
}
export function poolPaint(color, power, head = false) {
  return new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: { dusk, tint: { value: new T.Color(color) }, power: { value: power } },
    vertexShader: `varying vec2 coord;
    void main(){coord=position.xz*2.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float dusk,power;uniform vec3 tint; varying vec2 coord;
    void main(){
     vec2 q=coord;
     ${head ? 'q.y/=max(.1,.77+.38*q.x);' : ''}
     float attenuation=pow(max(0.,1.-dot(q,q)),2.);
     gl_FragColor=vec4(tint,attenuation*dusk*power);
    }`,
  })
}
const street = poolPaint(0xffdb9c, 0.235),
  fieldLight = poolPaint(0xd6f1ff, 0.235)
export const frontRoad = poolPaint(0xffecbf, 0.29, true),
  rearRoad = poolPaint(0xff301e, 0.2)
export function lamp(o) {
  const { p, f, b, c, xyz, pole } = o
  const h = p.w,
    light = dusk.value > 0.03 && !(c.winter && p.kind)
  pole(0x394751, 0, h * 0.5, 0, 0.108, h)
  pole(0x48535a, 0, 0.39, 0, 0.18, 0.78)
  if (!p.mapped) f(0x354854, 0.43, h, 0, 1.04, 0.084, 0.085)
  const u = p.mapped ? 0 : 0.91
  f(0x374955, u, h + 0.035, 0, 0.69, 0.15, 0.39)
  f(0xfff0cb, u, h - 0.075, 0, 0.58, 0.084, 0.31)
  if (!light) return
  bulb(b, ...xyz(u, h - 0.16, 0), 0xffda8b, 0.41)
  b.add('disc', 0xffffff, ...xyz(u * 1.85, 0.109, 0), h * 3.35, 1, h * 2.83, p.a, street)
}
export function floodlights(o, state) {
  const { p, xyz, f, b } = o,
    { l, w, kind } = p
  if (l < 17 || w < 8 || ['golf', 'boules', 'skateboard'].includes(kind)) return
  const active = sporting(kind, state) && ['night', 'twilight'].includes(state.light),
    h = Math.min(17, 6.6 + l * 0.098)
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const x = l * 0.377 * i,
        z = (w * 0.5 + 1.5) * j
      f(0x6a7579, x, h * 0.5, z, 0.16, h, 0.16)
      f(0x394450, x, h, z, 1.86, 0.65, 0.27)
      for (const k of [-1, 0, 1]) {
        f(0xcfe0df, x + k * 0.57, h, z - j * 0.19, 0.45, 0.43, 0.09)
        if (active) bulb(b, ...xyz(x + k * 0.57, h, z - j * 0.27), 0xfff9e3, 0.61)
      }
      if (active)
        b.add(
          'disc',
          0xffffff,
          ...xyz(l * 0.24 * i, 0.145, w * 0.2 * j),
          l * 0.93,
          1,
          w * 1.17,
          p.a,
          fieldLight,
        )
    }
}
