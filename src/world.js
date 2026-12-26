import { towerAt } from './uitzicht.js'
import { trackDetails } from './spoor.js'
import { onRink, sledField } from './winterterrein.js'
import { alignHomes } from './terraces.js'
import { updateBirds, pondLife, gardenBirds } from './birds.js'
import { surveyedSites } from './scenery.js'
import { outdoors } from './trails.js'
import { lanesAt } from './lanes.js'
import { infill, survey, facilities } from './amenities.js'
import { afas } from './destinations.js'
import { switchDetail } from './detail.js'
import { gardenLights, shoppingLights } from './kerst.js'
import { streetDetail, BACKDROP_DISTANCE } from './mapScale.js'
import { terrain as districtTerrain, cellKey } from './terrain.js'
import { inside } from './grounds.js'
import { landmark, heritageAt, flag, atHall } from './heritage.js'
import { objectsAt } from './objectData.js'
import { shopAt } from './etalage.js'
import { coreServices, mergeSurvey } from './landuse.js'
import { outsideData } from './countryside.js'
import { onDeck } from './parkeerdek.js'
import { schoolGround } from './schoolplein.js'
import { snowSurface } from './sneeuwpad.js'
import { pitchMask, playground, keepClear } from './sport.js'
import { extraData } from './facilities.js'
import { civicBuildings, roofData } from './civic.js'
import { historicWindows } from './oldTowns.js'
import { landscapeMaterial } from './seasons.js'
import { portals, tunnelZone } from './crossings.js'
import * as T from 'three'
import { Batch, Path, generator, shade, windowGlass, painted, roofPaint } from './geometry.js'
import { officeMaterial } from './facades.js'
import { buildPlaces } from './architecture.js'
import { gardenPlans, finishGardens } from './plots.js'
import { underDeck, onBridge } from './bridges.js'
import { gardenSpace, parkedCars } from './grounds.js'
import { locality } from './locality.js'
import { roadFinish } from './wegdek.js'
import { grain } from './environment.js'
import { cityBlocks, gardens, shopfronts } from './district.js'
import { landmarks } from './landmarks.js'

const random = generator(47)
const choose = (list) => list[Math.floor(random() * list.length)]
const leaves = [
  0x69ac3d, 0x88be37, 0x469351, 0x4a9f3c, 0xa1c93d, 0x317d4c, 0x6da843, 0x6ca936, 0xacc448, 0x88aa33,
  0x409a45, 0x4da549, 0x91bd3f, 0xffadb3,
]
const colors = [0x358e9d, 0x62a146, 0xb6d95a, 0xd9d569, 0x97cf57, 0x92ca52, 0xa8c67d, 0xd6b698]
const terrain = landscapeMaterial(
  grain(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, depthWrite: false })),
  true,
  'route',
)

roadFinish(snowSurface(terrain, 'street'), true)
function landscape(scene, data) {
  // Keep the continuous river through Isselt above coarse land-use changes.
  // Reference points identify the existing bank polygons, not new water.
  const reaches = [
    [-1467, -1804],
    [-1737, -2037],
    [-2059, -2241],
  ]
  const river = []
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
    const pond = kind === 0 && points.every(([x, z]) => Math.hypot(x - points[0][0], z - points[0][1]) < 140)
    color.setHex(pond ? 0x388ca0 : colors[kind])
    const ring = points.map(([x, z]) => {
      pos.push(x, kind === 0 ? 0.09 : 0.01 + kind * 0.009, z)
      tint.push(color.r, color.g, color.b)
      return new T.Vector2(x, z)
    })
    const eem = kind === 0 && reaches.some(([x, z]) => points.some(([u, v]) => Math.hypot(u - x, v - z) < 2))
    for (const triangle of T.ShapeUtils.triangulateShape(ring, [])) {
      for (const i of triangle) {
        indices.push(base + i)
        if (eem) river.push(base + i)
      }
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
    landscapeMaterial(grain(new T.MeshLambertMaterial({ color: 0x91c75c }))),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.set(1570, 0, -1085)
  ground.renderOrder = -70
  ground.material.depthWrite = false
  ground.receiveShadow = true
  scene.add(ground)
  const bed = new T.BufferGeometry()
  for (const [name, attribute] of Object.entries(geo.attributes)) bed.setAttribute(name, attribute)
  bed.setIndex(river)
  const eem = new T.Mesh(bed, mesh.material)
  eem.renderOrder = -51
  eem.receiveShadow = true
  eem.visible = false
  scene.add(eem)
  return { ground, eem }
}

// Individual strips share edge normals, including the elevated section over the railway.
import { eemPanden, eemplein } from './eemplein.js'
import { coreReplacements } from './cityObjects.js'
export function cityRoads(scene, roads, land) {
  if (roads.length) ribbons(scene, { roads, land, train: [], streets: [], rail: [] })
}
function ribbons(scene, data, getTile) {
  const { forest } = outdoors(data.land, true)
  const positions = [],
    colors = [],
    layers = new Map(),
    walk = []
  const color = new T.Color()
  function strip(points, width, y, hex, offset = 0, foot = false) {
    const order = y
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
        if (!underDeck(u, v, x, z, y > 0.2))
          indices.push(index - 2, index - 1, index, index, index - 1, index + 1)
      }
      for (const side of [-0.5, 0.5]) {
        const d = offset + width * side * (foot && forest(x, z) ? 0.65 : 1)
        const paved = hex === 0x8c8a83 || hex === 0x6a7280 || hex === 0xbb664d
        walk.push(
          foot || hex === 0xd2ac8f ? 1 + length : paved ? -1 - length : 0,
          d + (paved && hex !== 0xbb664d ? 1.725 : 0),
        )
        positions.push(x - d * Math.sin(angle), y, z + d * Math.cos(angle))
        colors.push(color.r, color.g, color.b)
      }
    }
    return length
  }
  const details = new Batch()
  for (const [width, raw] of data.roads) {
    const p = raw
    const highway = width === 11 || width === 6 ? new Path(p) : null
    const n = highway ? lanesAt(highway, width === 11 ? 20 : 21, highway.length / 2, 0) : 0
    if (n) continue
    const w = width
    // The below-grade OSM pedestrian ways have their own pavement and stairs in the arcade.
    if (
      w === 3 &&
      p.some(([x, z]) => Math.hypot(x + 51.8, z - 117.4) < 0.8 || Math.hypot(x + 90.8, z - 83.5) < 0.5)
    )
      continue
    if (w === 1.65 && p[0][0] === -97.5 && p[0][1] === 92.4) continue
    if (w < 0) strip(p, -w, 0.095, w >= -5.5 ? 0x388ca0 : 0x358e9d)
    else {
      strip(p, w + 1.6, 0.105, 0xe4d2b2, 0, w === 1.65 || w === 3)
      strip(
        p,
        w,
        0.13 + w * 0.003,
        w === 2 ? 0xbb664d : w === 3 || w === 1.65 ? 0xcfac8c : w < 7 ? 0x8c8a83 : 0x6a7280,
        0,
        w === 1.65 || w === 3,
      )
    }
  }
  for (const [mode, points] of data.streets) {
    if (mode === 'voet') strip(points, 1.64, 0.125, 0xd3c2a8, 0, true)
    if (mode === 'winkel') strip(points, 8.35, 0.116, 0xd2ac8f)
  }
  for (const p of data.rail) {
    strip(p, 4.1, 0.24, 0x8e8071)
    trackDetails(new Path(p), (x, z) => getTile(x, z).basic, underDeck, tunnelZone)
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
  details.finish(scene)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('walkUV', new T.Float32BufferAttribute(walk, 2))
  geo.setIndex([...layers.keys()].sort((a, b) => a - b).flatMap((k) => layers.get(k)))
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, terrain)
  // Paint the background footpaths before the tiled street surfaces, independent of camera depth.
  mesh.renderOrder = data.streets.length ? -39.5 : -39
  mesh.receiveShadow = true
  mesh.userData.sharedMaterial = true
  scene.add(mesh)
}

// Dominant wall and roof colours from the detailed model meshes.
const housePalette = {
  huis0: [0xbd6343, 0xba472e],
  huis1: [0xe5a464, 0x43586a],
  huis2: [0xa24532, 0xa83e26],
  huis3: [0xf0d7aa, 0xd66939],
  rijwoning0: [0xbd6144, 0xb84b2f],
  rijwoning2: [0xcf9061, 0x596675],
  rijwoning1: [0x815044, 0x3a4b5a],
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
  const ridge =
    levels || (house ? 8.4 + random() * 2.9 : Math.min(12, 5.5 + Math.min(w, d) * 0.19 + random() * 2))
  const h = house ? ridge * 0.67 : ridge
  const historic = roofType === 2 || Math.hypot(x - cx, z - cz) < radius
  const style =
    values.terraced && !historic
      ? choose(['rijwoning0', 'rijwoning1', 'rijwoning2'])
      : !historic && w < 10 && d < 21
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
  // Keep the random sequence stable for the following lots.
  if (house) {
    random()
    random()
  }
  const [wall, roof] = house
    ? housePalette[style]
    : [facade, choose([0x65768a, 0x84949b, 0xa8533e, 0x47566b])]
  if (historic) tile.basic.box(0xcab29c, x, 0.018, z, w + 2.46, 0.094, d + 5.52, a)
  function shell(g, far) {
    g.box(wall, x, h * 0.5, z, w, h, d, a, far ? undefined : officeMaterial)
    if (!house) g.box(roof, x, h + 0.34, z, w + 0.42, 0.72, d + 0.42, a, roofPaint)
    else if (style.startsWith('rij'))
      g.add('roof', roof, x, h, z, d + 0.5, ridge - h, w + 0.18, a + Math.PI / 2)
    else g.add('roof', roof, x, h, z, w + 0.5, ridge - h, d + 0.55, a)
  }
  shell(house ? tile.simple : tile.basic, false)
  if (tile.low) shell(tile.far, true)
  tile.buildings.push({ x, z, w, d, a, h, house, style, ridge })
}
export function detail(tile, year = 2026) {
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
    if ((house || traditional) && w >= 4 && d >= 5 && h >= 2.6) {
      for (const side of [-1, 1]) {
        const dx = x + c * side * (w * 0.5 + 0.7),
          dz = z + s * side * (w * 0.5 + 0.7)
        if (
          tile.buildings.some((o) => {
            if ((o.x === x && o.z === z) || Math.abs(dx - o.x) > 35 || Math.abs(dz - o.z) > 35) return false
            const u = dx - o.x,
              v = dz - o.z
            return (
              Math.abs(u * Math.cos(o.a) + v * Math.sin(o.a)) < o.w * 0.5 + 1 &&
              Math.abs(v * Math.cos(o.a) - u * Math.sin(o.a)) < o.d * 0.5 + 1
            )
          })
        )
          continue
        const floors = Math.max(1, Math.round(h / 3.3))
        for (let j = 0; j < floors; j++)
          for (const v of [-d * 0.23, d * 0.23]) {
            const y = (h * (j + 0.53)) / floors
            local(0xede4cc, side * (w * 0.5 + 0.03), y, v, 0.12, 1.52, 1.28)
            local(glass, side * (w * 0.5 + 0.11), y, v, 0.07, 1.3, 1.08)
            local(0xffefd7, side * (w * 0.5 + 0.16), y + 0.32, v, 0.06, 0.065, 1.12)
          }
      }
    }
    if (!traditional && year < 1990 && house) {
      // Use the same roof and wall as the mid-distance shell. Modern
      // prefabs have integrated solar panels and aluminium window frames.
      const [wall, roof] = housePalette[style]
      b.box(wall, x, h * 0.5, z, w, h, d, a, officeMaterial)
      if (style.startsWith('rij')) b.add('roof', roof, x, h, z, d + 0.5, ridge - h, w + 0.18, a + Math.PI / 2)
      else b.add('roof', roof, x, h, z, w + 0.5, ridge - h, d + 0.55, a)
    }
    if (traditional || year < 1960 || (house && year < 1990)) {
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
      const flowers = style.startsWith('huis') && Math.abs(Math.round(x * 13 + z * 27)) % 23 === 0
      b.add(flowers ? style + 'Bloemen' : style, 0xffffff, x, 0, z, w, ridge, d, a, painted)
    } else {
      const floors = Math.max(1, Math.round(h / 3.75))
      const size = Math.min(1.25, w / 5.6)
      const floorHeight = h / floors
      for (const sign of [-1, 1]) {
        if (shopAt(tile, x - sign * s * d * 0.5, z + sign * c * d * 0.5)) continue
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
        if (!shopAt(tile, x + c * w * 0.5, z + s * w * 0.5))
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
      if (year >= 2000 && w > 10 && d > 14) {
        for (let i = 0; i < 4; i++)
          local(0x294965, -w * 0.22, h + 0.77, d * (i - 1.6) * 0.16, w * 0.29, 0.14, d * 0.142)
      }
      local(0xd0cec1, w * 0.15, h + 1.28, 0, w * 0.28, 1.4, d * 0.24)
    }
  }
  gardens(tile, b)
  parkedCars(tile, b)
  for (const [x, z, w, h, style, rotation] of tile.groves)
    if (style === 3) {
      b.box(0x74503a, x, h * 0.23, z, 0.33, h * 0.46, 0.33)
      for (let i = 0; i < 3; i++)
        b.add(
          'pine',
          0x316246,
          x,
          h * (0.42 + 0.16 * i),
          z,
          w * (0.95 - 0.17 * i),
          h * 0.53,
          w * (0.95 - 0.17 * i),
          rotation,
        )
    } else b.add('boom' + style, 0xffffff, x, 0, z, w, h, w, rotation, painted)
  tile.detail = new T.Group()
  b.finish(tile.detail)
  tile.group.add(tile.detail)
}

import { shed } from './berging.js'
export function buildWorld(scene, data, inventory) {
  const sites = buildPlaces(scene, inventory)
  const backing = landscape(scene, data)
  const showLandmarks = landmarks(scene)
  const infrastructure = new T.Group()
  scene.add(infrastructure)
  portals(infrastructure, data.roads)
  data.specialSites = sites
  const tiles = new Map()
  // The permanent batches combine unrelated fixtures, roofs and offices.
  // Historical tiles draw individual dated structures in their place.
  let since = 2026
  function getTile(x, z) {
    const tx = Math.floor(x / 160) * 160 + 80,
      tz = Math.floor(z / 160) * 160 + 80
    const key = tx + ',' + tz + ',' + since
    if (!tiles.has(key))
      tiles.set(key, {
        since,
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
  ribbons(infrastructure, { ...data, roads: data.busWays || [] }, getTile)
  shoppingLights(
    getTile,
    data.streets.filter(([k]) => k === 'winkel').map(([, p]) => [p, 4.55]),
  )
  const roofs = mergeSurvey(roofData('home'), extraData('home'))
  const fields = [],
    play = []
  for (let i = -3; i <= 5; i++)
    for (let j = -4; j <= 1; j++) {
      const key = i + ',' + j
      const obj = objectsAt(key)
      play.push(
        ...(extraData(key).p || []).filter((row) => row[0] === 24),
        ...(obj.zooPlay || []).map(([x, z, r]) => [24, x, z, null, r]),
      )
      for (const row of [...(obj.running || []), ...(obj.arena || []), ...(obj.rugby || [])])
        fields.push(['reserved', ...row])
      fields.push(...(extraData(key).s || []), ...(outsideData(key).game || []))
    }
  const onPitch = pitchMask(fields)
  const clearTrees = (x, z) =>
    schoolGround(x, z) || keepClear(x, z) || onDeck(x, z, 2.4) || onPitch(x, z, 3.8) || playground(x, z, play)
  data.clearTrees = clearTrees
  const custom = locality(data, getTile, new Set(roofs.map((r) => r[0])), clearTrees)
  const exceptions = data.footprints
    .filter(([, , name]) => name === 'Eemhuis' || name === 'Prodentfabriek')
    .map(([id]) => id)
  const protectedIds = new Set([...custom, ...sites.replaced, ...data.moorings, ...exceptions])
  alignHomes(
    data.blocks,
    data.roads.filter(([w]) => w >= 4 && w < 11).map(([, p]) => p),
  )
  const misplaced = data.blocks.flatMap(([x, z, w, d], id) =>
    onBridge(x, z, w, d) || districtTerrain(cellKey(x, z)).mask?.some((r) => inside(x, z, r)) ? [id] : [],
  )
  for (const id of misplaced) protectedIds.add(id)
  const replaced = coreReplacements(data)
  const coreData = {}
  for (let i = -3; i <= 5; i++)
    for (let j = -4; j <= 1; j++) {
      const region = survey(i + ',' + j)
      for (const row of region.sights || []) (coreData.sights ??= []).push(row)
      for (const name of [
        'chain',
        'showroom',
        'shop',
        'mall',
        'sport',
        'visitor',
        'fuel',
        'kas',
        'bedrijf',
      ]) {
        for (const row of region[name] || []) {
          const [x, z] = row
          if (x > -2180 && x < 5320 && z > -3840 && z < 1670) (coreData[name] ??= []).push(row)
        }
      }
    }
  since = 2021
  afas(getTile(2417, 1341))
  since = 2026
  data.blocks.forEach(([x, z], i) => {
    if (towerAt(x, z)) {
      sites.replaced.add(i)
      replaced.add(i)
    }
    if (Math.hypot(x - 2417.5, z - 1340.8) < 3) replaced.add(i)
  })
  since = 2026
  eemplein(data, getTile)
  since = 2026
  for (const id of eemPanden.keys()) {
    protectedIds.add(id)
    replaced.add(id)
  }
  const remove = new Set(protectedIds)
  surveyedSites(coreData, getTile, data.blocks, remove, true)
  facilities(
    'home',
    coreData,
    data.blocks,
    getTile,
    remove,
    roofs,
    data.roads.map(([, p]) => new Path(p)),
  )
  for (const id of remove) if (!protectedIds.has(id)) replaced.add(id)
  infill(
    survey('home'),
    getTile,
    true,
    (x, z) => Math.hypot(x - 14, z + 130) < 4 || sites.occupied(x, z) || atHall(x, z),
  )
  for (const id of replaced) protectedIds.add(id)
  const register = heritageAt('home')
  const hospital = data.footprints.find((r) => r[2] === 'Sint Pieters en Bloklands Gasthuis')[0]
  protectedIds.add(hospital)
  landmark(getTile(-150, -270), 'town')
  landmark(getTile(-130, -420), 'gas')
  flag(getTile(-150, -270).basic, -199, -299, 0)
  const shopFaces = []
  const traits = coreServices(data, getTile, protectedIds, roofs, shopFaces)
  shopfronts(data, getTile, shopFaces)
  for (const [id, bits] of register) {
    const info = (traits[id] ??= {})
    if (bits & 1) info.historic = true
    if (bits & 2) info.kind = 9
  }
  const precise = civicBuildings(roofs, getTile, data.blocks, protectedIds, traits, true)
  precise.add(hospital)
  const stout = data.blocks.findIndex(([x, z]) => Math.hypot(x - 4352.5, z - 152.2) < 2)
  if (stout >= 0) precise.add(stout)
  for (const id of misplaced) precise.add(id)
  for (const id of replaced) precise.add(id)
  for (const id of extraData('home').b || []) if (protectedIds.has(id)) precise.add(id)
  for (const id of extraData('home').i || []) if (protectedIds.has(id)) precise.add(id)
  const shapes = cityBlocks(
    scene,
    {
      ...data,
      footprints: data.footprints
        .filter(([id]) => !precise.has(id))
        .map((r) => (register.get(r[0]) & 1 && !r[2] ? [r[0], r[1], 'Historisch', 'brick'] : r)),
    },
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
  pondLife(
    data.land.filter(([k]) => k === 0).map(([, p]) => [p]),
    getTile,
    generator(713),
    420,
  )
  const preferred = new Map(data.gardens)
  function gardenFor(tile, id, row) {
    if (
      !row[6] ||
      precise.has(id) ||
      custom.has(id) ||
      sites.replaced.has(id) ||
      Math.hypot(row[0] - 108, row[1] - 375) < 97
    )
      return
    if (plan(tile, row, id)) return
    const side = preferred.get(id) || 1
    const front = garden(id, side),
      back = garden(id, -side)
    const sign = (front >= 2.6 && preferred.has(id)) || front >= back ? side : -side
    const length = sign === side ? front : back
    if (length >= 2.6) tile.gardens.push([row, id, sign, length])
  }
  // Draw only gardens belonging to surviving houses when travelling back.
  since = 2026
  for (const [id, row] of data.blocks.entries())
    if (row[6] && row[2] * row[3] > 55) gardenFor(getTile(...row), id, row)
  since = 0
  // Only bespoke structures remain in the always-loaded detail layer.
  data.drawHouse = (part, id, block, home, historical) => {
    if (sites.replaced.has(id) || shapes.has(id)) return
    if (home && !traits[id]?.historic && block[6] !== 2) return shed(part(...block).basic, block, home)
    const aligned = data.blocks[id]
    if (aligned[6] && (historical || aligned[2] * aligned[3] <= 55)) gardenFor(part(...block), id, aligned)
    block[4] = aligned[4]
    block.terraced = aligned.terraced
    town(part(block[0], block[1]), block, inventory.surfaces[id], inventory.historicCentre)
  }
  for (const [x, z] of data.trees) {
    if (onRink(x, z) || sledField(x, z)) continue
    if (tunnelZone(x, z, 2.1) || clearTrees(x, z) || atHall(x, z)) continue
    if (sites.occupied(x, z) || towerAt(x, z, 5)) continue
    if (Math.abs(x + 121) < 25 && Math.abs(z + 553) < 26) continue
    const { basic: ground, simple: basic, far, groves } = getTile(x, z)
    const h = (4.8 + random() * 8.5) * (x > 2260 && x < 2820 && random() < 0.48 ? 0.48 : 1)
    const w = h * (0.48 + random() * 0.38)
    const col = choose(leaves)
    const type = col !== 0xffadb3 && random() < 0.14 ? 'pine' : 'ball'
    groves.push([
      x,
      z,
      w,
      h,
      col === 0xffadb3 ? 2 : random() < 0.5 ? (type === 'pine' ? 3 : 1) : type === 'pine' ? 3 : 0,
      random() * 6.28,
    ])
    basic.box(0x86563d, x, h * 0.25, z, 0.66, h * 0.5, 0.66)
    basic.add(type === 'pine' ? 'pine' : 'crown', col, x, h * 0.69, z, w, h * 0.79, w)
    if (type === 'ball' && h > 7) {
      basic.add('leafCluster', col, x + w * 0.29, h * 0.57, z + w * 0.15, w * 0.78, h * 0.55, w * 0.73)
      basic.add('leafCluster', col, x - w * 0.32, h * 0.64, z - w * 0.17, w * 0.65, h * 0.5, w * 0.66)
    }
    ground.add('disc', 0x284432, x + 0.5, 0.18, z, w * 1.14, 1, w * 0.88, 0, shade)
    random()
    far.add(type === 'pine' ? 'pine' : 'farTree', col, x, h * 0.5, z, w, h, w)
  }
  for (const tile of tiles.values()) {
    ;(data.yearGardens ??= []).push(...(tile.seasonGardens || []))
    gardenBirds(tile)
    finishGardens(tile)
    tile.basic.finish(tile.group)
    gardens(tile, tile.simple, true)
    ;(data.playGardens ??= []).push(...(tile.playGardens || []))
    tile.simple.finish(tile.medium)
    tile.group.add(tile.medium)
    tile.far.finish(tile.low, false)
    tile.trees = tile.low.children.filter((o) => ['pine', 'farTree'].includes(o.userData.kind))
    scene.add(tile.group, tile.low)
  }
  return (x, z, dist, uploadRadius = Infinity, treeFraction = 0.62, winter = false, period) => {
    backing.ground.visible = dist <= BACKDROP_DISTANCE
    backing.eem.visible = backing.ground.visible && period?.year < 1982
    shade.opacity = winter ? 0.035 : 0.2
    sites.update(x, z, dist, period?.year)
    showLandmarks(period?.year)
    infrastructure.visible = !period
    const now = performance.now(),
      deadline = now + 4
    let built = false
    for (const tile of tiles.values()) {
      if (period && tile.since > period.year) {
        tile.group.visible = tile.low.visible = false
        continue
      }
      const r = Math.hypot(x - tile.x, z - tile.z)
      const near =
        r < uploadRadius &&
        r < Math.max(930, Math.min(2150, dist * 1.19)) &&
        dist < 4400 - r * 0.27 + (tile.group.visible ? 120 : 0)
      tile.group.visible = near
      gardenLights(tile, winter, near && r < 850 && dist < 1400)
      updateBirds(tile, now / 1000, near && r < 650 && dist < 1200)
      tile.low.visible = !near && r < Math.max(1600, dist * 1.5)
      let close = near && streetDetail(r, dist, tile.detail?.visible)
      if (close && !tile.detail) {
        if (built && performance.now() >= deadline) close = false
        else {
          detail(tile)
          built = true
        }
      }
      if (tile.low.visible)
        for (const trees of tile.trees) trees.count = Math.ceil(trees.instanceMatrix.count * treeFraction)
      switchDetail(tile, close, now)
    }
    return tiles
  }
}
