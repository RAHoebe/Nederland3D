import * as T from 'three'
import { Batch, Path, generator, shade, clamp, windowGlass, painted } from './geometry.js'
import { grain } from './environment.js'
import { landmarks } from './landmarks.js'

const random = generator(47)
const choose = (list) => list[Math.floor(random() * list.length)]
const walls = [0xffe6b9, 0xc96b48, 0xef9764, 0xffd692, 0xd58455, 0xfcf1ce, 0xbd5c43]
const roofs = [0xca5030, 0xe56434, 0xec773b, 0x40556a, 0x864134, 0xa53c28]
const leaves = [
  0x69ac3d, 0x88be37, 0x469351, 0x4a9f3c, 0xa1c93d, 0x317d4c, 0x6da843, 0x6ca936, 0xacc448, 0x88aa33,
  0x409a45, 0x4da549, 0x91bd3f, 0xffadb3,
]
const colors = [0x358e9d, 0x62a146, 0xb6d95a, 0xd9d569, 0x97cf57, 0x92ca52, 0xbfb698, 0xd6b698]
const terrain = grain(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))

function landscape(scene, data) {
  const pos = [],
    tint = [],
    indices = []
  const color = new T.Color()
  for (const [kind, points] of data.land) {
    if (points.length < 3) continue
    const base = pos.length / 3
    color.setHex(colors[kind])
    const ring = points.map(([x, z]) => {
      pos.push(x, kind === 0 ? 0.09 : 0.01 + kind * 0.009, z)
      tint.push(color.r, color.g, color.b)
      return new T.Vector2(x, z)
    })
    for (const triangle of T.ShapeUtils.triangulateShape(ring, [])) {
      for (const i of triangle) indices.push(base + i)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, terrain)
  mesh.receiveShadow = true
  scene.add(mesh)
  const ground = new T.Mesh(
    new T.PlaneGeometry(26000, 26000, 180, 180),
    grain(new T.MeshLambertMaterial({ color: 0x91c75c })),
  )
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)
}

// Individual strips share edge normals, including the elevated section over the railway.
export function elevation(z) {
  return 8.44 * clamp((235 - Math.abs(z + 1823)) / 165, 0, 1)
}
function ribbons(scene, data) {
  const positions = [],
    colors = [],
    indices = []
  const color = new T.Color()
  function strip(points, width, y, hex, offset = 0, raised = false) {
    color.setHex(hex)
    let length = 0
    for (let i = 0; i < points.length; i++) {
      const [x, z] = points[i]
      const [u, v] = points[Math.max(0, i - 1)],
        [p, q] = points[Math.min(i + 1, points.length - 1)]
      const angle = Math.atan2(q - v, p - u)
      const index = positions.length / 3
      if (i) {
        length += Math.hypot(x - u, z - v)
        indices.push(index - 2, index - 1, index, index, index - 1, index + 1)
      }
      for (const side of [-0.5, 0.5]) {
        const d = offset + width * side
        positions.push(
          x - d * Math.sin(angle),
          y + (typeof raised === 'function' ? raised(x, z) : raised ? elevation(z) : 0),
          z + d * Math.cos(angle),
        )
        colors.push(color.r, color.g, color.b)
      }
    }
    return length
  }
  const details = new Batch()
  for (const [w, p] of data.roads) {
    const flyover = (w === 8 || w === 9) && p.some(([x, z]) => x > 2390 && x < 2740 && z > -1950 && z < -1660)
    const ramp =
      w === 6 &&
      p.some(
        ([x, z]) =>
          x > 2420 && x < 2600 && z > -2030 && z < -1610 && Math.abs(x - 2510 + (z + 1823) * 0.28) < 26,
      )
    if (flyover || ramp) {
      const road = new Path(p)
      const dense = []
      const lift = (x, z) =>
        ramp ? elevation(z) : 8.44 * clamp((174 - Math.abs(z + 1823 - (x - 2510) * 0.23)) / 139, 0, 1)
      for (let d = 0; d < road.length; d += 4) {
        const { x, z, angle } = road.at(d)
        const height = lift(x, z)
        dense.push([x, z])
        if (height < 0.1) continue
        details.box(0x878d86, x, height - 0.51, z, 4.35, 1.08, w + 1.35, angle)
        if (Math.abs(z + 1823 - (x - 2510) * 0.23) > 24)
          details.box(0x7d994d, x, height * 0.5 - 0.64, z, 4.38, height, w + 1, angle)
        for (const side of [-1, 1]) {
          const point = road.at(d, side * (w * 0.5 + 0.43))
          details.box(0xb9c7bc, point.x, height + 1.1, point.z, 4.2, 0.26, 0.23, angle)
          details.box(0x667882, point.x, height + 0.68, point.z, 0.16, 1.08, 0.16, angle)
        }
      }
      dense.push(p.at(-1))
      strip(dense, w + 1.55, 0.105, 0xc0ad95, 0, lift)
      strip(dense, w, 0.16, 0x697381, 0, lift)
      if (ramp) {
        for (const side of [-1, 1]) strip(dense, 0.15, 0.18, 0xfffcde, 2.4 * side, lift)
      } else strip(dense, 0.16, 0.18, 0xfffcde, 0, lift)
    } else if (w < 0) strip(p, -w, 0.095, 0x358e9d)
    else {
      strip(p, w + 1.6, 0.105, 0xe4d2b2)
      strip(
        p,
        w,
        0.13 + w * 0.003,
        w === 2 ? 0xbb664d : w === 3 || w === 1.65 ? 0xcfac8c : w < 7 ? 0x8c8a83 : 0x6a7280,
      )
    }
  }
  for (const p of data.rail) {
    const length = strip(p, 4.1, 0.24, 0x8e8071)
    for (const side of [-1, 1]) {
      strip(p, 0.24, 0.31, 0x343f49, side * 0.89)
      strip(p, 0.11, 0.33, 0xe3dbc7, side * 0.89)
    }
    const route = new Path(p)
    for (let i = 1; i < length; i += 1.75) {
      const { x, z, angle } = route.at(i)
      if ((x > -1510 && x < -350) || (x > 2150 && x < 2960))
        details.box(0x5e493e, x, 0.26, z, 0.37, 0.075, 2.9, angle)
    }
  }
  for (const rail of data.train.slice(0, 1)) {
    const path = new Path(rail)
    const crossing = path.project(2500, -1823).distance
    for (let j = -350; j <= 350; j += 42) {
      const { x, z, angle } = path.at(crossing + j, 2)
      if (Math.abs(x - 2510) < 23 || Math.abs(x - 2443) < 10 || Math.abs(x - 2671) < 21) continue
      for (const side of [-1, 1]) {
        const post = path.at(crossing + j, 2 + side * 7.4)
        details.box(0x54675b, post.x, 4.12, post.z, 0.28, 8.2, 0.32, angle)
      }
      details.box(0x607777, x, 8.1, z, 0.41, 0.42, 15.2, angle)
    }
  }
  for (const route of data.a28) {
    const path = new Path(route)
    const p = []
    for (let d = 0; d < path.length; d += 4) {
      const point = path.at(d)
      p.push([point.x, point.z])
    }
    p.push(route.at(-1))
    strip(p, 15.2, 0.26, 0xc3b8a5, 0, true)
    strip(p, 13.8, 0.31, 0x525b69, 0, true)
    for (const sign of [-1, 1]) strip(p, 0.24, 0.34, 0xffffed, sign * 5.9, true)
    for (let i = 0; i < path.length; i += 12) {
      for (const d of [-2, 2]) {
        const { x, z, angle } = path.at(i, d)
        details.box(0xfff9dc, x, 0.36 + elevation(z), z, 4, 0.075, 0.22, angle)
      }
      for (const side of [-1, 1]) {
        const { x, z, angle } = path.at(i, side * 7.15)
        const height = elevation(z)
        details.box(0xc3cbd1, x, 0.99 + height, z, 12.1, 0.38, 0.26, angle)
        details.box(0x637886, x, 0.62 + height, z, 0.22, 0.85, 0.23, angle)
      }
      const { x, z, angle } = path.at(i)
      const height = elevation(z)
      if (i % 48 === 0 && x > 2120 && x < 2920) {
        const pole = path.at(i, 7.55),
          arm = path.at(i, 6.1),
          lamp = path.at(i, 4.65)
        details.add('pillar', 0x536571, pole.x, height + 5.25, pole.z, 0.27, 10.43, 0.27)
        details.box(0x536571, arm.x, height + 10.42, arm.z, 0.22, 0.21, 3.2, angle)
        details.box(0xfff0b8, lamp.x, height + 10.25, lamp.z, 0.66, 0.29, 1.35, angle)
      }
      if (height > 0.05) {
        details.box(0x939ca3, x, height - 0.95, z, 12.3, 1.3, 15, angle)
        if (Math.abs(z + 1823) > 36)
          details.box(0x9ab272, x, height / 2 - 1.08, z, 12.25, height, 14.8, angle)
      }
    }
  }
  details.finish(scene)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, terrain)
  mesh.receiveShadow = true
  scene.add(mesh)
}

function town(tile, values) {
  const [x, z, w, d, a, levels, roofType] = values
  if (x > -970 && x < -720 && z > -84 && z < 2 && w > 40) return
  const house = roofType == null ? w < 15 && d < 32 && levels <= 10 : roofType > 0
  const ridge = levels || (house ? 8.4 + random() * 2.9 : Math.min(24, 5.5 + w * 0.32 + random() * 5))
  const h = house ? ridge * 0.67 : ridge
  const style = roofType === 2 && random() < 0.48 ? 2 : choose([0, 0, 1, 3])
  const wall = choose(house ? walls : [0xe6b387, 0xedd3ab, 0xffe3b6, 0xc27a56, 0xc6d8d1])
  const roof = choose(house ? roofs : [0x65768a, 0x84949b, 0xa8533e, 0x47566b])
  const g = house ? tile.simple : tile.basic
  g.box(wall, x, h * 0.5, z, w, h, d, a)
  if (house) g.add('roof', roof, x, h, z, w + 0.5, ridge - h, d + 0.55, a)
  else g.box(roof, x, h + 0.34, z, w + 0.42, 0.72, d + 0.42, a)
  tile.far.box(roof, x, h * 0.49, z, w, h, d, a)
  tile.buildings.push({ x, z, w, d, a, h, house, style, ridge })
}
function detail(tile) {
  const b = new Batch()
  for (const { x, z, w, d, a, h, house, style, ridge } of tile.buildings) {
    const c = Math.cos(a),
      s = Math.sin(a)
    const local = (color, u, y, v, sx, sy, sz) =>
      b.box(
        color,
        x + u * c - v * s,
        y,
        z + u * s + v * c,
        sx,
        sy,
        sz,
        a,
        color === glass && Math.sin(x + z + y) > 0.35 ? windowGlass : undefined,
      )
    const glass = choose([0x365568, 0x497188, 0x344964, 0x437188, 0x567985])
    if (house) {
      b.add('huis' + style, 0xffffff, x, 0, z, w, ridge, d, a, painted)
    } else {
      for (let y = 2.6; y < h - 1; y += 3.4) {
        local(glass, 0, y, 0, w + 0.12, 1.57, d * 0.89)
        local(glass, 0, y, 0, w * 0.88, 1.57, d + 0.12)
      }
      // Window piers, cornices and roof installations.
      local(0xf7dfbf, 0, h - 0.3, 0, w + 0.33, 0.44, d + 0.33)
      for (let u = -w * 0.45; u <= w * 0.45; u += 3.8) local(0xd8af8b, u, h * 0.5, 0, 0.32, h, d + 0.22)
      for (let v = -d * 0.45; v <= d * 0.45; v += 3.8) local(0xd8af8b, 0, h * 0.5, v, w + 0.23, h, 0.32)
      if (w > 10 && d > 14) {
        for (let i = 0; i < 4; i++)
          local(0x294965, -w * 0.22, h + 0.77, d * (i - 1.6) * 0.16, w * 0.29, 0.14, d * 0.142)
      }
      local(0xd0cec1, w * 0.15, h + 1.28, 0, w * 0.28, 1.4, d * 0.24)
    }
  }
  for (const [x, z, w, h, style, rotation] of tile.groves)
    b.add('boom' + style, 0xffffff, x, 0, z, w, h, w, rotation, painted)
  tile.detail = new T.Group()
  b.finish(tile.detail)
  tile.group.add(tile.detail)
}

export function buildWorld(scene, data) {
  landscape(scene, data)
  ribbons(scene, data)
  landmarks(scene)
  const tiles = new Map()
  function getTile(x, z) {
    const tx = Math.floor(x / 160) * 160 + 80,
      tz = Math.floor(z / 160) * 160 + 80
    const key = tx + ',' + tz
    if (!tiles.has(key))
      tiles.set(key, {
        x: tx,
        z: tz,
        basic: new Batch(),
        simple: new Batch(),
        medium: new T.Group(),
        groves: [],
        far: new Batch(),
        buildings: [],
        group: new T.Group(),
        low: new T.Group(),
      })
    return tiles.get(key)
  }
  for (const block of data.blocks) town(getTile(block[0], block[1]), block)
  for (const [x, z] of data.trees) {
    if (Math.abs(x + 121) < 25 && Math.abs(z + 553) < 26) continue
    const { basic: ground, simple: basic, far, groves } = getTile(x, z)
    const h = (4.8 + random() * 8.5) * (x > 2260 && x < 2820 && random() < 0.48 ? 0.48 : 1)
    const w = h * (0.48 + random() * 0.38)
    const col = choose(leaves)
    const type = col !== 0xffadb3 && random() < 0.14 ? 'pine' : 'ball'
    groves.push([x, z, w, h, col === 0xffadb3 ? 2 : random() < 0.5 ? 1 : 0, random() * 6.28])
    basic.box(0x86563d, x, h * 0.25, z, 0.66, h * 0.5, 0.66)
    basic.add(type, col, x, h * 0.69, z, w, h * 0.79, w)
    if (type === 'ball' && h > 7) {
      basic.add('ball', col, x + w * 0.29, h * 0.57, z + w * 0.15, w * 0.78, h * 0.55, w * 0.73)
      basic.add('ball', col, x - w * 0.32, h * 0.64, z - w * 0.17, w * 0.65, h * 0.5, w * 0.66)
    }
    ground.add('disc', 0x284432, x + 0.5, 0.18, z, w * 1.14, 1, w * 0.88, 0, shade)
    if (random() < 0.62) far.add('pine', col, x, h * 0.5, z, w, h, w)
  }
  for (const tile of tiles.values()) {
    tile.basic.finish(tile.group)
    tile.simple.finish(tile.medium)
    tile.group.add(tile.medium)
    tile.far.finish(tile.low, false)
    scene.add(tile.group, tile.low)
  }
  return (x, z, dist) => {
    for (const tile of tiles.values()) {
      const r = Math.hypot(x - tile.x, z - tile.z)
      const near = r < Math.max(620, dist * 0.64) && dist < 1900
      tile.group.visible = near
      tile.low.visible = !near && r < Math.max(1600, dist * 1.5)
      const close = near && r < 290 && dist < 490
      tile.medium.visible = !close
      if (close && !tile.detail) detail(tile)
      if (tile.detail) tile.detail.visible = close
    }
  }
}
