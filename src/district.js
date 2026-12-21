import { padelCourt } from './padel.js'
import { landscapeMaterial } from './seasons.js'
import { schoolGround } from './schoolplein.js'
import { legacyPlay } from './tuinspel.js'
import { decorated, gardenTree } from './kerst.js'
import { facadeLevels } from './facades.js'
import { loadingBays } from './industry.js'
import { syntheticSurface, turf, finishPitch, handGoal, rugbyGoal, goalNet } from './sport.js'
import { local } from './figures.js'
import * as T from 'three'
import { Batch, generator, painted, Path, windowGlass } from './geometry.js'
import { historicMaterial, officeMaterial } from './facades.js'

// One ring per building. All roofs share a buffer. Each outside segment has a
// facade in its own local frame, including the walls around recessed entrances.
export function cityBlocks(scene, data, getTile) {
  const roofs = new Map(),
    color = new T.Color(),
    used = new Set()
  for (const [id, ring, name, material, levels] of data.footprints) {
    const [x, z, , , , height] = data.blocks[id]
    const h = name === 'Eemhuis' ? height - 8 : height
    const tile = getTile(x, z),
      b = tile.basic
    if (!roofs.has(tile)) roofs.set(tile, { vertices: [], colors: [] })
    const { vertices, colors } = roofs.get(tile)
    const points = ring.map(([a, c]) => new T.Vector2(a, c))
    const faces = T.ShapeUtils.triangulateShape(points, [])
    if (!faces.length) continue
    used.add(id)
    const random = generator(id * 831 + 55)
    const industrial = /fabriek|loods|werkplaats/i.test(name)
    const glass = material === 'glass' || material === 'metal' || (!material && h > 17 && random() < 0.51)
    const plant = name === 'Fabriek'
    const wall = plant
      ? [0xb3b6b0, 0x929c9c, 0x839091, 0x965b47][id % 4]
      : name === 'Eemhuis'
        ? 0x795040
        : glass
          ? 0x578395
          : industrial
            ? 0xa35a42
            : [0xb16547, 0x964936, 0xe2c69a, 0xc17b60, 0xe1d6c6][id % 5]
    const fort = name === 'Kazemat'
    const roof = fort
      ? 0x78944c
      : name === 'Historisch'
        ? 0x524d4a
        : glass
          ? 0x8c9ca3
          : industrial
            ? 0x647881
            : 0x7d8184
    color.setHex(roof)
    let room = 0,
      rooftop
    for (const f of faces) {
      const [a, c, d] = f.map((k) => points[k])
      const r = Math.min(a.distanceTo(c), a.distanceTo(d), c.distanceTo(d))
      if (r > room) {
        room = r
        rooftop = [(a.x + c.x + d.x) / 3, (a.y + c.y + d.y) / 3]
      }
      for (const i of [f[2], f[1], f[0]]) {
        vertices.push(points[i].x, h + 0.07, points[i].y)
        colors.push(color.r, color.g, color.b)
      }
    }
    const clockwise = T.ShapeUtils.isClockWise(points)
    let longest = 0,
      door
    for (let i = 0; i < points.length; i++) {
      const a = points[i],
        c = points[(i + 1) % points.length],
        len = a.distanceTo(c)
      if (len < 0.08) continue
      const angle = Math.atan2(c.y - a.y, c.x - a.x)
      const u = (a.x + c.x) / 2,
        v = (a.y + c.y) / 2
      if (fort) {
        const face = angle + (clockwise ? 0 : Math.PI)
        const f = local(b, u, 0, v, face)
        f(0x858679, 0, h * 0.5, 0, len + 0.16, h, 0.44)
        f(0x78944c, 0, h - 0.06, 0, len + 0.25, 0.32, 0.6)
        if (len < 5) continue
        const earth = Math.sin(face) < -0.2
        if (earth) {
          for (let j = 0; j < 5; j++)
            f(
              0x749445,
              0,
              (h - 0.32) * 0.5 * (1 - j / 5),
              0.44 + j * 0.62,
              len + 0.24,
              (h - 0.32) * (1 - j / 5),
              0.73,
            )
        } else {
          const n = Math.max(1, Math.floor(len / 4.7))
          for (let i = 0; i < n; i++) {
            const t = len * ((i + 0.5) / n - 0.5)
            f(0xb8b4a1, t, h * 0.43, 0.24, 2.12, h * 0.8, 0.18)
            f(0x34433e, t, h * 0.4, 0.36, 1.67, h * 0.72, 0.14)
            f(0x64795e, t, h * 0.32, 0.46, 1.54, h * 0.56, 0.09)
            f(0xada88e, t, h * 0.83, 0.45, 2.54, 0.21, 0.56)
          }
        }
        continue
      }
      b.box(
        wall,
        u,
        h / 2,
        v,
        len + 0.08,
        h,
        0.21,
        angle,
        !plant && len > 2.65
          ? facadeLevels(name === 'Historisch' ? historicMaterial : officeMaterial, levels)
          : undefined,
      )
      b.box(industrial ? 0x465964 : 0xd9d3bf, u, h + 0.15, v, len + 0.19, 0.29, 0.34, angle)
      if (len > longest) {
        longest = len
        door = [u, v, angle + (clockwise ? 0 : Math.PI)]
      }
      if (len > 6 && (industrial || name === 'Eemhuis')) {
        const n = Math.max(2, Math.round(len / (industrial ? 5 : 7)))
        for (let j = 0; j < n; j++) {
          const f = (j + 0.5) / n
          b.box(
            plant ? 0x626e76 : industrial ? 0x854633 : 0xd5c4a0,
            a.x + (c.x - a.x) * f,
            h / 2,
            a.y + (c.y - a.y) * f,
            0.36,
            h,
            0.53,
            angle,
          )
        }
      }
    }
    if (fort) continue
    if (plant && longest > 8) {
      loadingBays(b, ...door, longest, h, [0x933f2f, 0x325363, 0x296957][id % 3])
      for (const f of faces) {
        const [a, c, d] = f.map((k) => points[k])
        const r =
          Math.abs((c.x - a.x) * (d.y - a.y) - (d.x - a.x) * (c.y - a.y)) /
          (a.distanceTo(c) + c.distanceTo(d) + d.distanceTo(a))
        if (r < 3) continue
        const X = (a.x + c.x + d.x) / 3,
          Z = (a.y + c.y + d.y) / 3
        b.box(0xc2d0d2, X, h + 0.42, Z, Math.min(r, 14), 0.65, Math.min(r * 0.32, 3.2), door[2])
      }
    } else if (longest > 6) b.add('entree', 0xffffff, door[0], 0.1, door[1], 1.22, 1, 1.22, door[2], painted)
    if (name === 'Historisch') {
      if (door) {
        const [u, v, a] = door
        const n = Math.max(1, Math.floor(longest / 6.4))
        for (let i = 0; i < n; i++) {
          const off = ((i + 0.5 - n * 0.5) * longest) / n,
            side = longest / n
          const x = u + Math.cos(a) * off,
            z = v + Math.sin(a) * off
          const depth = Math.min(9, room)
          b.add(
            'roof',
            i % 3 === 0 ? 0x4c5568 : 0xa35239,
            x + Math.sin(a) * depth * 0.5,
            h,
            z - Math.cos(a) * depth * 0.5,
            side,
            2.4,
            depth,
            a,
          )
          b.box(0xdac6a7, x, h + 0.19, z, side, 0.46, 0.54, a)
          b.box(wall, x, h + 1.12, z, side * 0.54, 1.91, 0.54, a)
          b.box(0x324657, x, h + 1.26, z, 0.85, 1.21, 0.59, a)
          b.box(0xf5ddb7, x, h + 2.18, z, side * 0.64, 0.22, 0.59, a)
        }
      }
    } else if (name === 'Woningen' && door) {
      const [u, v, a] = door
      for (let k = 1; k < h / 3.5; k++) b.box(0xdedbc8, u, k * 3.35, v, longest * 0.93, 0.25, 2.8, a)
    } else if (name === 'Eemhuis') {
      // Projecting metal reading rooms above the long Eemplein facade.
      const a = 2.255,
        c = Math.cos(a),
        s = Math.sin(a)
      const place = (col, i, y, j, w, k, d, mat) =>
        b.box(col, -295 + c * i - s * j, y, -562 + s * i + c * j, w, k, d, a, mat)
      b.box(0xdac6af, -324.5, 0.052, -586.5, 102, 0.102, 52, 2.526)
      for (let j = 0; j < 20; j++) {
        const a = 2.526
        b.box(
          0xb9a893,
          -324.5 + Math.cos(a) * (j - 9.5) * 5,
          0.107,
          -586.5 + Math.sin(a) * (j - 9.5) * 5,
          0.14,
          0.012,
          28,
          a,
        )
      }
      for (const i of [-23, 0, 23]) {
        const step = i * 0.5
        place(0x9eaeb7, i, h + 3.46, step - 5, 18.55, 7.52, 25)
        place(0x394f61, i, h + 3.56, step + 7.62, 17.87, 5.75, 0.28)
        for (let j = -8; j <= 8; j += 2) place(0xc9d2d4, i + j, h + 3.56, step + 7.83, 0.112, 5.93, 0.19)
        for (let j = -8; j <= 8; j += 2)
          for (let k = 0; k < 4; k++)
            place(0xc3cdd3, i + j, h + 7.61, step - 14.5 + 6.08 * k, 1.82, 0.81, 5.77)
        for (const sign of [-1, 1])
          for (let j = 0; j < 20; j++)
            place(0xe4e3db, i + sign * 9.34, h + 3.51, step + 6.8 - j * 1.21, 0.19, 7.5, 0.186)
        place(0xe6e1d3, i, h + 0.18, step - 5, 18.71, 0.23, 25.32)
      }
      place(0x224966, 0, 5.15, 3.8, 25, 6.8, 0.57, officeMaterial)
      for (let j = 0; j < 10; j++)
        place(0xc8b7a3, 0, 0.12 + j * 0.111, 8 - j * 0.42, 24, 0.23 + j * 0.221, 0.49)
    } else if (name === 'Prodentfabriek') {
      const a = 0.3
      for (let i = 0; i < 8; i++) {
        const x = -569 + Math.sin(a) * i * 9,
          z = -752 - Math.cos(a) * i * 9
        b.add('roof', 0x879697, x, h + 0.19, z, 8.94, 2.25, 34, a + Math.PI / 2)
        b.box(0x51677b, x, h + 1.14, z, 34, 2.22, 0.23, a)
      }
    } else if (room > 8) {
      const [u, v] = rooftop
      const w = Math.min(7, room * 0.34)
      b.box(0x9ea8ad, u, h + 0.8, v, w, 1.49, w * 0.71, door?.[2] || 0)
      b.box(0xd0d5d1, u, h + 1.6, v, w + 0.23, 0.17, w * 0.71 + 0.23, door?.[2] || 0)
    }
    tile.far.box(wall, x, h * 0.5, z, data.blocks[id][2], h, data.blocks[id][3], data.blocks[id][4])
  }
  const roofMaterial = landscapeMaterial(
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    false,
    'roof',
  )
  for (const [tile, { vertices, colors }] of roofs) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    const roof = new T.Mesh(geo, roofMaterial)
    roof.receiveShadow = true
    tile.group.add(roof)
  }
  return used
}

export function gardens(tile, b, simple = false) {
  for (const [[x, z, w, d, a], id, sign, depth = 6] of tile.gardens) {
    if (
      depth < 2.6 ||
      schoolGround(
        x - sign * Math.sin(a) * (d * 0.5 + depth * 0.55),
        z + sign * Math.cos(a) * (d * 0.5 + depth * 0.55),
      )
    )
      continue
    const c = Math.cos(a),
      s = Math.sin(a)
    function add(type, col, i, j, y, W, H, D) {
      const ratio = depth / 5.94
      if (j === 3.24 || j === 3.27) D *= ratio
      if (j === 1.76) D = Math.min(2.7, D * ratio)
      if (j === 4.26) D = Math.min(D, 1.9 * ratio)
      j = sign * (d * 0.5 + j * ratio)
      b.add(type, col, x + i * c - j * s, y, z + i * s + j * c, W, H, D, a)
    }
    const game = legacyPlay(x, z, w, d, a, sign, depth)
    if (simple && game) (tile.playGardens ??= []).push(game)
    if (simple && decorated(x + sign, z)) {
      const u = -w * 0.24,
        v = sign * (d * 0.5 + depth * 0.66)
      gardenTree(tile, x + u * c - v * s, z + v * c + u * s)
    }
    const random = generator(623 * id)
    const lawn = [0x76ad46, 0x8dbf5e, 0x75b653, 0x99bf59, 0x71a44a][id % 5],
      hedge = 0x41733d
    add('box', lawn, 0, 3.24, 0.087 + 0.002 * (id % 7), w * 0.98, 0.08, 5.37)
    if (simple) {
      add('box', hedge, 0, 5.57, 0.58, w * 0.96, 1.04, 0.4)
      if (!game && depth > 4 && id % 3)
        add('crown', id % 8 ? 0x508c40 : 0xf7a5a9, w * 0.19, 4.14, 1.95, 2.15, 3.42, 2.1)
      continue
    }
    add('box', 0xd1b490, -w * 0.16, 1.76, 0.165, w * 0.59, 0.09, 2.1)
    add('box', hedge, 0, 5.57, 0.58, w * 0.96, 1.04, 0.4)
    add('box', id % 3 ? hedge : 0xa07a54, -w * 0.446, 3.27, 0.64, 0.27, 1.21, 4.49)
    if (depth > 8) {
      add('box', 0xc6b796, -w * 0.361, 2.95, 0.18, 0.61, 0.07, depth * 0.84)
      for (let i = 0; i < Math.floor(depth / 2.5); i++) {
        add(
          'ball',
          i % 2 ? 0x62813f : 0x548848,
          w * 0.36,
          1.2 + (i * 3.4) / Math.floor(depth / 2.5),
          0.62,
          0.97,
          1.32,
          1.34,
        )
      }
    }
    if (game) continue
    if (id % 4 === 0 && depth > 4) {
      add('box', 0x8a6243, w * 0.22, 4.26, 1.03, 1.92, 1.89, 1.83)
      add('box', 0x344c56, w * 0.22, 4.26, 2.03, 2.08, 0.22, 1.98)
    } else {
      add('box', 0x76513a, w * 0.29, 4.14, 1.07, 0.15, 1.85, 0.15)
      add('crown', id % 5 ? 0x598e40 : 0xf7a5a9, w * 0.29, 4.14, 2.26, 1.69, 2.32, 1.83)
    }
    for (let i = 0; i < 3; i++)
      add(
        'ball',
        [0xcb516d, 0xf5c940, 0x879bd2, 0xf5aeac][id % 4],
        -w * 0.34 + i * 0.52,
        4.84,
        0.46,
        0.59,
        0.56 + random() * 0.32,
        0.57,
      )
  }
}

export function pitches(scene, data) {
  for (const [sport, x, z, L, W, a] of data.pitches) {
    const b = new Batch()
    const c = Math.cos(a),
      s = Math.sin(a)
    function box(col, u, v, l, w, y = 0.23, h = 0.024, angle = 0) {
      b.box(col, x + c * u - s * v, y, z + s * u + c * v, l, h, w, a + angle)
    }
    const white = 0xfff9df
    const tennis = ['padel', 'tennis', 'volleyball', 'beachvolleyball'].includes(sport)
    const ball = ['basketball', 'korfball', 'handball', 'multi'].includes(sport)
    const hockey = sport === 'field_hockey'
    const antilopen = sport === 'korfball' && Math.hypot(x - 1782, z - 2563) < 47
    const lhv = sport === 'handball' && Math.hypot(x - 1842, z - 2556) < 10
    const base = antilopen
      ? 0x72894e
      : lhv
        ? 0x85817d
        : tennis
          ? sport === 'beachvolleyball'
            ? 0xf3da96
            : sport === 'tennis'
              ? 0xc76442
              : 0x428ea4
          : ball
            ? 0x628f9d
            : hockey
              ? 0x309399
              : 0x55a351
    if (antilopen) b.box(base, x, 0.148, z, L, 0.108, W, a, syntheticSurface)
    else if (tennis || ball || hockey) box(base, 0, 0, L, W, 0.148, 0.108)
    else b.box(base, x, 0.148, z, L, 0.108, W, a, turf)
    if (sport === 'padel') {
      padelCourt(b, box, x, z, a, L, W)
      finishPitch(b, scene, x, z)
      continue
    }
    const l = L * 0.47,
      w = W * 0.46,
      stripe = Math.max(0.139, L * 0.0029)
    function line(u, v, len, width) {
      box(white, u, v, len, width)
    }
    function circle(u, v, r, start = 0, end = Math.PI * 2) {
      const n = 28,
        delta = (end - start) / n
      for (let j = 0; j < n; j++) {
        const angle = start + (j + 0.5) * delta
        box(
          white,
          u + Math.cos(angle) * r,
          v + Math.sin(angle) * r,
          stripe,
          r * delta * 1.1,
          0.234,
          0.02,
          angle,
        )
      }
    }
    line(0, 0, stripe, w * 2)
    if (!tennis && !hockey && !/rugby|handball|korfball/.test(sport)) circle(0, 0, Math.min(w * 0.28, 9.15))
    for (const sign of [-1, 1]) {
      line(sign * l, 0, stripe, w * 2)
      line(0, sign * w, 2 * l, stripe)
      if (sport === 'handball') handGoal(local(b, x, 0.21, z, a), sign, l, w)
      else if (sport.startsWith('rugby')) rugbyGoal(local(b, x, 0.21, z, a), sign, l, w)
      else if (/volleyball/.test(sport)) {
        box(0xfaf8ef, 0, sign * w, 0.11, 0.11, 1.53, 2.7)
        if (sign === 1) {
          for (let j = 0; j <= 8; j++)
            box(j === 8 ? white : 0x263e50, 0, 0, 0.042, w * 2, 1.7 + j * 0.12, 0.04)
        }
      } else if (tennis) {
        line(0, sign * w * 0.736, 2 * l, stripe)
        line(sign * l * 0.54, 0, stripe, 1.47 * w)
        line(0, 0, 1.08 * l, stripe)
        box(0xe4ece0, 0, sign * w, 0.107, 0.107, 0.75, 1.12)
        box(white, 0, 0, 0.063, 2 * w, 1.23, 0.077)
        for (let i = 1; i <= 5; i++) box(0x374b56, 0, 0, 0.043, 2 * w, 0.22 + i * 0.17, 0.046)
      } else if (sport === 'korfball') {
        const u = (sign * l * 2) / 3
        if (antilopen) b.add('disc', 0xf3bd36, x + c * u, 0.211, z + s * u, 7.1, 1, 7.1, a)
        box(0xe7e2d4, u, 0, 0.095, 0.095, 1.83, 3.26)
        for (let i = 0; i < 12; i++) {
          const angle = (i * Math.PI) / 6
          box(0xffc900, u + 0.22 * Math.cos(angle), 0.22 * Math.sin(angle), 0.042, 0.12, 3.585, 0.25, angle)
        }
        circle(u - sign * 2.5, 0, 2.5)
        line(u - sign * 2.5, 0, 0.14, 0.64)
      } else if (ball) {
        circle(sign * l * 0.74, 0, Math.min(w * 0.34, 1.96))
        box(0x425160, sign * l, 0, 0.12, 0.12, 1.89, 3.4)
        box(white, sign * l, 0, 0.13, 1.73, 3.55, 0.97)
        box(0xc14b2a, sign * (l - 0.34), 0, 0.72, 0.69, 3.15, 0.09)
      } else {
        const goal = Math.min(hockey ? 1.83 : 3.66, w * 0.145),
          high = hockey ? 2.14 : Math.min(2.44, goal * 0.89)
        goalNet(
          local(b, x, 0.22, z, a),
          sign,
          l,
          goal,
          high,
          hockey ? 1.22 : Math.min(2, goal * 0.61),
          hockey,
        )
        for (const side of [-1, 1]) box(white, sign * l, side * goal, 0.148, 0.149, 0.22 + high / 2, high)
        box(white, sign * l, 0, 0.155, goal * 2 + 0.15, high + 0.22, 0.15)
        if (hockey)
          circle(
            sign * l,
            0,
            w * 0.5,
            sign > 0 ? Math.PI / 2 : -Math.PI / 2,
            sign > 0 ? 1.5 * Math.PI : Math.PI / 2,
          )
        else
          for (const [depth, span] of [
            [0.321, 0.61],
            [0.108, 0.28],
          ]) {
            line(sign * l * (1 - depth), 0, stripe, span * w * 2)
            for (const side of [-1, 1]) line(sign * l * (1 - depth * 0.5), side * w * span, l * depth, stripe)
          }
      }
    }
    finishPitch(b, scene, x, z)
  }
}

export function shopfronts(data, getTile) {
  const paths = data.streets.filter(([kind]) => kind === 'winkel').map(([, p]) => new Path(p))
  for (const [x, z, w, d, a, h] of data.blocks) {
    if (w > 16 || d > 28 || h < 5 || Math.hypot(x - 160, z + 250) > 435) continue
    const c = Math.cos(a),
      s = Math.sin(a)
    for (const sign of [-1, 1]) {
      const u = x - sign * d * 0.5 * s,
        v = z + sign * d * 0.5 * c
      if (
        !paths.some((path) => {
          const m = path.project(u, v)
          if (m.error > 5.85) return false
          const hit = path.at(m.distance)
          return sign * ((hit.z - v) * c - (hit.x - u) * s) > 1.65 && Math.abs(Math.sin(hit.angle - a)) < 0.39
        })
      )
        continue
      const b = getTile(x, z).basic
      function put(col, xx, y, zz, l, k, m, mat) {
        b.box(col, u + c * xx - s * sign * zz, y, v + s * xx + c * sign * zz, l, k, m, a, mat)
      }
      const col = [0x28726c, 0xa63d30, 0x245174, 0xbd7539][Math.abs(Math.floor(x)) % 4]
      put(0xcba990, 0, 0.092, 1.67, w, 0.13, 3.55)
      put(col, 0, 1.84, 0.133, w * 0.986, 3.48, 0.57)
      put(0x3c5961, 0, 1.51, 0.45, w * 0.895, 2.25, 0.126, windowGlass)
      for (let i = -1; i < 2; i++) put(col, w * 0.243 * i, 1.51, 0.54, 0.097, 2.43, 0.107)
      for (let i = 0; i < 11; i++) {
        const tint = i % 2 ? 0xffebc6 : col
        put(tint, ((i - 5) * w) / 11, 3.04, 0.91, w / 11, 0.18, 1.55)
        put(tint, ((i - 5) * w) / 11, 2.88, 1.65, w / 11, 0.354, 0.112)
      }
      put(0xf7e4c4, -w * 0.273, 1.27, 0.576, 1.05, 2.57, 0.14)
      put(0x2a455c, -w * 0.273, 1.55, 0.662, 0.896, 1.67, 0.031)
    }
  }
}
