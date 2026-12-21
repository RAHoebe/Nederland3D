import * as T from 'three'
import { Batch, Path, dusk, generator } from './geometry.js'
import { elevationAt } from './relief.js'
const warm = 0xffd682
const lamp = new T.MeshBasicMaterial()
const fir = new T.MeshLambertMaterial({ flatShading: true })
const cable = new T.MeshLambertMaterial()
const halo = new T.ShaderMaterial({
  uniforms: { dusk },
  side: T.DoubleSide,
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  vertexShader: `varying vec3 tint; varying vec2 uv0;
 void main(){
  vec4 mid=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
  tint=instanceColor;uv0=position.xz*2.;
  mid.xy+=position.xz*max(length(instanceMatrix[0].xyz),-mid.z*.0065);
  gl_Position=projectionMatrix*mid;
 }`,
  fragmentShader: `uniform float dusk;varying vec3 tint;varying vec2 uv0;
 void main(){float r=dot(uv0,uv0);gl_FragColor=vec4(tint,dusk*.5*exp(-4.3*r)*(1.-smoothstep(.72,1.,r)));}`,
})
export function lampBrightness() {
  lamp.color.setScalar(0.32 + dusk.value * 2.7)
  halo.visible = dusk.value > 0
}
export function bulb(b, x, y, z, color = warm, size = 0.13) {
  b.add('ball', color, x, y, z, size, size, size, 0, lamp)
  b.add('disc', color, x, y, z, size * 5.2, 1, size * 5.2, 0, halo)
}
export function decorated(x, z) {
  const h = Math.imul(Math.round(x * 10), 73856093) ^ Math.imul(Math.round(z * 10), 19349663)
  return generator(h)() < 0.1
}
export function gardenTree(tile, x, z) {
  ;(tile.firs ??= []).push([x, z])
}
function christmasTree(b, x, z) {
  const y = elevationAt(x, z),
    h = 2.24 + Math.abs(Math.sin(x * 11 + z)) * 0.82
  b.box(0x794c39, x, y + 0.31, z, 0.17, 0.62, 0.17, 0, cable)
  for (let i = 0; i < 4; i++) {
    const r = h * (0.295 - i * 0.049),
      base = y + h * (0.12 + i * 0.176)
    b.add(
      'pine',
      [0x194e3f, 0x23614a, 0x267253, 0x2d8363][i],
      x,
      base + 0.18 * h,
      z,
      1.9 * r,
      0.36 * h,
      1.9 * r,
      0,
      fir,
    )
    b.add('pine', 0xe8f4ff, x, base + 0.255 * h, z, 1.32 * r, 0.255 * h, 1.32 * r, 0, fir)
    const n = 11 - i * 2
    for (let j = 0; j < n; j++) {
      const a = (j * 6.283) / n + i * 0.9
      bulb(
        b,
        x + r * 0.94 * Math.cos(a),
        base + 0.037 * h,
        z + r * 0.94 * Math.sin(a),
        [warm, 0xff4630, 0xfff1b3, 0x46c9ff][(i + j) % 4],
        0.106,
      )
    }
  }
  bulb(b, x, y + h + 0.055, z, 0xffcd46, 0.23)
}
export function cableLights(b, x, z, u, v, height = 5.8, sag = 0.86, star = true) {
  const len = Math.hypot(u - x, v - z)
  if (len < 2) return
  const n = Math.max(9, Math.ceil(len / 0.61)),
    angle = Math.atan2(v - z, u - x)
  const y = elevationAt(x, z),
    end = elevationAt(u, v)
  const at = (f) => [x + (u - x) * f, height + y + (end - y) * f - 4 * sag * f * (1 - f), z + (v - z) * f]
  for (let i = 0; i < n; i++) {
    const [X, Y, Z] = at((i + 0.5) / n),
      h = at((i + 1) / n)[1] - at(i / n)[1]
    b.box(
      0x374741,
      X,
      Y,
      Z,
      Math.hypot(h, len / n) + 0.03,
      0.044,
      0.044,
      angle,
      cable,
      Math.atan2(h, len / n),
    )
    bulb(b, X, Y - 0.1, Z, i % 5 === 0 ? 0xff5132 : 0xffdc83, 0.215)
  }
  if (!star) return
  const [X, Y, Z] = at(0.5)
  const r = Math.min(0.94, len * 0.11)
  for (let j = 0; j < 10; j++) {
    const a = (j * Math.PI) / 5,
      k = r * (j % 2 ? 0.43 : 1)
    bulb(
      b,
      X + Math.cos(angle) * k * Math.sin(a),
      Y - r + k * Math.cos(a),
      Z + Math.sin(angle) * k * Math.sin(a),
      0xffda5b,
      0.17,
    )
  }
  bulb(b, X, Y - r, Z, 0xffeb9c, 0.26)
}
export function shoppingLights(part, paths) {
  const occupied = []
  for (const [pts, width] of paths) {
    const road = new Path(pts)
    if (road.length < 13) continue
    const n = Math.ceil(road.length / 21)
    for (let i = 0; i < n; i++) {
      const p = road.at(((i + 0.5) * road.length) / n)
      if (occupied.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 11)) continue
      occupied.push(p)
      ;(part(p.x, p.z).strings ??= []).push([p.x, p.z, p.angle, width])
    }
  }
}
export function gardenLights(tile, winter, near) {
  if (!tile.firs && !tile.strings) return
  if (winter && near && !tile.festive) {
    const b = new Batch()
    for (const [x, z] of tile.firs || []) christmasTree(b, x, z)
    for (const [x, z, a, w] of tile.strings || []) {
      const u = Math.sin(a) * w,
        v = Math.cos(a) * w
      for (const s of [-1, 1]) {
        const X = x + s * u,
          Z = z - s * v
        b.box(0x395453, X, elevationAt(X, Z) + 3.03, Z, 0.109, 6.06, 0.109, a, cable)
      }
      cableLights(b, x - u, z + v, x + u, z - v)
    }
    tile.festive = new T.Group()
    b.finish(tile.festive, false)
    tile.group.add(tile.festive)
  }
  if (tile.festive) tile.festive.visible = winter && near
}
