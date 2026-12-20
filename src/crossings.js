import { clamp, Batch, Path } from './geometry.js'
import * as T from 'three'

// Centre, direction of travel, half width, roof half length and end of approach in metres.
const tunnels = [
  [-472.6, -506.2, 0.683, 5.25, 44, 105, true], // De Nieuwe Poort, open middenbak

  [-338, -393, 0.687, 15, 28, 69], // Stadsring
  [476, -1465, 0.519, 14.4, 26, 84], // Ringweg-Koppel
  [1645, -2785, Math.PI / 2, 12, 19, 83], // Rondweg-Oost
  [2294, -3412, 0.79, 13, 14, 65], // Hanzeboulevard
].map(([x, z, a, w, roof, len, ring]) => ({ x, z, a, w, roof, len, ring, c: Math.cos(a), s: Math.sin(a) }))
const depth = (d, t) => -5.9 * clamp((t.len - Math.abs(d)) / (t.len - t.roof - 7), 0, 1)

export function tunnelZone(x, z, pad = 0) {
  return tunnels.some(
    (t) =>
      Math.abs((x - t.x) * t.c + (z - t.z) * t.s) <= t.len + pad &&
      Math.abs((z - t.z) * t.c - (x - t.x) * t.s) <= t.w + pad,
  )
}
export function tunnelLevel(p) {
  for (const t of tunnels) {
    const x = p.x - t.x,
      z = p.z - t.z
    if (Math.abs(x) > t.len + 20 || Math.abs(z) > t.len + 20) continue
    const d = x * t.c + z * t.s
    if (Math.abs(d) > t.len || Math.abs(z * t.c - x * t.s) > t.w + 1) continue
    const dir = Math.cos(p.angle - t.a)
    if (Math.abs(dir) < 0.76) continue
    p.y = 0.19 + depth(d, t)
    p.pitch = Math.atan2(depth(d + dir * 2, t) - depth(d - dir * 2, t), 4)
    p.underground = Math.abs(d) < t.roof && (!t.ring || Math.abs(d) > 22)
    return p
  }
}
export function streetLevel(p) {
  if (tunnelLevel(p)) return p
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
    ({ x, z, c, s, w, roof, len, ring }) =>
      `{
    vec2 delta=p-vec2(${x.toFixed(2)},${z.toFixed(2)});
    vec2 axis=vec2(${c.toFixed(7)},${s.toFixed(7)});
    float run=abs(dot(delta,axis));
    if((run>${roof}. ${ring ? '||run<22.' : ''}) && run<${len}. && abs(dot(delta,vec2(-axis.y,axis.x)))<${w.toFixed(2)}) discard;
  }`,
  )
  .join('\n')

// The painted map layers don't write depth. Seal the ground around the actual
// openings before drawing below-grade structures and traffic, including at grazing angles.
export function tunnelMask() {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(4400, 4300).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      colorWrite: false,
      depthWrite: true,
      vertexShader:
        'varying vec2 p; void main(){vec4 world=modelMatrix*vec4(position,1.);p=world.xz;gl_Position=projectionMatrix*viewMatrix*world;}',
      fragmentShader: 'varying vec2 p;void main(){' + openings + ' gl_FragColor=vec4(0.);}',
    }),
  )
  mesh.position.set(900, -0.008, -1800)
  mesh.renderOrder = -1
  return mesh
}
function deckStreets(t, roads, b, mat) {
  // Follow the same surveyed road centres on the deck as on the two banks.
  for (const [w, pts] of roads) {
    if (w <= 0 || !pts.some(([x, z]) => Math.abs(x - t.x) < 125 && Math.abs(z - t.z) < 125)) continue
    const path = new Path(pts)
    for (let i = 0; i < path.length; i += 0.8) {
      const q = path.at(i + 0.4),
        dx = q.x - t.x,
        dz = q.z - t.z
      const run = Math.abs(dx * t.c + dz * t.s),
        side = Math.abs(dz * t.c - dx * t.s)
      const cycle = w === 2
      if (cycle && t.ring) {
        if (Math.hypot(dx, dz) > 54) continue
      } else if (
        run > t.roof + 0.5 ||
        side > t.w + (cycle ? 6 : 2.5) ||
        (t.ring && run < 21.5) ||
        Math.abs(Math.cos(q.angle - t.a)) > 0.68
      )
        continue
      b.box(0xe4d2b2, q.x, 0.2, q.z, 1.05, 0.025, w + (cycle ? 0.5 : 1.45), q.angle, mat)
      b.box(
        cycle ? 0xbc674e : w < 7 ? 0x898981 : 0x6a7280,
        q.x,
        cycle ? 0.232 : 0.22,
        q.z,
        1.05,
        0.024,
        w,
        q.angle,
        mat,
      )
    }
  }
}
export function portals(scene, roads = []) {
  scene.add(tunnelMask())
  const b = new Batch()
  const concrete = new T.MeshLambertMaterial()
  for (const t of tunnels) {
    const box = (col, d, y, v, l, h, w) =>
      b.box(col, t.x + t.c * d - t.s * v, y, t.z + t.s * d + t.c * v, l, h, w, t.a, concrete)
    const top = t.ring ? 0x6a7280 : 0x939b95
    for (const side of [-1, 1]) {
      const end = t.roof * side
      const start = t.ring ? 22 * side : 0
      box(top, (start + end) / 2, -0.33, 0, Math.abs(end - start) + 0.05, 1.04, t.w * 2 + 0.25)
      for (const edge of t.ring ? [end, start] : [end]) {
        box(0xacb2a7, edge, -0.54, 0, 1.25, 1.36, t.w * 2 + 0.7)
        box(0xe4ddca, edge, 0.31, 0, 0.33, 0.31, t.w * 2 + 0.7)
        for (let j = -2; j <= 2; j++) box(0xffcd6b, edge, -1.23, j * t.w * 0.32, 0.75, 0.11, 1)
      }
    }
    deckStreets(t, roads, b, concrete)
    // Keep the lane divider on the surveyed carriageway at both ends,
    // including the part where the two directions curve apart.
    const approach = roads
      .filter(([w, p]) => w >= 8 && w <= 9 && p.some(([x, z]) => Math.hypot(x - t.x, z - t.z) < 160))
      .map(([w, p]) => new Path(p))
    const offset = (d, side) => {
      const x = t.x + t.c * d,
        z = t.z + t.s * d
      let nearest = Infinity,
        best = side * (t.x === 476 ? 5 : t.w * 0.49)
      for (const path of approach) {
        const { distance, error } = path.project(x + best * -t.s, z + best * t.c)
        const p = path.at(distance)
        const v = (p.z - z) * t.c - (p.x - x) * t.s
        if (error < nearest && error < 5 && v * side > 1 && Math.abs(Math.cos(p.angle - t.a)) > 0.88) {
          nearest = error
          best = clamp(Math.abs(v), 3.7, t.w - 3.3) * side
        }
      }
      return best
    }
    if (!t.ring)
      for (const path of approach)
        for (let d = 0; d < path.length; d += 2) {
          const q = path.at(d + 1),
            run = Math.abs((q.x - t.x) * t.c + (q.z - t.z) * t.s)
          if (
            run < t.len ||
            run > t.len + 58 ||
            Math.abs((q.z - t.z) * t.c - (q.x - t.x) * t.s) > t.w + 4 ||
            Math.abs(Math.cos(q.angle - t.a)) < 0.88
          )
            continue
          if (Math.floor(run) % 6 < 2) b.box(0xf8f2d8, q.x, 0.181, q.z, 2, 0.021, 0.16, q.angle, concrete)
        }
    for (let d = -t.len; d < t.len; d++) {
      const lo = depth(d, t),
        hi = depth(d + 1, t),
        y = (lo + hi) / 2
      const slab = (col, level, offset, h, w) =>
        b.box(
          col,
          t.x + t.c * (d + 0.5) - t.s * offset,
          y + level,
          t.z + t.s * (d + 0.5) + t.c * offset,
          Math.hypot(1, hi - lo) + 0.012,
          h,
          w,
          t.a,
          concrete,
          Math.atan(hi - lo),
        )
      slab(0x6a7280, 0.075, 0, 0.15, t.w * 2 + 0.08)
      slab(0xdacdb4, 0.2, 0, 0.105, t.ring ? 0.32 : 1.28)
      if (t.x === -338) {
        slab(0xb5634b, 0.17, -12.1, 0.035, 3.8)
        slab(0xc9baa1, 0.21, -14.35, 0.15, 1.3)
        for (const v of [-10, 9]) slab(0xbbbdb3, 0.285, v, 0.29, 0.45)
        if (Math.abs(d) < t.roof) for (const v of [-10, 9]) box(0xa6ada8, d + 0.5, -3.18, v, 1.01, 5.25, 0.42)
      }
      for (const side of [-1, 1]) {
        // Close the sides even below the bridge, including the open central trench.
        box(0x9ca69e, d + 0.5, y * 0.5 - 0.18, t.w * side, 1.018, -y + 0.54, 0.52)
        const run = Math.abs(d + 0.5)
        if (run >= t.roof || (t.ring && run < 22)) box(0xebe0c9, d + 0.5, 0.39, t.w * side, 1.015, 0.24, 0.63)
        slab(0xfaf3d9, 0.165, (t.w - 0.58) * side, 0.02, 0.13)
        if (t.x === 476) {
          slab(0xbb664d, 0.174, side * 12.02, 0.04, 3.35)
          slab(0xdacdb4, 0.24, side * 10.08, 0.19, 0.52)
        }
        if (!t.ring && Math.abs(d) % 6 < 2) slab(0xf8f2d8, 0.165, offset(d + 0.5, side), 0.02, 0.16)
      }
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

// OSM tunnel portals. Interpolate the outside edges of the curved A4 tubes
// together with the parallel bus, cycle and local traffic tubes.
const tubes = [
  [-18340, -43281, -43155],
  [-18250, -43339, -43200],
  [-18160, -43395, -43258],
  [-18065, -43447, -43309],
  [-17975, -43493, -43354],
  [-17890, -43520, -43389],
  [-17850, -43540, -43403],
  [-17788, -43559, -43430],
]
export function schipholTunnel(x, z, angle) {
  if (x < -44763 || x > -43150 || z < -18682 || z > -17788) return false
  if (x < -44700)
    return z < -18533 && Math.abs(x + 44730 + (z + 18682) * 0.089) < 19 && Math.abs(Math.sin(angle)) > 0.7
  if (x < -43560 || z < -18340 || Math.abs(Math.sin(angle)) < 0.65 || Math.abs(Math.cos(angle + 1.1)) < 0.86)
    return false
  for (let i = 1; i < tubes.length; i++) {
    const [v, l, r] = tubes[i],
      [u, a, b] = tubes[i - 1]
    if (z <= v) {
      const f = (z - u) / (v - u)
      return x >= a + (l - a) * f && x <= b + (r - b) * f
    }
  }
  return false
}
