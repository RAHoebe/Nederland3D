import { Group } from 'three'
import { stationLot } from './emplacement.js'
import { inside } from './grounds.js'
import { Batch, Path } from './geometry.js'

// The war-damaged church remained a landmark in the otherwise cleared
// centre. Dimensions, damaged wall tops and scaffolding are schematic.
// Source: https://laurenskerk.nl/historie/
function laurenskerk(b, year) {
  const x = -61693,
    z = 25865,
    a = -0.29,
    c = Math.cos(a),
    s = Math.sin(a)
  const stone = 0xb6a48a,
    brick = 0x9d694f,
    slate = 0x445462,
    dark = 0x3a3936,
    pale = 0xd9cdb5
  const burnt = year >= 1940
  function box(col, u, y, v, w, h, d) {
    b.box(col, x + c * u - s * v, y, z + s * u + c * v, w, h, d, a)
  }
  box(0xc5b597, 0, 0.12, 0, 105, 0.24, 47)
  // Western tower and belfry. The upper stonework survived in part.
  const height = burnt && year < 1952 ? 57 : 64
  box(stone, -38, height / 2, 0, 15, height, 15)
  for (const y of [2, 22, 39, height - 1]) box(pale, -38, y, 0, 16, 0.91, 16)
  for (const sign of [-1, 1]) {
    for (const i of [-1, 1]) {
      box(brick, -38 + 7 * i, height / 2, 7 * sign, 2, height + 1, 2)
      box(pale, -38 + 7 * i, height + 1, 7 * sign, 2.4, 0.74, 2.4)
    }
    for (const t of [-4, 0, 4]) {
      box(dark, -38 + t, 49, 7.53 * sign, 2, 12, 0.3)
      box(dark, -38 + 7.53 * sign, 49, t, 0.3, 12, 2)
    }
    for (const y of [12, 31]) {
      box(slate, -38, y, sign * 7.52, 4, 10, 0.4)
      box(slate, -38 + 7.52 * sign, y, 0, 0.4, 10, 4)
    }
  }
  if (!burnt) b.add('cap', slate, x - 38 * c, height + 1.6, z - 38 * s, 14, 3, 14, a)
  else box(dark, -38, height + 0.07, 0, 13, 0.24, 13)
  // Nave, aisles, buttresses and transept. Leave the ruins open to the sky.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const u = i * 8 - 26,
        h = burnt ? 9 + ((i * 7 + side + 2) % 6) : 15
      box(brick, u, h / 2, side * 16, 8, h, 1.1)
      box(stone, u - 3.6, h * 0.51, side * 16, 1.22, h * 1.04, 3.8)
      box(burnt ? dark : slate, u, h * 0.58, side * 16.58, 4.3, h * 0.61, 0.25)
      box(pale, u, h * 0.58, side * 16.8, 0.33, h * 0.65, 0.24)
      if (!burnt) {
        box(stone, u, 12, side * 9, 8, 24, 0.9)
        box(slate, u, 20, side * 9.5, 4.4, 6, 0.22)
      }
    }
    box(stone, 49, 7, side * 8, 1, 14, 16)
    box(brick, 9, 10, side * 24, 18, 20, 1.7)
    box(dark, 9, 12, side * 24.9, 10, 13, 0.4)
    for (const u of [6, 9, 12]) box(pale, u, 12, side * 25.2, 0.51, 13, 0.4)
  }
  if (!burnt) {
    b.add('roof', slate, x + 10 * c, 23.9, z + 10 * s, 20, 10, 81, a + Math.PI / 2)
    for (const side of [-1, 1])
      b.add(
        'roof',
        slate,
        x + 10 * c - side * 12 * s,
        14.9,
        z + 10 * s + side * 12 * c,
        10,
        6,
        81,
        a + Math.PI / 2,
      )
  }
  if (!burnt || year >= 1959) b.add('roof', slate, x + 9 * c, 20, z + 9 * s, 20, 13, 51, a)
  if (burnt && year >= 1952)
    for (const side of [-1, 1]) {
      for (let j = 0; j < 7; j++) box(0x805b3d, j * 3, 11, side * 26, 0.36, 22, 0.36)
      for (let j = 1; j <= 6; j++) box(0x9c7951, 9, j * 3.4, side * 26, 20, 0.36, 1.25)
    }
}

// HGN identifies historic urban fabric, not individual houses. Place small
// frontages along surviving streets, only in gaps between dated structures.
export function formerFrontages(era, tx, tz, blocks, city, features, rings, obstructs, part) {
  if (era.year >= 1982 || (!era.towns && !era.centre)) return
  if (era.centre && tx === -62 && tz === 25) laurenskerk(part(-61693, 25865).basic, era.year)
  const points = []
  for (let i = 0; i < era.towns?.length; i += 2) {
    points.push([era.towns[i], era.towns[i + 1]])
  }
  const done = new Map()
  function covered(x, z, r, put = false) {
    const u = Math.floor(x / 20),
      v = Math.floor(z / 20)
    if (put) {
      const size = Math.ceil((r + 6) / 20)
      for (let i = u - size; i <= u + size; i++)
        for (let j = v - size; j <= v + size; j++) {
          const key = i * 100000 + j
          if (!done.has(key)) done.set(key, [])
          done.get(key).push([x, z, r])
        }
      return
    }
    return done.get(u * 100000 + v)?.some(([a, b, d]) => (x - a) ** 2 + (z - b) ** 2 < (r + d) ** 2)
  }
  for (const [i, [x, z, w, d]] of blocks.entries())
    if (!era.future(i)) covered(tx * 1000 + x, tz * 1000 + z, Math.hypot(w, d) * 0.51, true)
  for (const [, x, z, w, d] of city?.houses || []) covered(x, z, Math.hypot(w, d) * 0.51, true)
  const built = (x, z) => {
    const a = Math.round(x) - tx * 1000,
      b = Math.round(z) - tz * 1000
    // Nearby cells are spaced at 50 m but rotated with respect to the scene.
    return points.some(([u, v]) => (u - a) ** 2 + (v - b) ** 2 < 32 ** 2)
  }
  const roads = features.filter(([k]) => k >= 22 && k <= 32)
  if (city) for (const [width, path] of city.roads) if (width >= 4) roads.push([30, path])
  const paths = roads.map(([kind, path]) => {
    const xs = path.map((p) => p[0]),
      zs = path.map((p) => p[1])
    const r = kind <= 26 ? 8.8 : 7.5
    return {
      kind,
      route: new Path(path),
      r,
      minX: Math.min(...xs) - r,
      maxX: Math.max(...xs) + r,
      minZ: Math.min(...zs) - r,
      maxZ: Math.max(...zs) + r,
    }
  })
  const crossesRoad = (x, z) =>
    paths.some(
      (p) => x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ && p.route.project(x, z).error < p.r,
    )
  for (const { kind, route } of paths) {
    for (let d = 5; d < route.length - 3; d += 8.2) {
      const { x: u, z: v, angle: a } = route.at(d),
        c = Math.cos(a),
        s = Math.sin(a)
      for (const sign of [-1, 1]) {
        const margin = sign * (kind <= 26 ? 13 : 10.4),
          x = u - s * margin,
          z = v + c * margin
        if (Math.floor(x / 1000) !== tx || Math.floor(z / 1000) !== tz) continue
        const rot = era.year < 1960 && era.centre?.(x, z)
        if (rot && era.churchyard(x, z, 6)) continue
        if (era.site?.(x, z) || era.hamersveld?.(x, z) || era.settled?.(x, z) === false) continue
        if (!rot && !built(x, z)) continue
        const seed = Math.abs(Math.round(x * 193 + z * 313))
        if (!rot && (seed % 60 < Math.max(0, era.year - 1922) || era.cleared(x, z))) continue
        if (
          era.flooded(x, z) ||
          stationLot(x, z, 7, 9, 6, era.year) ||
          covered(x, z, 4) ||
          obstructs(x, z, 4.1) ||
          crossesRoad(x, z) ||
          rings.some(([p, ...holes]) => inside(x, z, p) && !holes.some((h) => inside(x, z, h)))
        )
          continue
        covered(x, z, 4, true)
        const tile = part(x, z),
          b = tile.basic
        const clay = [0xa95240, 0x985446, 0xb97756, 0x805449, 0xbc8668, 0xc0ad8e, 0x854639][seed % 7]
        if (rot && era.year < 1940 && seed % 4 === 0) {
          // Tree in an otherwise vacant inner yard.
          const px = x - s * sign * 10,
            pz = z + c * sign * 10
          if (
            !covered(px, pz, 3) &&
            !crossesRoad(px, pz) &&
            !obstructs(px, pz, 3) &&
            !era.churchyard(px, pz, 2) &&
            !rings.some(([ring]) => inside(px, pz, ring))
          ) {
            b.box(0x875338, px, 2, pz, 0.53, 4, 0.53)
            b.add('crown', seed % 3 ? 0x587442 : 0x77904a, px, 5.75, pz, 6, 6 + (seed % 5), 6)
            covered(px, pz, 2, true)
          }
        }
        if (rot && era.year >= 1940) {
          // Blocks were cleared after the bombing. Keep the surviving
          // building records and leave plots open during reconstruction.
          if (era.year < 1942 && seed % 3)
            for (let k = 0; k < 4; k++)
              b.box(
                k % 2 ? clay : 0x9a8b7b,
                x + (k - 2) * 1.3,
                0.36,
                z + Math.sin(k * seed) * 1.8,
                2.4,
                0.4 + (seed % 9) * 0.13,
                2.5,
                a + k,
              )
          if (era.year >= 1946 && era.year < 1954 && seed % 9 === 0) {
            // Short stretches of rebuilding, kept clear of dated buildings.
            const h = 1.5 + (seed % 5)
            b.box(clay, x, h / 2, z, 7.6, h, 7.7, a)
            for (const r of [-3, 0, 3])
              for (const q of [-4, 4])
                b.box(0x7d6146, x + c * r - s * q, h * 0.5 + 1, z + s * r + c * q, 0.15, h + 2, 0.15, a)
            for (const level of [h * 0.5, h + 0.3]) b.box(0xb49571, x, level, z, 8, 0.13, 8.35, a)
            b.box(0xa36751, x + c * 2, h + 1, z + s * 2, 1.3, 1.3, 2, a)
          }
          continue
        }
        const floors = rot ? 2 + (seed % 3) : 2 + (seed % 2),
          h = 3 * floors + 0.5
        b.box(clay, x, h / 2, z, 7.88, h, 8.5, a)
        b.add('roof', seed % 3 ? 0xab533c : 0x4c535e, x, h, z, 8.13, 2.56, 8.93, a)
        b.box(0xede0c5, x, h - 0.1, z, 8, 0.27, 8.71, a)
        b.box(0x743f32, x + c * 2.7, h + 1.6, z + s * 2.7, 0.67, 2.45, 0.71, a)
        for (let i = 0; i < floors; i++) {
          for (let j = -1; j <= 1; j++) {
            const along = j * 2.3,
              door = i === 0 && j === 1
            const px = x + c * along,
              pz = z + s * along
            b.box(
              door ? 0x254338 : 0x385263,
              px,
              door ? 1.24 : 1.75 + i * 3,
              pz,
              1.36,
              door ? 2.45 : 1.92,
              8.61,
              a,
            )
            b.box(0xf0dfbb, px, 2.78 + i * 3, pz, 1.68, 0.17, 8.78, a)
          }
        }
      }
    }
  }
}

export function historicFerries(era, wildlife) {
  if (era.year >= 1960) return
  for (const pts of era.ferries || []) {
    const route = new Path(pts)
    if (route.length < 20 || pts.some(([x, z]) => era.flooded(x, z))) continue
    const boat = new Group(),
      batch = new Batch()
    for (const [y, h, w, d, col] of [
      [0.42, 0.78, 11, 4.7, 0x284647],
      [0.89, 0.2, 11.3, 4.8, 0x92644a],
      [1.73, 1.62, 3.8, 3, 0xe2cb98],
      [2.12, 0.65, 3.89, 3.11, 0x3e555a],
      [2.66, 0.25, 4.23, 3.45, 0x384442],
    ])
      batch.box(col, 0, y, 0, w, h, d)
    batch.box(0x452e22, -2.62, 2.14, 0, 0.68, 2.3, 0.68)
    batch.finish(boat)
    wildlife.push({
      group: boat,
      pont: true,
      update(view, clock) {
        const p = route.at((0.5 + 0.4 * Math.sin((clock * 3) / route.length)) * route.length)
        boat.position.set(p.x, 0.12, p.z)
        boat.rotation.y = -p.angle
        boat.visible = Math.hypot(view.x - p.x, view.z - p.z) < 2100
      },
    })
  }
}
