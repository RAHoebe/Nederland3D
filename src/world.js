import { objectsAt } from './objectData.js'
import { coreServices, mergeSurvey } from './landuse.js'
import { outsideData } from './countryside.js'
import { pitchMask } from './sport.js'
import { extraData } from './facilities.js'
import { civicBuildings, roofData } from './civic.js'
import { historicWindows } from './oldTowns.js'
import { landscapeMaterial } from './seasons.js'
import { portals } from './crossings.js'
import * as T from 'three'
import { Batch, Path, generator, shade, clamp, windowGlass, painted } from './geometry.js'
import { officeMaterial } from './facades.js'
import { buildPlaces } from './architecture.js'
import { gardenPlans, finishGardens } from './plots.js'
import { underDeck } from './bridges.js'
import { gardenSpace, parkedCars } from './grounds.js'
import { locality } from './locality.js'
import { grain } from './environment.js'
import { cityBlocks, gardens, shopfronts } from './district.js'
import { landmarks } from './landmarks.js'

const random = generator(47)
const choose = (list) => list[Math.floor(random() * list.length)]
const walls = [0xffe6b9, 0xc96b48, 0xef9764, 0xffd692, 0xd58455, 0xfcf1ce, 0xbd5c43]
const roofs = [0xca5030, 0xe56434, 0xec773b, 0x40556a, 0x864134, 0xa53c28]
const leaves = [
  0x69ac3d, 0x88be37, 0x469351, 0x4a9f3c, 0xa1c93d, 0x317d4c, 0x6da843, 0x6ca936, 0xacc448, 0x88aa33,
  0x409a45, 0x4da549, 0x91bd3f, 0xffadb3,
]
const colors = [0x358e9d, 0x62a146, 0xb6d95a, 0xd9d569, 0x97cf57, 0x92ca52, 0xa8c67d, 0xd6b698]
const terrain = landscapeMaterial(
  grain(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, depthWrite: false })),
)

function landscape(scene, data) {
  const pos = [],
    tint = [],
    indices = []
  const color = new T.Color()
  // Paint flat fills in deterministic order. Millimetre offsets between overlapping
  // polygons are below the depth buffer's resolution at city scale.
  const order = [8, 2, 3, 4, 5, 6, 1, 0]
  for (const [kind, points] of [...data.land].sort(([i], [j]) => order[i] - order[j])) {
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
  const mesh = new T.Mesh(
    geo,
    grain(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, depthWrite: false })),
  )
  landscapeMaterial(mesh.material)
  mesh.renderOrder = -56
  mesh.receiveShadow = true
  scene.add(mesh)
  const ground = new T.Mesh(
    new T.PlaneGeometry(7500, 5510, 80, 60),
    grain(new T.MeshLambertMaterial({ color: 0x91c75c })),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.set(1570, 0, -1085)
  ground.renderOrder = -70
  ground.material.depthWrite = false
  ground.receiveShadow = true
  scene.add(ground)
}

// Individual strips share edge normals, including the elevated section over the railway.
import { coreReplacements } from './cityObjects.js'
export function elevation(z) {
  return 8.44 * clamp((235 - Math.abs(z + 1823)) / 165, 0, 1)
}
function ribbons(scene, data, getTile) {
  const positions = [],
    colors = [],
    layers = new Map()
  const color = new T.Color()
  function strip(points, width, y, hex, offset = 0, raised = false) {
    const order = (raised ? 1 : 0) + y
    if (!layers.has(order)) layers.set(order, [])
    const indices = layers.get(order)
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
        if (raised || !underDeck(u, v, x, z, y > 0.2))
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
    // The below-grade OSM pedestrian ways have their own pavement and stairs in the arcade.
    if (
      w === 3 &&
      p.some(([x, z]) => Math.hypot(x + 51.8, z - 117.4) < 0.8 || Math.hypot(x + 90.8, z - 83.5) < 0.5)
    )
      continue
    if (w === 1.65 && p[0][0] === -97.5 && p[0][1] === 92.4) continue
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
  for (const [mode, points] of data.streets) {
    if (mode === 'voet') strip(points, 1.64, 0.125, 0xd3c2a8)
    if (mode === 'winkel') strip(points, 8.35, 0.116, 0xd2ac8f)
  }
  for (const p of data.rail) {
    const length = strip(p, 4.1, 0.24, 0x8e8071)
    for (const side of [-1, 1]) {
      strip(p, 0.24, 0.31, 0x343f49, side * 0.89)
      strip(p, 0.11, 0.33, 0xe3dbc7, side * 0.89)
    }
    const route = new Path(p)
    for (let i = 0.43; i < length; i += 0.93) {
      const { x, z, angle } = route.at(i)
      getTile(x, z).basic.box(0x5e493e, x, 0.266, z, 0.27, 0.068, 2.77, angle)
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
  geo.setIndex([...layers.keys()].sort((a, b) => a - b).flatMap((k) => layers.get(k)))
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, terrain)
  mesh.renderOrder = -39
  mesh.receiveShadow = true
  scene.add(mesh)
}

export function town(
  tile,
  values,
  material,
  [cx, cz, radius],
  random = generator((values[0] * 5031 + values[1] * 1877) | 0),
) {
  const choose = (list) => list[Math.floor(random() * list.length)]
  const [x, z, w, d, a, levels, roofType] = values
  if (x > -970 && x < -720 && z > -84 && z < 2 && w > 40) return
  const house = roofType == null ? w < 15 && d < 32 && levels <= 10 : roofType > 0
  const ridge = levels || (house ? 8.4 + random() * 2.9 : Math.min(24, 5.5 + w * 0.32 + random() * 5))
  const h = house ? ridge * 0.67 : ridge
  const historic = roofType === 2 || Math.hypot(x - cx, z - cz) < radius
  const style =
    !historic && w < 10 && d < 21
      ? choose(['rijwoning0', 'rijwoning1', 'rijwoning2', 'huis0', 'rijwoning0'])
      : historic && random() < 0.45
        ? 'huis2'
        : choose(['huis0', 'huis1', 'huis3'])
  const facade =
    material === 'glass' || material === 'metal'
      ? 0x628293
      : material === 'brick' || material === 'masonry' || historic
        ? choose([0xbf7151, 0x964932, 0xb96849, 0x99533f])
        : choose([0xaf6247, 0xd1936e, 0xe1d0ac, 0xe2d6c6, 0x668d9a, 0x628293])
  const residential = house ? choose(walls) : null
  const wall = material ? facade : (residential ?? facade)
  const roof = choose(house ? roofs : [0x65768a, 0x84949b, 0xa8533e, 0x47566b])
  if (historic) tile.basic.box(0xcab29c, x, 0.018, z, w + 2.46, 0.094, d + 5.52, a)
  const g = house ? tile.simple : tile.basic
  g.box(wall, x, h * 0.5, z, w, h, d, a, officeMaterial)
  if (house) {
    if (style.startsWith('rij')) g.add('roof', roof, x, h, z, d + 0.5, ridge - h, w + 0.18, a + Math.PI / 2)
    else g.add('roof', roof, x, h, z, w + 0.5, ridge - h, d + 0.55, a)
  } else g.box(roof, x, h + 0.34, z, w + 0.42, 0.72, d + 0.42, a)
  tile.far.box(roof, x, h * 0.49, z, w, h, d, a)
  tile.buildings.push({ x, z, w, d, a, h, house, style, ridge })
}
export function detail(tile) {
  const b = new Batch()
  for (const { x, z, w, d, a, h, house, style, ridge, traditional, village } of tile.buildings) {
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
    if (traditional) {
      historicWindows(b, { w, d, h, village }, local)
      continue
    }
    if (house) {
      for (const sign of [-1, 1]) {
        local(0xbda288, -w * 0.23, 0.051, sign * (d * 0.5 + 1.04), Math.min(w * 0.62, 2.5), 0.081, 2.81)
        if (style.startsWith('rij')) {
          local(0x679342, w * 0.16, 0.41, sign * (d * 0.5 + 1.92), w * 0.61, 0.78, 0.55)
          local(0x567d40, w * 0.46, 0.47, sign * (d * 0.5 + 1.13), 0.44, 0.89, 2.11)
        }
      }
      b.add(style, 0xffffff, x, 0, z, w, ridge, d, a, painted)
    } else {
      const floors = Math.max(1, Math.round(h / 3.42))
      const size = Math.min(1.25, w / 5.6)
      const floorHeight = h / floors
      for (const sign of [-1, 1]) {
        b.add(
          'entree',
          0xffffff,
          x - sign * s * d * 0.5,
          0.1,
          z + sign * c * d * 0.5,
          size,
          Math.min(1.15, floorHeight / 3.47),
          size,
          a + (sign < 0 ? Math.PI : 0),
          painted,
        )
      }
      local(0xbfb8a4, 0, h - 0.23, 0, w + 0.33, 0.34, d + 0.33)
      for (let j = 1; j < floors; j++) local(0xb1a791, 0, j * floorHeight, 0, w + 0.34, 0.15, d + 0.34)
      if (w > 12 && d > 18) {
        b.add(
          'entree',
          0xffffff,
          x + c * w * 0.5,
          0.1,
          z + s * w * 0.5,
          1.22,
          Math.min(1.19, floorHeight / 3.45),
          1.2,
          a - Math.PI / 2,
          painted,
        )
        for (let i = 0; i < 5; i++) {
          local(0x687880, w * 0.15, h + 1.86, (i - 2) * d * 0.04, w * 0.21, 0.19, d * 0.025)
        }
      }
      if (w > 10 && d > 14) {
        for (let i = 0; i < 4; i++)
          local(0x294965, -w * 0.22, h + 0.77, d * (i - 1.6) * 0.16, w * 0.29, 0.14, d * 0.142)
      }
      local(0xd0cec1, w * 0.15, h + 1.28, 0, w * 0.28, 1.4, d * 0.24)
    }
  }
  gardens(tile, b)
  parkedCars(tile, b)
  for (const [x, z, w, h, style, rotation] of tile.groves)
    b.add('boom' + style, 0xffffff, x, 0, z, w, h, w, rotation, painted)
  tile.detail = new T.Group()
  b.finish(tile.detail)
  tile.group.add(tile.detail)
}

export function buildWorld(scene, data, inventory) {
  const sites = buildPlaces(scene, inventory)
  landscape(scene, data)
  landmarks(scene)
  portals(scene)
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
        gardens: [],
        far: new Batch(),
        buildings: [],
        group: new T.Group(),
        low: new T.Group(),
      })
    return tiles.get(key)
  }
  ribbons(scene, data, getTile)
  shopfronts(data, getTile)
  const roofs = mergeSurvey(roofData('home'), extraData('home'))
  const custom = locality(data, getTile, new Set(roofs.map((r) => r[0])))
  const exceptions = data.footprints
    .filter(([, , name]) => name === 'Eemhuis' || name === 'Prodentfabriek')
    .map(([id]) => id)
  const protectedIds = new Set([...custom, ...sites.replaced, ...data.moorings, ...exceptions])
  const replaced = coreReplacements(data)
  for (const id of replaced) protectedIds.add(id)
  const traits = coreServices(data, getTile, protectedIds, roofs)
  const precise = civicBuildings(roofs, getTile, data.blocks, protectedIds, traits, true)
  for (const id of replaced) precise.add(id)
  for (const id of extraData('home').b || []) if (protectedIds.has(id)) precise.add(id)
  for (const id of extraData('home').i || []) if (protectedIds.has(id)) precise.add(id)
  const shapes = cityBlocks(
    scene,
    { ...data, footprints: data.footprints.filter(([id]) => !precise.has(id)) },
    getTile,
  )
  for (const id of precise) shapes.add(id)
  const garden = gardenSpace(data.blocks, [
    ...data.roads.map(([w, p]) => [Math.abs(w), p]),
    ...data.rail.map((p) => [5, p]),
    ...data.streets.filter(([k]) => k !== 'auto').map(([, p]) => [2.2, p]),
    ...data.land.filter(([k]) => k === 0).map(([, p]) => [1, p]),
  ])
  for (const id of custom) shapes.add(id)
  for (const id of data.moorings) shapes.add(id)
  const plan = gardenPlans(
    data.blocks,
    data.land.filter(([k]) => k === 0).map(([, p]) => [p]),
    [...data.roads.map(([w, p]) => [30, p, Math.abs(w)]), ...data.rail.map((p) => [40, p, 5])],
  )
  const preferred = new Map(data.gardens)
  for (const [id, row] of data.blocks.entries()) {
    if (
      !row[6] ||
      precise.has(id) ||
      custom.has(id) ||
      sites.replaced.has(id) ||
      Math.hypot(row[0] - 108, row[1] - 375) < 97
    )
      continue
    if (plan(getTile(...row), row, id)) continue
    const side = preferred.get(id) || 1
    const front = garden(id, side),
      back = garden(id, -side)
    const sign = (front >= 2.6 && preferred.has(id)) || front >= back ? side : -side
    const length = sign === side ? front : back
    if (length >= 2.6) getTile(row[0], row[1]).gardens.push([row, id, sign, length])
  }
  data.blocks.forEach((block, i) => {
    if (!sites.replaced.has(i) && !shapes.has(i))
      town(getTile(block[0], block[1]), block, inventory.surfaces[i], inventory.historicCentre)
  })
  const fields = []
  for (let i = -3; i <= 5; i++)
    for (let j = -4; j <= 1; j++) {
      const key = i + ',' + j
      const obj = objectsAt(key)
      for (const row of [...(obj.running || []), ...(obj.arena || []), ...(obj.rugby || [])])
        fields.push(['reserved', ...row])
      fields.push(...(extraData(key).s || []), ...(outsideData(key).game || []))
    }
  const onPitch = pitchMask(fields)
  for (const [x, z] of data.trees) {
    if (onPitch(x, z)) continue
    if (sites.occupied(x, z)) continue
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
    finishGardens(tile)
    tile.basic.finish(tile.group)
    gardens(tile, tile.simple, true)
    tile.simple.finish(tile.medium)
    tile.group.add(tile.medium)
    tile.far.finish(tile.low, false)
    scene.add(tile.group, tile.low)
  }
  return (x, z, dist, uploadRadius = Infinity) => {
    sites.update(x, z, dist)
    for (const tile of tiles.values()) {
      const r = Math.hypot(x - tile.x, z - tile.z)
      const near = r < uploadRadius && r < Math.max(930, Math.min(2150, dist * 1.19)) && dist < 4200
      tile.group.visible = near
      tile.low.visible = !near && r < Math.max(1600, dist * 1.5)
      const close =
        near && r < (tile.detail?.visible ? 456 : 425) && dist < (tile.detail?.visible ? 1090 : 1010)
      tile.medium.visible = !close
      if (close && !tile.detail) detail(tile)
      if (tile.detail) tile.detail.visible = close
    }
  }
}
