import { clamp, Batch } from './geometry.js'
import * as T from 'three'

// Centre, direction of travel, half width, roof half length and end of approach in metres.
const tunnels = [
  [-338, -393, 0.687, 15, 20, 60], // Stadsring
  [476, -1465, 0.519, 12.4, 26, 84], // Ringweg-Koppel
  [1645, -2785, Math.PI / 2, 12, 19, 83], // Rondweg-Oost
  [2294, -3412, 0.79, 13, 14, 65], // Hanzeboulevard
].map(([x, z, a, w, roof, len]) => ({ x, z, a, w, roof, len, c: Math.cos(a), s: Math.sin(a) }))
const depth = (d, t) => -5.9 * clamp((t.len - Math.abs(d)) / (t.len - t.roof - 7), 0, 1)

export function streetLevel(p) {
  for (const t of tunnels) {
    const x = p.x - t.x,
      z = p.z - t.z
    if (Math.abs(x) > 100 || Math.abs(z) > 100) continue
    const d = x * t.c + z * t.s
    if (Math.abs(d) > t.len || Math.abs(z * t.c - x * t.s) > t.w + 1) continue
    const dir = Math.cos(p.angle - t.a)
    p.y = 0.19 + depth(d, t)
    p.pitch = Math.atan2(depth(d + dir * 2, t) - depth(d - dir * 2, t), 4)
    p.underground = Math.abs(d) < t.roof
    return p
  }
  if (p.x > 2370 && p.x < 2730 && Math.abs(p.z + 1823) < 225 && Math.abs(Math.sin(p.angle)) > 0.6) {
    const motorway = Math.abs(p.x - 2510 + (p.z + 1823) * 0.28) < 26
    const h = (x, z) =>
      8.44 *
      (motorway
        ? clamp((235 - Math.abs(z + 1823)) / 165, 0, 1)
        : clamp((174 - Math.abs(z + 1823 - (x - 2510) * 0.23)) / 139, 0, 1))
    const dx = Math.cos(p.angle) * 2,
      dz = Math.sin(p.angle) * 2
    p.y = 0.19 + h(p.x, p.z)
    p.pitch = Math.atan2(h(p.x + dx, p.z + dz) - h(p.x - dx, p.z - dz), 4)
  }
  if (Math.abs(p.x - 4880 + (p.z + 1380) * 0.1) < 11 && Math.abs(p.z + 1380) < 100) {
    p.y = 0.19 + 7.1 * clamp((100 - Math.abs(p.z + 1380)) / 82, 0, 1)
    p.pitch = Math.abs(p.z + 1380) < 18 ? 0 : -Math.sign(p.z + 1380) * Math.sin(p.angle) * 0.086
  }
  return p
}

// Cut the ramp openings in the ground, land use and existing road ribbons.
// The closed central deck and railway above the portals remain intact.
export const openings = tunnels
  .map(
    ({ x, z, c, s, w, roof, len }) =>
      `{
    vec2 delta=p-vec2(${x.toFixed(2)},${z.toFixed(2)});
    vec2 axis=vec2(${c.toFixed(7)},${s.toFixed(7)});
    float run=abs(dot(delta,axis));
    if(run>${roof}. && run<${len}. && abs(dot(delta,vec2(-axis.y,axis.x)))<${w.toFixed(2)}) discard;
  }`,
  )
  .join('\n')

export function portals(scene) {
  const b = new Batch()
  const concrete = new T.MeshLambertMaterial()
  for (const t of tunnels) {
    const box = (col, d, y, v, l, h, w) =>
      b.box(col, t.x + t.c * d - t.s * v, y, t.z + t.s * d + t.c * v, l, h, w, t.a, concrete)
    for (let d = -t.len; d < t.len; d += 1) {
      const y = depth(d + 0.5, t)
      box(0x555f6a, d + 0.5, y + 0.085, 0, 1.04, 0.15, t.w * 2 + 0.1)
      box(0xe4cfad, d + 0.5, y + 0.19, 0, 1.04, 0.12, 1.5)
      for (const side of [-1, 1]) {
        if (Math.abs(d) >= t.roof) box(0x9ca69e, d + 0.5, y * 0.5, t.w * side, 1.03, -y + 0.6, 0.53)
        if (Math.abs(d) >= t.roof) box(0xede0c4, d + 0.5, 0.4, t.w * side, 1.03, 0.22, 0.62)
        if (Math.abs(d) % 6 < 2) box(0xf8f2d8, d + 0.5, y + 0.17, t.w * 0.49 * side, 1, 0.04, 0.16)
      }
    }
    for (const side of [-1, 1]) {
      box(0xacb2a7, t.roof * side, -0.43, 0, 1.4, 1.2, t.w * 2 + 0.7)
      box(0xf5ebca, t.roof * side, 0.36, 0, 0.4, 0.32, t.w * 2 + 0.7)
      for (let j = -2; j <= 2; j++) box(0xffcd6b, t.roof * side, -1.05, j * 4, 1, 0.16, 1.7)
    }
  }
  for (let i = -100; i < 100; i += 1) {
    const y = 7.1 * clamp((100 - Math.abs(i + 0.5)) / 82, 0, 1)
    b.box(0x6a7280, 4880 - 0.1 * i, y - 0.38, -1380 + i, 9, 0.99, 1.09, 0.1)
    for (const side of [-1, 1])
      b.box(0xc5cbbc, 4880 - 0.1 * i + 4.4 * side, y + 0.42, -1380 + i, 0.32, 0.82, 1.09, 0.1)
  }
  b.finish(scene)
}
