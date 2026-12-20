import * as T from 'three'
import { local } from './figures.js'
import { inside } from './grounds.js'
import { detailData } from './detailData.js'
import { clamp } from './geometry.js'

function houseboat(batch, [x, z, l, w, a]) {
  const f = local(batch, x, 0, z, a),
    i = Math.abs(Math.round(x + z))
  const paint = [0xf1eddc, 0x69979c, 0xb05d43, 0x53756b, 0xddd4bc][i % 5]
  const beam = Math.min(7, w),
    length = l * 0.8
  f(0x364754, 0, 0.32, 0, l, 0.69, beam)
  f(0xe9e0c8, 0, 0.68, 0, l + 0.12, 0.14, beam + 0.12)
  f(paint, -l * 0.045, 1.94, 0, length, 2.44, beam * 0.88)
  f(0x354956, -l * 0.045, 3.23, 0, length + 0.4, 0.19, beam * 0.94)
  const n = Math.max(2, Math.floor(length / 2.5))
  for (const s of [-1, 1]) {
    for (let j = 0; j < n; j++) {
      const u = length * ((j + 0.5) / n - 0.5) - l * 0.045
      f(0xf7eed3, u, 2.1, s * beam * 0.447, (length / n) * 0.79, 1.39, 0.12)
      f(0x396177, u, 2.1, s * beam * 0.448, (length / n) * 0.71, 1.21, 0.17)
    }
    f(0x444c4e, l * 0.423, 1.5, s * beam * 0.46, l * 0.137, 0.07, 0.07)
    for (const u of [0.37, 0.48]) f(0x444c4e, l * u, 1.1, s * beam * 0.46, 0.07, 0.85, 0.07)
    for (const u of [-0.38, 0.26])
      f(0x2a343a, l * u, 0.68, s * (beam / 2 + 0.1), 0.29, 0.71, 0.24, 0, 0, 'pillar')
  }
  f(0x354f60, l * 0.36, 1.8, 0, 0.14, 2, Math.min(1.05, beam * 0.48))
  if (i % 3) f(0x334651, -l * 0.31, 3.66, 0, 0.29, 1.12, 0.29, 0, 0, 'pillar')
}
// Use actual rings, including inner facades. A bounding rectangle would close the courtyards.
function complex(part, [kind, ...rings]) {
  const office = kind === 'pggm',
    jail = kind === 'wolvenplein',
    farm = ['farm', 'homestead'].includes(kind)
  const height = office ? 16 : jail ? 10.3 : farm ? 3.5 : 11
  const [x, z] = rings[0][0],
    tile = part(x, z),
    b = tile.basic
  const shape = rings.map((r) => r.slice(0, -1).map(([x, z]) => new T.Vector2(x, z)))
  const faces = T.ShapeUtils.triangulateShape(shape[0], shape.slice(1)),
    vertices = [],
    all = shape.flat()
  for (const tri of faces)
    for (const j of tri) {
      const p = all[j]
      vertices.push(p.x, height, p.y)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.computeVertexNormals()
  const roof = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({
      color: jail ? 0x4a5560 : office ? 0x78838b : farm ? 0x596571 : 0xc2c7c8,
      side: T.DoubleSide,
    }),
  )
  roof.receiveShadow = true
  tile.group.add(roof)
  for (const ring of rings)
    for (let i = 1; i < ring.length; i++) {
      const [x, z] = ring[i - 1],
        [u, v] = ring[i],
        len = Math.hypot(u - x, v - z)
      if (len < 0.1) continue
      const f = local(b, (x + u) / 2, 0, (z + v) / 2, Math.atan2(v - z, u - x))
      f(
        office ? 0xcfc5ae : jail ? 0x905043 : farm ? 0x874432 : 0x82919c,
        0,
        height / 2,
        0,
        len + 0.16,
        height,
        0.36,
      )
      f(0xd7d5c7, 0, height, 0, len + 0.25, 0.32, 0.6)
      if (office || jail) {
        for (let j = 0; j < (office ? 4 : 3); j++) {
          if (len < 2) continue
          f(0x436276, 0, 2 + j * (office ? 3.9 : 3.24), 0, len - 0.5, office ? 2.16 : 1.55, 0.4)
        }
        for (let j = 0; j < len; j += office ? 3.7 : 2.5)
          f(jail ? 0x945447 : 0xe6ded0, j - len / 2, height / 2, 0, jail ? 1.32 : 0.28, height, 0.56)
      } else if (len > 12) {
        const count = Math.floor(len / (farm ? 6 : 9))
        for (let j = 0; j < count; j++) {
          const u = ((j + 0.5) / count - 0.5) * len
          if ((len > 54 && j % 3 !== 0) || (farm && j === 0)) {
            f(0x374852, u, farm ? 1.54 : 2.34, 0, 4.2, farm ? 3 : 4.7, 0.58)
            f(0x627075, u, farm ? 1.49 : 2.24, 0, 3.6, farm ? 2.93 : 4.29, 0.63)
          } else f(0x3e6069, u, height * 0.74, 0, Math.min(6, len / count - 0.7), height * 0.16, 0.41)
        }
      }
    }
  if (office || kind === 'hall') {
    let count = 0
    for (const tri of faces) {
      const ps = tri.map((i) => all[i])
      const cx = (ps[0].x + ps[1].x + ps[2].x) / 3,
        cz = (ps[0].y + ps[1].y + ps[2].y) / 3
      if (
        ![
          [cx - 4, cz - 3],
          [cx + 4, cz - 3],
          [cx + 4, cz + 3],
          [cx - 4, cz + 3],
        ].every(([u, v]) => inside(u, v, rings[0]) && !rings.slice(1).some((r) => inside(u, v, r)))
      )
        continue
      const f = local(b, cx, height, cz)
      f(0xb9c4c0, 0, 0.95, 0, 6.6, 1.9, 4.3)
      for (const i of [-1, 1]) f(0x46525b, i * 1.6, 2, 0, 2.1, 0.19, 2.1, 0, 0, 'pillar')
      if (++count >= 5) break
    }
  }
  if (farm) {
    // Green corrugated gable roofs span the long axis of each farm building.
    let edge = 0,
      a = 0
    for (let i = 1; i < rings[0].length; i++) {
      const [u, v] = rings[0][i - 1],
        [p, q] = rings[0][i],
        d = Math.hypot(p - u, q - v)
      if (d > edge) {
        edge = d
        a = Math.atan2(q - v, p - u)
      }
    }
    const c = Math.cos(a),
      s = Math.sin(a),
      us = rings[0].map(([x, z]) => c * x + s * z),
      vs = rings[0].map(([x, z]) => c * z - s * x)
    const l = Math.max(...us) - Math.min(...us),
      w = Math.max(...vs) - Math.min(...vs)
    const u = Math.min(...us) + l / 2,
      v = Math.min(...vs) + w / 2
    const f = local(b, c * u - s * v, height, s * u + c * v, a + Math.PI / 2)
    const rise = Math.min(3.2, w * 0.24)
    for (const k of [-1, 1])
      f(
        kind === 'homestead' ? 0x9d5037 : 0x475456,
        (w * k) / 4,
        rise / 2,
        0,
        Math.hypot(w / 2, rise) + 0.5,
        0.24,
        l + 0.3,
        0,
        -k * Math.atan2(rise, w / 2),
      )
  }
}
export function surveyedDetails(key, part, blocks, skip, localData) {
  const d = detailData(key)
  const hides = d.hide || [],
    boats = d.boat || [],
    tanks = d.tank || [],
    complexes = d.complex || []
  const farm = new Set(localData.b || [])
  if (d.barn || boats.length || hides.length || complexes.length || tanks.length)
    for (const [id, [x, z, w, l]] of blocks.entries()) {
      if (
        hides.some(
          ([u, v, r]) =>
            Math.hypot(x - u, z - v) < (Math.max(w, l) > 16 && Math.min(w, l) <= 7 ? 3.5 : 1.9) ||
            inside(x, z, r),
        ) ||
        boats.some(
          ([u, v, a, b]) => w * l < a * b * 2.7 && Math.hypot(x - u, z - v) < Math.max(1.5, a * 0.14),
        ) ||
        tanks.some(([u, v, a]) => Math.hypot(x - u, z - v) < 1.8 && Math.max(l, w) < a * 1.65) ||
        complexes.some(
          ([kind, ring, ...holes]) =>
            (inside(x, z, ring) || (kind === 'homestead' && Math.hypot(x + 5810.5, z - 15218.5) < 2)) &&
            !holes.some((p) => inside(x, z, p)),
        )
      )
        skip.add(id)
      else if (d.barn?.some(([u, v]) => Math.hypot(x - u, z - v) < 2.5)) farm.add(id)
    }
  localData.b = [...farm]
  for (const row of boats) houseboat(part(...row).basic, row)
  for (const row of complexes) complex(part, row)
  for (const [x, z, dia] of tanks) {
    const b = part(x, z).basic,
      h = clamp(dia * 0.89, 6, 25)
    b.add('pillar', 0xc4caca, x, h / 2, z, dia, h, dia)
    for (const level of [0.09, 0.86, 1])
      b.add('pillar', 0x819295, x, h * level, z, dia + 0.18, 0.22, dia + 0.18)
    b.add('pillar', 0xe8e5d6, x, h + 0.13, z, dia * 0.955, 0.23, dia * 0.955)
    b.box(0x687d80, x + dia * 0.5, h / 2, z, 0.33, h + 0.8, 0.58)
  }
  for (const ring of d.wall || [])
    for (let i = 1; i < ring.length; i++) {
      const [x, z] = ring[i - 1],
        [u, v] = ring[i],
        l = Math.hypot(u - x, v - z)
      if (l < 0.2) continue
      const f = local(part(x, z).basic, (x + u) / 2, 0, (z + v) / 2, Math.atan2(v - z, u - x))
      f(0x935c4a, 0, 0.55, 0, l + 0.06, 0.98, 0.4)
      f(0xd4c4a9, 0, 1.08, 0, l + 0.14, 0.12, 0.47)
    }
}

// The Zeist canopy is on the south side. Project its roof towards the motorway.
export function noiseScreens(key, part) {
  for (const [x, z, u, v, h] of detailData(key).screen || []) {
    const len = Math.hypot(u - x, v - z)
    if (len < 0.1) continue
    const n = Math.ceil(len / (h ? 11 : 6))
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        X = x + (u - x) * t,
        Z = z + (v - z) * t,
        l = len / n
      const f = local(part(X, Z).basic, X, 0, Z, Math.atan2(v - z, u - x))
      if (h) {
        f(0x758986, 0, h * 0.5, 0, l + 0.14, h, 0.24)
        f(0x95afb2, 0, h * 0.84, 0, l, 0.27 * h, 0.27)
        f(0x485962, -l / 2, h * 0.5, 0, 0.17, h + 0.18, 0.41)
        f(0xb7c1bc, 0, h, 0, l + 0.1, 0.12, 0.32)
      } else {
        f(0x949e96, 0, 2.4, 0, l + 0.24, 5.6, 0.64)
        const rib = local(part(X, Z).basic, X, 0, Z, Math.atan2(v - z, u - x) - Math.PI / 2)
        for (const [a, b, y, Y] of [
          [0, 2.7, 5, 7.8],
          [2.7, 7.6, 7.8, 8.52],
          [7.6, 11.1, 8.52, 8.34],
        ]) {
          const angle = Math.atan2(Y - y, b - a),
            w = Math.hypot(Y - y, b - a)
          rib(0xa6c0be, (a + b) / 2, (y + Y) / 2, 0, w + 0.08, 0.17, l + 0.16, 0, angle)
          rib(0x455b61, (a + b) / 2, (y + Y) / 2, -l / 2, w + 0.1, 0.43, 0.22, 0, angle)
        }
        f(0x43575c, 0, 8.35, -11.08, l + 0.14, 0.37, 0.31)
      }
    }
  }
}
export function waterCourses(key, rows) {
  const p = detailData(key).flume?.[0]
  if (!p || !rows) return rows
  const keep = rows.filter(
    ([k, x, z, name]) =>
      !(name === 'Crazy River' || (k === 'river_rafting' && Math.hypot(x - 25837, z + 32101) < 3)),
  )
  return [...keep, ['log_flume', 25837, -32101, 'Crazy River', 0, p]]
}
