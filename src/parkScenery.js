import { Path, clamp, generator } from './geometry.js'
import { inside } from './grounds.js'
import { animated } from './nature.js'
import { elevationAt } from './relief.js'
import { object, person } from './figures.js'
import { playArea } from './outdoors.js'

// The mapped lines can be open or shared by several neighbouring habitats.
// Draw each line once and keep a local index for locating the animals.
export function enclosureLines(t, part) {
  const edges = []
  for (const [points, wall] of t.fences || []) {
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [u, v] = points[i]
      const len = Math.hypot(u - x, v - z)
      if (len < 0.12) continue
      const a = Math.atan2(v - z, u - x),
        c = Math.cos(a),
        s = Math.sin(a)
      const n = Math.ceil(len / (wall ? 4.5 : 2.8))
      for (let j = 0; j < n; j++) {
        const d = (len * (j + 0.5)) / n,
          X = x + d * c,
          Z = z + d * s
        const b = part(X, Z).basic
        if (wall) {
          b.box(0x9d8b72, X, 0.79, Z, len / n + 0.04, 1.44, 0.32, a)
          b.box(0x756855, X, 1.57, Z, len / n + 0.05, 0.14, 0.41, a)
        } else {
          b.box(0x625445, x + (c * j * len) / n, 0.98, z + (s * j * len) / n, 0.15, 1.83, 0.15, a)
          for (const y of [0.68, 1.66]) b.box(0x766751, X, y, Z, len / n + 0.03, 0.104, 0.11, a)
        }
      }
      edges.push([x, z, c, s, len])
    }
  }
  return (x, z, r) => {
    const nearby = edges.filter(([u, v, c, s, l]) => Math.abs(u - x) < l + r && Math.abs(v - z) < l + r)
    const ring = t.pens?.find((p) => inside(x, z, p))
    return (u, v, margin) => {
      if (ring && !inside(u, v, ring)) return true
      for (const [a, b, c, s, l] of nearby) {
        const d = clamp((u - a) * c + (v - b) * s, 0, l)
        if ((u - a - d * c) ** 2 + (v - b - d * s) ** 2 < margin * margin) return true
      }
      return false
    }
  }
}

function safariVehicle(b, type, i) {
  const jeep = type === 'safari',
    small = type === 'pedal'
  const l = small ? 2.8 : jeep ? 6.4 : 11,
    w = small ? 1.47 : jeep ? 2.36 : 3.4
  const col = jeep ? 0xb9a069 : [0x206566, 0xa84b2a, 0xe29d23][i % 3]
  const y = jeep ? 1.15 : 0.55
  if (jeep) {
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        b.box(0x262925, end * 2.08, 0.56, side * 1.07, 1.01, 1.03, 0.42)
        b.box(0x867453, end * 2.08, 0.56, side * 1.29, 0.49, 0.5, 0.055)
      }
    b.box(0x304b50, 1.77, 1.63, 0, 1.57, 1.23, 2.1)
    b.box(col, 2.85, 1.2, 0, 0.8, 0.67, 2.22)
  } else {
    b.add('pillar', col, 0, 0.22, 0, l, 0.53, w * 1.09)
    b.add('pillar', 0xfff0d7, 0, 0.46, 0, l + 0.08, 0.13, w * 1.12)
  }
  b.box(col, 0, y - 0.22, 0, l * 0.81, 0.48, w * 0.91)
  const rows = small ? 1 : jeep ? 3 : 6
  for (let j = 0; j < rows; j++) {
    const u = small ? 0 : jeep ? -2.02 + j * 1.06 : (j - 2.5) * 1.31
    b.box(0x74513d, u, y + 0.14, 0, 0.49, 0.24, w * 0.87)
    for (const side of [-1, 1])
      person(
        b,
        u,
        y + 0.28,
        side * w * 0.206,
        i + 2 * j + (side > 0 ? 1 : 0),
        0,
        true,
        j % 3 === 0 && side < 0 ? 0.76 : 1,
      )
  }
  if (small) {
    b.box(0xb78d45, -0.75, 0.79, 0, 0.61, 0.41, 0.83)
    b.box(0x573619, 0.87, 0.74, 0, 0.13, 0.52, 0.11)
  } else {
    for (const u of [-0.35, 0, 0.35])
      for (const side of [-1, 1]) b.box(0x594638, u * l, y + 0.9, side * w * 0.43, 0.08, 1.82, 0.08)
    b.box(0xe4c58c, 0, y + 1.86, 0, l * 0.84, 0.14, w)
    b.add('roof', 0x945938, 0, y + 1.92, 0, w, 0.26, l * 0.84, Math.PI / 2)
  }
}
export function zooAttractions(t, part, models, blocked) {
  for (const [x, z, a] of t.passage || []) {
    const b = part(x, z).basic
    b.box(0x714832, x, 2.52, z, 16.3, 0.34, 4.7, a)
    for (const sign of [-1, 1]) {
      const u = x - sign * 2.23 * Math.sin(a),
        v = z + sign * 2.23 * Math.cos(a)
      for (const d of [-7.8, 0, 7.8])
        b.box(0x67452e, u + d * Math.cos(a), 1.83, v + d * Math.sin(a), 0.28, 3.54, 0.28, a)
      for (const y of [2.92, 3.57]) b.box(0x996c42, u, y, v, 16.25, 0.13, 0.18, a)
      for (let j = 0; j < 7; j++) {
        const d = sign * (8.55 + j * 0.85)
        b.box(0x8c633f, x + d * Math.cos(a), 2.29 - j * 0.32, z + d * Math.sin(a), 0.9, 0.34, 4.32, a)
      }
    }
    person(b, x, 2.7, z, 1, a)
  }
  for (const [x, z, r] of t.zooPlay || []) {
    const b = part(x, z).basic
    playArea(b, x, z, r, models)
    if (r < 6) continue
    for (const side of [1, -1]) {
      const v = z + side * 4.65
      if (blocked(x, v, 3)) continue
      for (const end of [-1, 1]) {
        for (const s of [-1, 1]) b.box(0x715031, x + end * 2.7, 1.64, v + s * 0.67, 0.21, 3.2, 0.21)
        b.box(0xb87939, x + end * 2.7, 1.6, v, 1.43, 0.2, 1.68)
        b.add('cap', 0x376557, x + end * 2.7, 3.61, v, 2, 1.13, 2)
      }
      for (let j = -5; j <= 5; j++) {
        const y = 1.09 + 0.018 * j * j
        b.box(0xc39561, x + j * 0.4, y, v, 0.354, 0.12, 1.24)
        for (const s of [-1, 1]) b.box(0x5d4634, x + j * 0.4, y + 0.7, v + s * 0.59, 0.42, 0.074, 0.08)
      }
      person(b, x, 1.16, v, 4, 0, false, 0.7)
      person(b, x + 1.25, 1.35, v, 2, 0, false, 0.63)
      break
    }
  }
  for (const [type, points] of t.zooRide || []) {
    const path = new Path(points),
      mid = path.at(path.length / 2)
    const shuttle = type === 'safariBoat',
      count = shuttle ? 1 : type === 'pedal' ? 7 : 3
    const model = animated(
      mid.x,
      mid.z,
      (root) => {
        const vehicles = Array.from({ length: count }, (_, i) =>
          object(root, (b) => safariVehicle(b, type, i)),
        )
        return (time) =>
          vehicles.forEach((node, i) => {
            const travel =
              time * (type === 'safari' ? 4.3 : shuttle ? 3.4 : 1.55) + (path.length * (i + 0.22)) / count
            const back = shuttle && travel % (2 * path.length) > path.length
            const d = travel % path.length,
              pos = back ? path.length - d : d
            const p = path.at(pos),
              ahead = path.at(pos + 1.4),
              rear = path.at(pos - 1.4)
            node.position.set(p.x, elevationAt(p.x, p.z) + 0.135, p.z)
            node.rotation.y = (back ? Math.PI : 0) - Math.atan2(ahead.z - rear.z, ahead.x - rear.x)
          })
      },
      1150,
      path.length / 2 + 100,
    )
    model.visitor = true
    models.push(model)
  }
}

// Botanical collections use irregular spacing, separate silhouettes and foliage palettes.
export function botanicalGardens(t, part, blocked) {
  for (const [, pine, ring] of t.gardens || []) {
    const rand = generator(Math.round(ring[0][0] * 751 + ring[0][1]))
    const X = ring.map((p) => p[0]),
      Z = ring.map((p) => p[1])
    const maxX = Math.max(...X),
      maxZ = Math.max(...Z)
    const spacing = pine ? 6.6 : 8.7
    for (let i = Math.min(...X); i < maxX; i += spacing)
      for (let j = Math.min(...Z); j < maxZ; j += spacing) {
        const x = i + (0.19 + rand() * 0.62) * spacing,
          z = j + (0.19 + rand() * 0.62) * spacing
        if (!inside(x, z, ring) || rand() < 0.14 || blocked(x, z, 1.24)) continue
        const b = part(x, z).basic,
          variety = Math.floor(rand() * (pine ? 5 : 9))
        const h = (0.61 + rand() * 0.61) * [13, 23, 11, 15, 12, 11, 9, 10, 12][variety]
        const col = [
          0x658e93, 0x295a49, 0x698762, 0x345d4d, 0x72995a, 0xe2be46, 0xa64237, 0x7d9842, 0x8db450,
        ][variety]
        b.add('pillar', variety === 1 ? 0x874533 : 0x654b36, x, h * 0.39, z, h * 0.045, h * 0.78, h * 0.045)
        if (variety === 2 || variety === 3) {
          // Umbrella pines and layered cedars.
          for (let m = 0; m < 4; m++) {
            const angle = m * 2.4,
              radius = h * (3 - m) * 0.047
            b.add(
              'ball',
              col,
              x + Math.sin(angle) * radius,
              h * (0.9 - (3 - m) * (variety === 2 ? 0.042 : 0.13)),
              z + Math.cos(angle) * radius,
              h * 0.42,
              h * 0.21,
              h * 0.43,
            )
          }
        } else if (variety < 5) {
          for (let m = 0; m < 3; m++)
            b.add(
              'pine',
              col,
              x,
              h * (0.4 + m * 0.19),
              z,
              h * (0.45 - 0.088 * m) * (variety === 1 ? 0.59 : 1),
              0.47 * h,
              h * (0.45 - 0.088 * m) * (variety === 1 ? 0.59 : 1),
            )
        } else {
          b.add('winterCrown', 0xffffff, x, h * 0.68, z, h * 0.67, h * 0.66, h * 0.67, x)
          for (let m = 0; m < 4; m++)
            b.add(
              'leafCluster',
              col,
              x + Math.sin(m * 2.4) * h * 0.153,
              h * (0.61 + rand() * 0.21),
              z + Math.cos(m * 2.4) * h * 0.153,
              h * 0.37,
              h * 0.49,
              h * 0.38,
            )
        }
      }
  }
}
