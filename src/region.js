import { junctions, position } from './junctions.js'
import { botanicalGardens } from './parkScenery.js'
import { matchLine, wayIndex } from './trackMatch.js'
import { buildingObjects, artworks, fortOutlets } from './cityObjects.js'
import { habitats } from './habitats.js'
import { plazas, hof, bridgeTraffic, localObstacles, protectBanks } from './streetDetail.js'
import { athletics, airfield, flightsAndRacing } from './raceways.js'
import { objectsAt, hasDetails } from './objectData.js'
import { siteBuildings, churchSites, groundsDetail } from './siteModels.js'
import { neighbourhood, alignTraffic, localSurroundings, picnics, equestrian } from './neighbourhood.js'
import { pavement, streetObjects, shuttles } from './publicSpace.js'
import { fleet } from './flotilla.js'
import { landmarksForPark } from './parkBuildings.js'
import { visitors } from './visitors.js'
import { industry, workshops } from './industry.js'
import { districtData, underDeck, drawBridges } from './bridges.js'
import { gardenPlans, finishGardens, available } from './plots.js'
import { outsideData, localLines, joinWays, estates, grove, thicket, carStock } from './countryside.js'
import { recreation, tractor } from './recreation.js'
import { chairlift, parkRides, reserveTrack, parkPaths } from './rides.js'
import { extraData, furniture } from './facilities.js'
import { mergeSurvey, storefronts, farmBuildings } from './landuse.js'
import { pitchMask } from './sport.js'
import { localSurfaces, outdoors } from './outdoors.js'
import { parkLodging } from './camping.js'
import { civicBuildings, roofData } from './civic.js'
import { animals, flock, landscape, localVisitors } from './nature.js'
import { moorings } from './vessels.js'
import { localHistory, historicHouse, specialBlock } from './oldTowns.js'
import { lift, elevationAt, onShore, terrainGeometry, coastalTerrain, groundRelief } from './relief.js'
import { landscapeMaterial } from './seasons.js'
import { waterWidth, localBanks, hasBank } from './water.js'
import { roadLanes } from './busLane.js'
import { OVERVIEW_DISTANCE } from './mapScale.js'
import * as T from 'three'
import { gunzipSync, strFromU8 } from 'fflate'
import { Batch, Path, generator } from './geometry.js'
import { town, detail } from './world.js'
import { inside, gardenSpace, parking } from './grounds.js'
import { holidayPark, inPark, gardenCabin } from './locality.js'
import { platforms } from './platforms.js'
import { cityBlocks, gardens } from './district.js'
import { buildPlaces } from './architecture.js'
import { attractions, heritage } from './attractions.js'

export const inCore = (x, z) => x > -2180 && x < 5320 && z > -3840 && z < 1670
export const inRegion = (x, z) => x > -145000 && x < 129000 && z > -161000 && z < 162000
const depth = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide })
const terrain = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, depthWrite: false })
const landMaterial = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, depthWrite: false })
// Fine joints on civic squares fade below pixel resolution.
const paving = landMaterial.clone()
paving.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec2 tileXZ;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n tileXZ=position.xz;')
  shader.fragmentShader =
    'varying vec2 tileXZ;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
 #include <color_fragment>
 vec2 grid=tileXZ*vec2(1.7,2.4);
 vec2 feather=max(fwidth(grid),vec2(.001));
 grid.x+=mod(floor(grid.y),2.)*.5;
 vec2 line=abs(fract(grid+.5)-.5);
 vec2 joints=1.-smoothstep(vec2(.01),.025+feather,line);
 float closeUp=1.-smoothstep(.17,.65,max(feather.x,feather.y));
 diffuseColor.rgb*=1.-.19*closeUp*max(joints.x,joints.y);
 `,
    )
}
landscapeMaterial(paving, false)
const heather = landMaterial.clone()
heather.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec2 heathXZ;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n heathXZ=position.xz;')
  shader.fragmentShader =
    `varying vec2 heathXZ;
    // Smooth, non-periodic colour in map coordinates. Filter each scale
    // before it gets smaller than a pixel, including at a grazing angle.
    float heathHash(vec2 p) {
      vec3 a = fract(p.xyx * vec3(.1031,.1030,.0973));
      a += dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float heathNoise(vec2 p) {
      vec2 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      float n=mix(mix(heathHash(i),heathHash(i+vec2(1,0)),f.x),
                  mix(heathHash(i+vec2(0,1)),heathHash(i+vec2(1,1)),f.x),f.y);
      return mix(n,.5,smoothstep(.22,.85,length(fwidth(p))));
    }
    ` +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
  #include <color_fragment>
  vec2 pHeath=heathXZ;
  float bloom=.46*heathNoise(pHeath/39.)+.34*heathNoise(pHeath/11.)+
              .14*heathNoise(pHeath/3.2)+.06*heathNoise(pHeath/.7);
  diffuseColor.rgb=mix(vec3(.267,.143,.176),vec3(.459,.226,.388),bloom);
  `,
    )
}
landscapeMaterial(heather, false)
landscapeMaterial(terrain)
landscapeMaterial(landMaterial)
const shades = [
  0, 0x378ca0, 0x5d9c50, 0xa18b92, 0xeccd8f, 0x71a879, 0x99c25a, 0x94bd54, 0xc0c866, 0x74af54, 0xa9c97c,
  0xb7b5a8, 0x61aa58, 0x8c9497, 0x7fbb5e, 0xeed89c, 0xb5c56b, 0x7d994d, 0x9c8688, 0x9fa65b,
]
const roadWidths = [10.8, 5.5, 9, 5.5, 8, 5.5, 7.8, 5, 6.6, 4.7, 5.8, 4, 5.5, 6, 6, 2.4, 1.8, 1.6, 4.2]
const inner = (v) => Uint8Array.from(atob(v), (c) => c.charCodeAt(0))
export function unpackCell(encoded) {
  const raw = gunzipSync(inner(encoded))
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength)
  const length = view.getUint32(0, true)
  const blocks = []
  for (let i = 4; i < length + 4; i += 8) {
    const height = raw[i + 7]
    blocks.push([
      view.getUint16(i, true) * 0.5,
      view.getUint16(i + 2, true) * 0.5,
      raw[i + 4],
      raw[i + 5],
      (raw[i + 6] * Math.PI) / 255,
      height & 127,
      height >> 7,
    ])
  }
  const [features, outlines] = JSON.parse(strFromU8(raw.subarray(length + 4)))
  return { blocks, features, outlines }
}
function groundMesh(features, group, seed, trees, tx, tz, distant = false, lines = []) {
  // Separate land from elevated roads. Draw the fills from broad land use to
  // local vegetation, water and parking without touching the 3D depth buffer.
  const env = landscape(tx + ',' + tz)
  const fills = new Map(),
    roads = Array.from({ length: 6 }, () => [])
  const positions = [],
    colors = [],
    tone = new T.Color()
  function vertex(x, y, z) {
    positions.push(x, y, z)
    colors.push(tone.r, tone.g, tone.b)
  }
  const relief = groundRelief(tx, tz, distant)
  if (relief) {
    // Occlude the far slope before drawing the ordered surface layers. Allow
    // a small tolerance for the independently tessellated road/field meshes.
    const solid = new T.Mesh(relief, depth)
    solid.userData.land = solid.userData.sharedMaterial = true
    solid.renderOrder = -78
    solid.position.y = distant ? -5.0 : -1.7
    group.add(solid)
    const land = new T.Mesh(relief, landMaterial)
    land.userData.land = true
    land.renderOrder = -74
    land.receiveShadow = true
    group.add(land)
  }
  const polygons = localBanks(tx + ',' + tz)
  for (const [outer, ...islands] of polygons) {
    const points = (ring) => ring.slice(0, -1).map(([x, z]) => new T.Vector2(x, z))
    const contour = points(outer),
      holes = islands.map(points).filter((p) => p.length > 2)
    if (contour.length < 3) continue
    const tris = T.ShapeUtils.triangulateShape(contour, holes),
      start = positions.length / 3
    tone.setHex(shades[1])
    for (const ring of [contour, ...holes]) for (const point of ring) vertex(point.x, 0.085, point.y)
    if (!fills.has(15)) fills.set(15, [])
    const water = fills.get(15)
    for (const tri of tris) for (const id of tri) water.push(start + id)
  }
  const banks = features
    .filter(([k]) => k === 1)
    .map(([, p]) => p)
    .concat(polygons.map((p) => p[0]))
  function strip(pts, w, h, col, offset = 0) {
    // Fixed painter order, even when two crossing ways have identical heights.
    const indices = roads[h < 0.1 ? 0 : h <= 0.103 ? 1 : h < 0.12 ? 2 : h < 0.145 ? 3 : h < 0.25 ? 4 : 5]
    tone.setHex(col)
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i],
        a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(pts.length - 1, i + 1)]
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
      const index = positions.length / 3
      if (i && (h < 0.1 || !underDeck(a[0], a[1], x, z, h > 0.19)))
        indices.push(index - 2, index - 1, index, index, index - 1, index + 1)
      const width = w < 0 ? waterWidth(-w, x, z, banks) : w
      for (const side of [-0.5, 0.5]) {
        const d = offset + side * width
        const cap =
          h >= 0.1 && h < 0.145 && !offset
            ? (i === 0 ? -1 : i === pts.length - 1 ? 1 : 0) * Math.min(0.6, width * 0.29)
            : 0
        vertex(
          x - Math.sin(angle) * d + Math.cos(angle) * cap,
          h,
          z + Math.cos(angle) * d + Math.sin(angle) * cap,
        )
      }
    }
  }
  for (const [p] of objectsAt(tx + ',' + tz).linie || []) {
    // Separate belts put vertices at the foot and shoulders of the narrow dike.
    for (const side of [-1, 1]) {
      strip(p, 9.3, 0.101, side < 0 ? 0x82aa60 : 0x73995a, 7.35 * side)
      strip(p, 2.7, 0.101, 0x93af60, 1.35 * side)
    }
  }
  for (const [k, p] of lines) {
    if (k < 0) {
      strip(p, -k / 10, 0.089, 0x378ca0)
      continue
    }
    strip(
      p,
      k === 1 ? 2.76 : k === 2 ? 3.05 : k === 4 ? 1.83 : 1.55,
      k === 4 ? 0.15 : 0.1025,
      k === 1 ? 0xb5a481 : k === 2 ? 0xa9a396 : k === 3 ? 0xcbbaa2 : 0xe1cfad,
    )
  }
  const moving = [],
    corridors = []
  // A tile owns its own streets and houses. Only visible tiles reach the GPU.
  for (const [k, pts, holes, colorOverride, order] of features) {
    if (distant && k > 32 && k < 40) continue
    if (!distant && (k === 20 || k === 40)) {
      const px = pts.map((p) => p[0]),
        pz = pts.map((p) => p[1])
      corridors.push({
        path: new Path(pts),
        margin: k === 20 ? 6 : 1.9,
        left: Math.min(...px),
        right: Math.max(...px),
        top: Math.min(...pz),
        bottom: Math.max(...pz),
      })
    }
    if (k < 20) {
      if (pts.length < 4) continue
      const priority =
        order ??
        (k === 19 ? 9.5 : k >= 15 ? 1.8 : k === 10 || k === 11 ? k - 11 : k === 1 ? 15 : k === 13 ? 16 : k)
      if (!fills.has(priority)) fills.set(priority, [])
      const fill = fills.get(priority)
      const ring = pts.slice(0, -1).map(([x, z]) => new T.Vector2(x, z))
      const h = k === 13 ? 0.096 : k === 1 ? 0.085 : k === 10 || k === 11 ? 0.005 : 0.012 + 0.004 * k
      const first = positions.length / 3
      tone.setHex(colorOverride ?? shades[k])
      if (k === 5 && (tx < -36 || tz < -104)) {
        const sample = ring.reduce((a, p) => a.add(p), new T.Vector2()).divideScalar(ring.length)
        if (!onShore(sample.x, sample.y)) tone.setHex(0x56b6be)
      }
      if (k === 3 && env.park) tone.setHex(0x99828a)
      if (k >= 15 && k !== 19 && !colorOverride) tone.multiplyScalar(0.94 + seed() * 0.11)
      if (k === 8 || k === 7) tone.multiplyScalar(0.84 + 0.25 * seed())
      const gaps = Array.isArray(holes)
        ? holes.map((p) => p.slice(0, -1).map(([x, z]) => new T.Vector2(x, z)))
        : []
      const triangles = T.ShapeUtils.triangulateShape(ring, gaps)
      const points = gaps.length ? [ring, ...gaps].flat() : ring
      for (const { x, y } of points) vertex(x, h, y)
      for (const tri of triangles) {
        for (const v of tri) fill.push(first + v)
        if (distant || colorOverride) continue
        const scrub = k === 3 || k === 19 || (env.park && (k === 4 || k === 5 || k === 7))
        if (!scrub && k !== 2 && k !== 9 && k !== 17 && k !== 16) continue
        const [a, b, c] = tri.map((i) => points[i])
        const forest = env.park || (Math.abs(tx - 19) <= 1 && Math.abs(tz - 9) <= 1)
        const n = Math.min(
          forest ? 150 : 73,
          Math.floor(
            Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) /
              (scrub ? (k === 4 ? 1180 : 420) : k === 2 ? (forest ? 130 : 260) : k === 17 ? 392 : 810) +
              seed(),
          ),
        )
        for (let i = 0; i < n; i++) {
          const u = Math.sqrt(seed()),
            v = seed()
          trees.push([
            a.x * (1 - u) + b.x * u * (1 - v) + c.x * u * v,
            a.y * (1 - u) + b.y * u * (1 - v) + c.y * u * v,
            k,
          ])
        }
      }
    } else if (k >= 41) strip(pts, -k, 0.09, 0x358e9d)
    else if (k === 40) {
      strip(pts, 4, 0.205, 0x847970)
      for (const sign of [-1, 1]) strip(pts, 0.24, 0.28, 0x363f50, 0.86 * sign)
    } else {
      const w = roadWidths[k - 20]
      strip(pts, w + 1.6, 0.102, 0xe4d2b2)
      strip(
        pts,
        w,
        0.112 + 0.001 * (37 - k),
        k === 36 || k === 37
          ? 0xe3c996
          : k === 35
            ? 0xc5795b
            : k === 33
              ? 0xd4b191
              : k < 27
                ? 0x606d7a
                : 0x858681,
      )
      if (k < 27) strip(pts, 0.15, 0.149, 0xffeed3)
      if (k === 20) for (const side of [-1, 1]) strip(pts, 0.22, 0.151, 0xfff0cc, side * 4.74)
      if (!distant && k !== 34 && k !== 20 && k !== 21) {
        const path = new Path(pts)
        if (path.length > 9 && k !== 38) moving.push({ path, kind: k, seed: seed() })
        if (path.length > 22 && [30, 31, 32, 35, 36, 37, 38].includes(k)) {
          const p = path.at(path.length / 2)
          const local = inPark(p.x, p.z) ? 'camp' : localVisitors(env, p)
          if (local && (k !== 38 || local === 'camp')) {
            const slow = k === 30 || k === 31 || k === 32 || k === 38
            const density = local === 'camp' ? 148 : 380
            if (slow || k !== 35)
              moving.push({
                path,
                kind: 36,
                seed: seed(),
                density,
                edge: slow ? roadWidths[k - 20] * 0.46 : 0.37,
              })
            if (slow || k === 35)
              moving.push({
                path,
                kind: 35,
                seed: seed(),
                density: density * 1.6,
                edge: slow ? -roadWidths[k - 20] * 0.34 : 0.4,
              })
          }
        }
      }
    }
  }
  const dyke = !!objectsAt(tx + ',' + tz).dyke
  const flat =
    !dyke &&
    Array.from({ length: 9 }, (_, i) =>
      elevationAt((tx + (i % 3) * 0.5) * 1000, (tz + Math.floor(i / 3) * 0.5) * 1000),
    ).every((y) => y === 0)
  const position = new T.Float32BufferAttribute(positions, 3),
    color = new T.Float32BufferAttribute(colors, 3)
  function layer(index, material, order) {
    const geo = flat
      ? new T.BufferGeometry()
      : terrainGeometry(positions, colors, index, distant, coastalTerrain(tx + ',' + tz).length > 0, dyke)
    if (flat) {
      geo.setAttribute('position', position)
      geo.setAttribute('color', color)
      geo.setIndex(index)
      geo.computeVertexNormals()
    }
    const m = new T.Mesh(geo, material)
    m.userData.land = true
    m.renderOrder = order
    m.receiveShadow = true
    group.add(m)
    return m
  }
  const priorities = [...fills.keys()].sort((a, b) => a - b)
  for (const [keys, material, order] of [
    [priorities.filter((k) => k < 1), landMaterial, -60],
    [priorities.filter((k) => k >= 1 && k < 3), landMaterial, -56],
    [[3], heather, -55],
    [priorities.filter((k) => k > 3 && k < 13.9), landMaterial, -54],
    [[13.9], paving, -53],
    [priorities.filter((k) => k > 13.9 && k !== 19.5), landMaterial, -52],
    [[19.5], paving, -36],
  ]) {
    const indices = keys.flatMap((k) => fills.get(k) || [])
    if (indices.length) layer(indices, material, order)
  }
  const mesh = layer(roads.flat(), terrain, -40)
  const obstructs = (x, z, r = 0) =>
    corridors.some((c) => {
      const limit = r + c.margin
      if (x < c.left - limit || x > c.right + limit || z < c.top - limit || z > c.bottom + limit) return false
      return c.path.project(x, z).error < limit
    })
  return {
    mesh,
    moving,
    obstructs,
    piers: features.filter(([k]) => k === 36 || k === 37).map(([, line]) => line),
    rings: [
      ...polygons,
      ...features.filter(([k]) => k === 1).map(([, ring, holes]) => [ring, ...(holes || [])]),
    ],
  }
}
function release(tile) {
  tile.group.removeFromParent()
  tile.group.traverse((o) => {
    if (o.isInstancedMesh) o.dispose()
    else if (o.isMesh) {
      o.geometry.dispose()
      if (
        !o.userData.sharedMaterial &&
        o.material !== terrain &&
        o.material !== landMaterial &&
        o.material !== heather &&
        o.material !== paving
      )
        o.material.dispose()
    }
  })
}
export function localMap(scene, encoded, woods = {}, core) {
  const updatePlatforms = platforms(scene)
  const cache = new Map()
  const docks = moorings(cache)
  const localSites = new Map()
  for (const p of heritage) {
    const key = Math.floor(p.x / 1000) + ',' + Math.floor(p.z / 1000)
    if (!localSites.has(key)) localSites.set(key, [])
    localSites.get(key).push(p)
  }
  const sights = buildPlaces(scene, { global: true, places: attractions })
  const index = JSON.parse(encoded)
  const requested = new Set()
  const loaded = new Map()
  // The download can be one self-contained HTML or the smaller loader with local 5 km packs.
  window.nlKaart = (name, pack) => {
    if (!Object.hasOwn(index, name)) return
    loaded.set(name, pack)
    if (loaded.size > 48) {
      const oldest = loaded.keys().next().value
      loaded.delete(oldest)
      requested.delete(oldest)
    }
  }
  const zoneSize = globalThis.nlAssetRoot ? 5 : 20
  function lookup(u, v, key) {
    const encoded = lookupPack(u, v, key)
    if (encoded) return encoded
    // Pure water and reed cells can be absent from the building/road archive.
    const zone = Math.floor(u / zoneSize) + '_' + Math.floor(v / zoneSize)
    if (!index[zone] || typeof index[zone] === 'object' || loaded.has(zone)) {
      if (
        hasDetails(key) ||
        landscape(key).marsh ||
        hasBank(key) ||
        woods[key] ||
        globalThis.nlLeven?.[key] ||
        globalThis.nlBuiten?.[key] ||
        globalThis.nlBuurt?.[key] ||
        globalThis.nlObjecten?.[key] ||
        globalThis.nlStreek?.[key]
      )
        return true
    }
  }
  function lookupPack(u, v, key) {
    const zone = Math.floor(u / zoneSize) + '_' + Math.floor(v / zoneSize)
    const info = index[zone]
    if (!info) return
    if (typeof info === 'object') return info[key]
    if (typeof __SIM_ONLY__ !== 'undefined' && __SIM_ONLY__ && !globalThis.nlAssetRoot) return
    if (loaded.has(zone)) return loaded.get(zone)[key]
    if (requested.has(zone)) return
    requested.add(zone)
    const script = document.createElement('script')
    script.src = (globalThis.nlAssetRoot || './kaart/') + zone + '.js'
    script.onload = () => script.remove()
    script.onerror = () => {
      script.remove()
      document.getElementById('scale').textContent = 'Kaartdeel ontbreekt'
    }
    document.head.append(script)
  }
  const trackTiles = new Map()
  let coreWays
  function nearbyWays(x, z) {
    if (!inRegion(x, z)) return []
    if (inCore(x, z) && core) {
      coreWays ??= wayIndex([
        ...core.roads.filter(([w]) => w > 0 && w < 10).map(([w, p]) => [w === 2 ? 35 : w <= 3 ? 36 : 30, p]),
        ...core.streets.filter(([k]) => k === 'voet' || k === 'winkel').map(([, p]) => [36, p]),
      ])
    }
    const result = inCore(x, z) && coreWays ? coreWays(x, z) : new Set()
    for (let i = Math.floor((x - 14) / 1000); i <= Math.floor((x + 14) / 1000); i++)
      for (let j = Math.floor((z - 14) / 1000); j <= Math.floor((z + 14) / 1000); j++) {
        const key = i + ',' + j
        if (!trackTiles.has(key)) {
          const value = lookupPack(i, j, key)
          const ways = value
            ? unpackCell(value)
                .features.filter(([k]) => k >= 24 && k <= 38)
                .map(([k, p]) => [k, p])
            : []
          for (const [k, p] of localLines(outsideData(key), i, j))
            if (k > 0 && k !== 2) ways.push([k === 1 ? 37 : 36, p])
          for (const [k, p] of districtData(key).brug || []) ways.push([k, p, true])
          const access = neighbourhood(key).ways || []
          for (const [k, p] of access) if (k === 2) ways.push([35, p, false, k])
          const denied = access.filter(([k]) => k === 3).map(([, p]) => new Path(p))
          if (denied.length)
            for (const way of ways) {
              const segment = new Path(way[1]),
                p = segment.at(segment.length / 2)
              if (
                denied.some((path) => {
                  const q = path.project(p.x, p.z)
                  return q.error < 1.6 && Math.abs(Math.cos(path.at(q.distance).angle - p.angle)) > 0.86
                })
              )
                way[3] = 3
            }
          if (trackTiles.size > 36) trackTiles.delete(trackTiles.keys().next().value)
          trackTiles.set(key, wayIndex(ways))
        }
        for (const s of trackTiles.get(key)(x, z)) result.add(s)
      }
    return result
  }
  async function match(lines, bike, cancelled) {
    // Work in sections, keeping only the local road indices in memory.
    const result = []
    let time = performance.now()
    for (const line of lines) {
      const adjusted = []
      for (let j = 0; j < line.length - 1; j += 380) {
        if (cancelled()) return []
        const section = line.slice(j, j + 381)
        const zones = new Set()
        for (const [x, z] of section) {
          if (!inRegion(x, z)) continue
          for (
            let a = Math.floor((x - 15) / (zoneSize * 1000));
            a <= Math.floor((x + 15) / (zoneSize * 1000));
            a++
          )
            for (
              let b = Math.floor((z - 15) / (zoneSize * 1000));
              b <= Math.floor((z + 15) / (zoneSize * 1000));
              b++
            ) {
              const zone = a + '_' + b
              if (typeof index[zone] === 'number' || typeof index[zone] === 'string') {
                zones.add(zone)
                lookupPack(zoneSize * a, zoneSize * b, '')
              }
            }
        }
        for (let i = 0; i < 100 && [...zones].some((k) => !loaded.has(k)); i++)
          await new Promise((r) => setTimeout(r, 20))
        const points = matchLine(section, bike, nearbyWays)
        if (adjusted.length) adjusted.pop()
        for (const p of points) adjusted.push(p)
        if (performance.now() - time > 20) {
          await new Promise((r) => setTimeout(r, 0))
          time = performance.now()
        }
      }
      if (adjusted.length > 1) result.push(adjusted)
    }
    return result
  }
  const visible = []
  function load(tx, tz, key, distant = false) {
    const encoded = lookup(tx, tz, key)
    const { blocks, features, outlines } =
      encoded === true ? { blocks: [], features: [], outlines: [] } : unpackCell(encoded)
    if (woods[key]) features.push(...JSON.parse(strFromU8(gunzipSync(inner(woods[key])))))
    features.push(...coastalTerrain(key))
    const district = districtData(key),
      community = neighbourhood(key)
    localSurroundings(community, features)
    const wildlife = []
    fleet(district, wildlife)
    shuttles(district, wildlife)
    pavement(district, features)
    const obj = objectsAt(key)
    for (const [type, r, _, holes] of obj.areas || [])
      features.push([
        18,
        r,
        holes,
        { sand: 0xf4dd9e, apron: 0x9c9b92, race: 0x46525b }[type],
        type === 'sand' ? 13.76 : 16.5,
      ])
    for (const r of obj.zooWater || []) features.push([1, r])
    for (const p of obj.squares || []) features.push([18, p, [], 0xbeb1a0, key === '123,-95' ? 19.5 : 13.9])
    if (key === '0,-1') features.push([18, hof, [], 0xb7a58d, 19.5])
    const env = landscape(key)
    const local = distant ? {} : { ...extraData(key) }
    const vents = fortOutlets(obj, local)
    const outside = distant ? {} : { ...outsideData(key) },
      lines = localLines(outside, tx, tz)
    for (const [p] of obj.linie || []) lines.push([4, p])
    for (const ring of outside.d || []) features.push([1, ring])
    if (local.g) features.push(...localSurfaces(local.g))
    if (env.marsh) features.push(...env.marsh)
    if (!distant) {
      if (key === '80,-53') {
        outside.rides ??= []
        for (const row of outside.rides) {
          if (row[3] === 'Old Timers') {
            row[0] = 'cars'
            row[4] = 8
          }
          if (row[3] === 'Sky Sifter') {
            row[0] = 'pendulum_ride'
            row[4] = 14
          }
          if (row[3] === 'Big Wheel') row[4] = 20.45
        }
        outside.rides.push(
          ['drop_tower', 80620, -52015, 'Free Fall', 7, []],
          ['drop_tower', 80569, -52121, 'Sky Tower', 6, []],
          ['carousel', 80594, -52101, 'Gallopers', 6, []],
        )
        wildlife.push(chairlift())
      }
      parkPaths(outside.rides, features, key)
    }
    if (!distant)
      joinWays(
        features,
        lines,
        localBanks(key).map((p) => p[0]),
      )
    const seed = generator(7531 + tx * 1777 + tz * 523)
    const group = new T.Group(),
      trees = []
    scene.add(group)
    docks.changed()
    const { mesh, moving, obstructs, rings, piers } = groundMesh(
      features,
      group,
      seed,
      trees,
      tx,
      tz,
      distant,
      lines,
    )
    if (distant) {
      drawBridges(key, group, true)
      for (const model of wildlife) group.add(model.group)
    }
    if (distant) return { tx, tz, group, mesh, moving, rings, piers, parts: new Map(), distant, wildlife }
    const parts = new Map()
    const part = (x, z) => {
      const u = Math.floor(x / 250),
        v = Math.floor(z / 250),
        key = u * 10000 + v
      if (!parts.has(key)) {
        const t = {
          x: u * 250 + 125,
          z: v * 250 + 125,
          basic: new Batch(),
          simple: new Batch(),
          far: new Batch(),
          medium: new T.Group(),
          group: new T.Group(),
          gardens: [],
          groves: [],
          buildings: [],
        }
        group.add(t.group)
        parts.set(key, t)
      }
      return parts.get(key)
    }
    const tracks = features.filter(([k]) => k === 40).map(([, p]) => new Path(p))
    const railFree = (x, z) => tracks.every((p) => p.project(x, z).error > 4)
    const stock = [...(outside.lot || []), ...(outside.lotMask || [])]
    const inStock = (x, z) =>
      stock.some(([, a, ring, ...holes]) => inside(x, z, ring) && !holes.some((p) => inside(x, z, p)))
    for (const [k, pts] of features)
      if (k === 13) {
        const full = outside.dealer?.some(([x, z]) => inside(x, z, pts))
        parking(pts, part, seed, full, (x, z) => inStock(x, z) || !railFree(x, z))
      }
    for (const lot of outside.lot || []) carStock(lot, part, railFree)
    const reserved = reserveTrack([...(outside.rides || []), ...(outside.trackMask || [])])
    const notRugby = ([, x, z]) => !obj.rugby?.some(([u, v]) => Math.hypot(u - x, v - z) < 35)
    if (obj.rugby) {
      local.s = local.s?.filter(notRugby)
      outside.game = [
        ...(outside.game || []).filter(notRugby),
        ...obj.rugby.map((row) => ['rugby', ...row, 1]),
      ]
    }
    const fields = [...(local.s || []), ...(outside.game || [])]
    for (const [x, z, , , a] of obj.arena || []) {
      const activate = (row) =>
        row[0] === 'soccer' && Math.hypot(row[1] - x, row[2] - z) < 35 ? [...row.slice(0, 6), 1] : row
      local.s = local.s?.map(activate)
      outside.game = outside.game?.map(activate)
      if (!fields.some(([, u, v]) => Math.hypot(u - x, v - z) < 35)) {
        const pitch = ['soccer', x, z, 105, 68, a, 1]
        local.s = [...(local.s || []), pitch]
        fields.push(pitch)
      }
    }
    for (const row of [...(obj.running || []), ...(obj.arena || []), ...(obj.zoo || [])])
      fields.push(['reserved', ...row])
    const onField = pitchMask(fields)
    const preserve = (community.sites || []).filter(
      ([k, name]) =>
        k === 'paddock' ||
        (k === 'graves' && /Sovjet Ereveld|Netherlands American/.test(name)) ||
        k === 'iron',
    )
    if (obj.zooPlay && local.p)
      local.p = local.p.filter(
        ([kind, x, z]) => kind !== 24 || !obj.zooPlay.some(([u, v, r]) => Math.hypot(u - x, v - z) < r + 3),
      )
    const clearOfTrees = (x, z) =>
      obj.zooWater?.some((ring) => inside(x, z, ring)) ||
      obj.gardens?.some(([, , ring]) => inside(x, z, ring)) ||
      obj.zooPlay?.some(([u, v, r]) => Math.hypot(u - x, v - z) < Math.min(9, r)) ||
      preserve.some((row) => inside(x, z, row[7])) ||
      reserved(x, z, 3) ||
      inStock(x, z) ||
      onField(x, z) ||
      outside.herd?.some(([u, v]) => Math.hypot(u - x, v - z) < 18)
    const holiday = tx === 19 && tz === 9
    if (holiday) holidayPark(part)
    const landmarks = buildPlaces(group, {
      places: churchSites(community, localSites.get(key) || [], heritage).filter(
        (p) =>
          !sights.occupied(p.x, p.z) &&
          !inCore(p.x, p.z) &&
          !obj.sites?.some(
            ([k, , x, z]) => ['mosque', 'temple'].includes(k) && Math.hypot(p.x - x, p.z - z) < 35,
          ),
      ),
    })
    const lodging = parkLodging(
      key,
      part,
      rings,
      (x, z) =>
        inCore(x, z) ||
        inPark(x, z) ||
        landmarks.occupied(x, z) ||
        sights.occupied(x, z) ||
        obstructs(x, z, 4.6),
    )
    const roofs = mergeSurvey(roofData(key), local),
      surveyed = new Set(roofs.map(([id]) => id))
    const skip = new Set(),
      describe = localHistory(key),
      traits = []
    for (const [id, b] of blocks.entries()) {
      const x = (b[0] += tx * 1000),
        z = (b[1] += tz * 1000)
      traits[id] = describe(id, b)
      const platform =
        Math.abs((x + 18970) * 0.866 - (z - 7188) * 0.5) < 121 &&
        Math.abs((x + 18970) * 0.5 + (z - 7188) * 0.866) < 215
      if (
        traits[id].hidden ||
        (Math.hypot(x + 23110.5, z - 56399) < 5 && b[2] * b[3] > 3000) ||
        Math.hypot(x + 33754, z + 24348) < 11 ||
        (holiday && (inPark(x, z) || (Math.hypot(x - 19322, z - 9671) < 34 && b[2] * b[3] > 230))) ||
        (platform && b[2] * b[3] < 375) ||
        sights.occupied(x, z) ||
        landmarks.occupied(x, z) ||
        inCore(x, z) ||
        (!surveyed.has(id) && obstructs(x, z, Math.min(b[2], b[3]) * 0.47))
      )
        skip.add(id)
    }
    const waterside = protectBanks(blocks, rings, skip, outlines, part)
    const garden = gardenSpace(
      blocks,
      features.filter(([k]) => k >= 20 || k === 1 || k === 13).map(([k, p]) => [roadWidths[k - 20] || 4, p]),
    )
    const plan = gardenPlans(blocks, rings, features, roadWidths)
    for (const id of obj.reedCabins || []) {
      if (skip.has(id) || !blocks[id] || traits[id].historic || ![0, 2, 3, 4, 16].includes(traits[id].kind))
        continue
      const [x, z, l, w, a, h] = blocks[id]
      if (h > 12 || (traits[id].height && h > 5.5)) continue
      const b = part(x, z).basic,
        angle = a + (l > w ? Math.PI / 2 : 0)
      const width = Math.min(l, w, 8.8),
        length = Math.min(14, Math.max(l, w))
      // Tie the house to a low timber platform on narrow, simplified banks.
      b.box(0x937557, x, 0.19, z, width + 0.86, 0.31, length + 0.9, angle)
      gardenCabin(b, x, z, width, length, angle, generator(x * 26323 + z), false, 0)
      skip.add(id)
    }
    lodging.cabins(blocks, skip, garden)
    for (const [type, x, z, r] of local.e || []) {
      if (['hedge', 'row', 'cup', 'flag'].includes(type)) continue
      for (const [i, [u, v, w, d]] of blocks.entries())
        if (Math.hypot(u - x, v - z) < r * 0.62 && Math.max(w, d) < r * 2.85) skip.add(i)
    }
    const barracks = buildingObjects(obj, blocks, part, skip, rings, outlines, vents)
    siteBuildings(community, blocks, part, skip, traits)
    if (key === '80,-53' || key === '80,-52') {
      const paths = features.filter(([k]) => k >= 20).map(([, p]) => new Path(p))
      // Small groups of trees in open margins, away from rails and queues.
      const plants = generator(93197 + tz)
      for (let j = 0; j < 620; j++) {
        const x = 80280 + plants() * 450,
          z = -52473 + plants() * 626
        if (
          Math.floor(z / 1000) !== tz ||
          Math.abs(0.762 * (x - 80506) - 0.648 * (z + 52164)) > 108 ||
          reserved(x, z, 4) ||
          rings.some(([r]) => inside(x, z, r)) ||
          paths.some((p) => p.project(x, z).error < 4.2) ||
          blocks.some(
            ([u, v, L, W, a]) =>
              L * W < 30000 &&
              Math.abs((x - u) * Math.cos(a) + (z - v) * Math.sin(a)) < L * 0.5 + 2 &&
              Math.abs((z - v) * Math.cos(a) - (x - u) * Math.sin(a)) < W * 0.5 + 2,
          )
        )
          continue
        const b = part(x, z).basic,
          h = 3 + plants() * 5
        b.box(0x71412c, x, h * 0.26, z, 0.38, h * 0.52, 0.38)
        b.add(
          j % 4 ? 'ball' : 'pine',
          [0x639a37, 0x538649, 0x758e32][j % 3],
          x,
          h * 0.68,
          z,
          h * 0.67,
          h * 0.84,
          h * 0.68,
        )
      }
    }
    groundsDetail(community, blocks, features, part, skip, seed, key, rings)
    landmarksForPark(district, blocks, part, skip, plan, garden)
    estates(outside, features, blocks, part, skip, traits, roofs, local)
    for (const [i, [x, z, w, d]] of blocks.entries()) {
      if (reserved(x, z, Math.min(5, Math.min(w, d) * 0.38)) && w * d < 1800) skip.add(i)
    }
    const production = workshops(district, features, blocks, part, skip, traits, roofs, local, outlines)
    farmBuildings(production, blocks, part, skip, traits, roofs, outside.barn)
    storefronts(local, blocks, part, skip, roofs, true)
    for (const id of civicBuildings(roofs, part, blocks, skip, traits)) skip.add(id)
    const footprints = outlines
      .filter(
        ([id]) =>
          !skip.has(id) &&
          (waterside.has(id) || (!traits[id].home && ![8, 13, 15].includes(traits[id].kind))),
      )
      .map(([id, ring]) => {
        const f = traits[id]
        return [
          id,
          ring,
          f.historic
            ? 'Historisch'
            : { 1: 'Fabriek', 7: 'Sportloods', 4: 'Woningen', 6: 'School', 5: 'Ziekenhuis' }[f.kind] || '',
          f.kind === 3 && !f.historic ? 'glass' : 'brick',
        ]
      })
    footprints.push(...barracks)
    const shaped = cityBlocks(group, { blocks, footprints }, part)
    for (const [id, b] of blocks.entries()) {
      if (skip.has(id) || shaped.has(id)) continue
      const [x, z] = b
      const t = part(x, z)
      const f = traits[id]
      if (f.home) {
        historicHouse(t, b, f)
        if (b[6]) plan(t, b, id)
        continue
      }
      if ((!b[6] && (b[2] * b[3] >= 360 || f.historic || f.kind > 0)) || [8, 13, 15].includes(f.kind)) {
        specialBlock(t, b, f)
        continue
      }
      town(t, b, null, [0, 0, 0], seed)
      if (b[6] && !plan(t, b, id)) {
        const left = garden(id, -1),
          right = garden(id, 1)
        if (Math.max(left, right) > 3.2) t.gardens.push([b, id, left > right ? -1 : 1, Math.max(left, right)])
        if (Math.min(left, right) > 3.5)
          t.gardens.push([b, id, left <= right ? -1 : 1, Math.min(left, right)])
      }
    }
    alignTraffic(community, features, moving, seed, wildlife)
    picnics(community, features, blocks, rings, wildlife, seed)
    equestrian(community, part, wildlife, blocks, features)
    visitors(district, features, moving, wildlife, rings, blocks, part, seed)
    industry(
      district,
      features,
      blocks,
      part,
      wildlife,
      (x, z) => inStock(x, z) || reserved(x, z, 8) || onField(x, z) || rings.some(([r]) => inside(x, z, r)),
      tx,
      tz,
    )
    outdoors(group, local, part, rings, wildlife, blocks, tx, tz, obstructs, clearOfTrees)
    furniture(local.p, part, features)
    const streets = [...features, ...lines.filter(([k]) => k > 0).map(([k, p]) => [k === 4 ? 35 : 36, p])]
    streetObjects(district, streets, blocks, part, wildlife, rings)
    bridgeTraffic(
      moving,
      streets.filter(([k]) => k >= 22 && k <= 32).map(([, p]) => new Path(p)),
    )
    const obstacles = localObstacles(blocks, rings)
    const ways = streets
      .filter(([k]) => k >= 20 && k <= 38)
      .map(([k, p]) => [new Path(p), roadWidths[k - 20] * 0.5 || 1.2, k])
    const avoid = (x, z, r = 0) => obstacles(x, z, r) || ways.some(([p, w]) => p.project(x, z).error < w + r)
    plazas(key, obj, district, streets, part, moving, obstacles, (x, z) =>
      ways.some(([p, w, k]) => k >= 33 && p.project(x, z).error < w + 2.6),
    )
    artworks(obj, part, avoid)
    habitats(obj, part, wildlife, avoid)
    botanicalGardens(obj, part, avoid)
    athletics(obj, part, moving)
    airfield(obj, part)
    parkRides(outside.rides, wildlife)
    recreation(
      district.vloot ? { ...outside, boat: outside.boat?.filter(([type]) => type !== 'zeil') } : outside,
      part,
      rings,
      wildlife,
      blocks,
      features,
      obstructs,
    )
    const spots = [...(outside.a || []), env.animals, ...(env.extra || []), ...(env.groups || [])].filter(
      (p) => p && !inCore(...p),
    )
    if (spots.length) {
      const obstacles = features
        .filter(([k]) => k === 13 || k >= 20)
        .map(([k, ring, holes]) => ({ k, ring, holes, path: new Path(ring) }))
      for (const spot of spots) {
        const [x, z] = spot
        if (blocks.some(([u, v, w, d]) => Math.hypot(u - x, v - z) < 11 + Math.hypot(w, d) * 0.5)) continue
        if (
          rings.some(
            ([r, ...holes]) =>
              (inside(x, z, r) && !holes.some((h) => inside(x, z, h))) ||
              [r, ...holes].some((p) => p.length > 1 && new Path(p).project(x, z).error < 11),
          )
        )
          continue
        const clear = obstacles.every(({ k, ring, holes, path }) => {
          if (k === 13 && inside(x, z, ring) && !holes?.some((h) => inside(x, z, h))) return false
          return path.project(x, z).error > 11 + (roadWidths[k - 20] || 5) / 2
        })
        if (clear) animals(spot, part, obstructs, wildlife)
      }
    }
    if (env.park || env.marsh) {
      const water = !!env.marsh || ['De Biesbosch', 'Nieuw Land', 'Oostvaardersplassen'].includes(env.park)
      const x = tx * 1000 + 500,
        z = tz * 1000 + 500
      wildlife.push(flock(x, z, water, tx * 751 + tz))
      for (const [u, v] of spots)
        if (Math.hypot(x - u, z - v) > 180) wildlife.push(flock(u, v, water, u * 751 + v))
    }
    for (const [x, z, kind] of trees) {
      if (lodging.reserved(x, z) || clearOfTrees(x, z)) continue
      if (local.g?.some(([k, r]) => k !== 'wood' && k !== 'scrub' && inside(x, z, r))) continue
      if (spots.some(([u, v]) => Math.hypot(x - u, z - v) < 11)) continue
      if (
        inCore(x, z) ||
        (holiday && inPark(x, z)) ||
        landmarks.occupied(x, z) ||
        sights.occupied(x, z) ||
        obstructs(x, z, 1.5)
      )
        continue
      if ([3, 4, 5, 7, 19].includes(kind)) {
        if (kind === 3) {
          const bush = part(x, z).basic
          const chance = seed()
          if (chance < 0.045) {
            const h = 2.4 + seed() * 2.9
            bush.box(0x754f38, x, h * 0.3, z, 0.15, h * 0.6, 0.15)
            for (let j = 0; j < 3; j++)
              bush.add(
                'pine',
                [0x415f39, 0x537645, 0x729252][j],
                x,
                h * (0.45 + j * 0.18),
                z,
                h * (0.59 - j * 0.12),
                h * 0.44,
                h * (0.59 - j * 0.12),
              )
          } else if (chance < 0.19) thicket(bush, x, z, seed)
          else
            for (let j = 0; j < 3; j++) {
              const r = 0.65 + seed() * 0.62
              bush.add(
                'ball',
                [0x96547d, 0x824d6b, 0x985e88][j],
                x + seed() * 0.92,
                0.17,
                z + seed() * 0.85,
                r,
                0.27 + seed() * 0.22,
                r * 0.91,
              )
            }
          continue
        }
        const reed = kind === 19 || kind === 5
        const b = part(x, z).basic
        const h = reed ? 1.5 : kind === 4 ? 0.4 : 0.59
        for (let i = 0; i < 5; i++) {
          const colour = reed ? [0x878d40, 0xb5ab59, 0x939c56] : [0x718444, 0xa0ad55, 0xd3c58a]
          b.add(
            reed ? 'pine' : 'ball',
            colour[i % 3],
            x + seed() * 2,
            h * 0.45,
            z + seed() * 2,
            reed ? 0.45 : 1.55,
            h * (0.65 + seed() * 0.67),
            reed ? 0.48 : 1.42,
          )
        }
        continue
      }
      if (kind === 16 || kind === 17) {
        const b = part(x, z).basic
        for (let n = 0; n < 3; n++)
          b.add(
            kind === 16 ? 'pine' : 'ball',
            kind === 16 ? 0xd4c577 : [0x637b39, 0x899648, 0xb0a65e][n],
            x + seed() * 2,
            kind === 16 ? 0.39 : 0.49,
            z + seed() * 2,
            kind === 16 ? 0.33 : 1.25 + seed() * 1.75,
            kind === 16 ? 0.81 : 1.51,
            kind === 16 ? 0.31 : 1.56 + seed(),
          )
        continue
      }
      if (kind === 2 && seed() < 0.17) thicket(part(x, z).basic, x, z, seed)
      if (grove(part(x, z), kind, x, z, seed, outside)) continue
      const t = part(x, z),
        h = 5 + seed() * 7,
        w = h * 0.61,
        style = Math.floor(seed() * (env.park ? 2 : 3))
      t.groves.push([x, z, w, h, style, seed() * 6.28])
      t.simple.box(0x875b37, x, h * 0.26, z, 0.52, h * 0.5, 0.52)
      t.simple.add(
        style === 1 ? 'pine' : 'ball',
        [0x66ac49, 0x41865a, 0x98b748][style],
        x,
        h * 0.67,
        z,
        w,
        h * 0.7,
        w,
      )
    }
    for (const t of parts.values()) {
      finishGardens(t)
      t.basic.finish(t.group)
      gardens(t, t.simple, true)
      t.simple.finish(t.medium)
      t.group.add(t.medium)
      t.far.items.clear()
    }
    const lane = roadLanes(
      [...features, ...(district.brug || [])]
        .filter(([k]) => k >= 20 && (k <= 32 || k === 34 || k === 38))
        .map(([k, p]) => [roadWidths[k - 20], p]),
    )
    if (outside.r) {
      const roads = moving.filter((q) => [30, 32].includes(q.kind) && q.path.length > 95)
      const road = roads.find(({ path }) => {
        const p = path.at(path.length / 2)
        return (
          !inCore(p.x, p.z) &&
          features.some(
            ([k, r]) => [7, 8].includes(k) && r.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 84),
          )
        )
      })
      if (road && generator(tx * 7531 + tz * 321)() < 0.64) {
        const machine = tractor(road.path)
        machine.traffic = true
        wildlife.push(machine)
      }
    }
    lift(group)
    drawBridges(key, group)
    for (const model of wildlife) group.add(model.group)
    return { tx, tz, group, mesh, moving, rings, piers, parts, lane, wildlife }
  }
  let frame = 0
  function update(x, z, d, travelling, ahead) {
    frame++
    sights.update(x, z, Math.min(d, 2600))
    visible.length = 0
    const radius = Math.min(5700, Math.max(ahead ? 1460 : 1080, d * 1.35))
    updatePlatforms(x, z, Math.min(2900, radius))
    const wanted = []
    if (d < OVERVIEW_DISTANCE && !travelling && inRegion(x, z)) {
      for (let u = Math.floor((x - radius) / 1000); u <= Math.floor((x + radius) / 1000); u++)
        for (let v = Math.floor((z - radius) / 1000); v <= Math.floor((z + radius) / 1000); v++) {
          const key = u + ',' + v
          if (!lookup(u, v, key)) continue
          const r = Math.hypot(u * 1000 + 500 - x, v * 1000 + 500 - z)
          if (r < radius + 710)
            wanted.push({
              u,
              v,
              key,
              r,
              priority: ahead
                ? Math.min(r, Math.hypot(u * 1000 + 500 - ahead.x, v * 1000 + 500 - ahead.z) + 165)
                : r,
            })
        }
    }
    let budget = d > 3600 ? 7 : 2
    for (const { u, v, key, r } of wanted.sort((a, b) => a.priority - b.priority)) {
      let t = cache.get(key)
      const distant = r > 2900
      if (!t || (t.distant && r < 2450)) {
        const ready = distant || available(u, v)
        if ((!budget || !ready) && !t) continue
        if (budget && ready) {
          if (t) release(t)
          cache.set(key, (t = load(u, v, key, distant)))
          budget -= distant ? 0.5 : 1
          budget = Math.max(0, budget)
        }
      }
      t.seen = frame
      t.group.visible = true
      if (t.distant ? t.wildlife.length && r < 5700 : r < (d > 1300 ? 3320 : 2100)) visible.push(t)
      else if (t.wildlife) for (const model of t.wildlife) model.group.visible = false
      for (const s of t.parts.values()) {
        const dist = Math.hypot(x - s.x, z - s.z)
        const close = (dist < 475 || (ahead && Math.hypot(ahead.x - s.x, ahead.z - s.z) < 430)) && d < 1040
        if (close && !s.detail) {
          detail(s)
          lift(s.detail)
        }
        s.medium.visible = !close
        if (s.detail) s.detail.visible = close
        s.group.visible = dist < radius + 170
      }
    }
    for (const [key, t] of cache)
      if (t.seen !== frame) {
        t.group.visible = false
        if (frame - t.seen > 65 || cache.size > 55) {
          release(t)
          cache.delete(key)
        }
      }
  }
  const network = junctions()
  let previousClock
  function traffic(draw, view, state, clock, targets) {
    const dt = Math.max(0, Math.min(0.2, clock - (previousClock ?? clock)))
    previousClock = clock
    for (const tile of visible)
      for (const model of tile.wildlife) {
        if (
          (model.pont && !state.ferries) ||
          (model.leisure && (!state.launches || !state.water)) ||
          (model.traffic && !state.car) ||
          (model.visitor && !state.people) ||
          (model.worker && !state.people)
        )
          model.group.visible = false
        else model.update(view, clock)
      }
    flightsAndRacing(visible, draw, view, state, clock, targets)
    if (view.d > 3050) return
    const buses = [...targets.values()].filter(
      (p) => p.kind === 'bus' && Math.hypot(view.x - p.x, view.z - p.z) < 1200,
    )
    const occupied = new Map()
    for (const tile of visible)
      for (const model of tile.wildlife) {
        if (!model.traffic || !model.group.visible) continue
        const { x, z } = model.group.position
        if (buses.some((q) => Math.hypot(q.x - x, q.z - z) < 9)) {
          model.group.visible = false
          continue
        }
        const key = Math.floor(x / 6) * 100000 + Math.floor(z / 6)
        occupied.set(key, [{ x, z, r: 3.26 }])
      }
    network.update(visible)
    for (const t of visible)
      for (const road of t.moving) {
        const { path, kind, seed, density, dog, disabled, plaza, runner } = road
        if (disabled) continue
        const walk = kind === 33 || kind === 36 || kind === 37,
          cycle = kind === 35
        if (walk || cycle ? !state.people : !state.car) continue
        if (!road.agents) {
          road.agents = []
          const n =
            runner || plaza
              ? 1
              : Math.floor(
                  path.length / (density || (walk ? (kind === 33 ? 8 : 127) : cycle ? 94 : 153)) + seed,
                )
          for (let i = 0; i < n; i++) {
            const mix = generator(Math.round(seed * 973598) + i * 7919)
            const speed = runner ? 3.5 + seed * 2 : dog ? 1.14 : walk ? 0.85 + mix() * 0.68 : cycle ? 4 : 7
            const dir = !runner && !plaza && !dog && walk && mix() > 0.5 ? -1 : 1
            const pause = !runner && !plaza && !dog && walk && mix() < 0.18
            const offset = path.length * (seed + (i + (walk && !dog ? mix() * 0.89 : 0)) / n)
            const model = walk
              ? 'wandelaar' + ((i + Math.floor(seed * 12)) % 4)
              : cycle
                ? 'fiets' + (i % 2)
                : (i + Math.floor(seed * 1000)) % 23 === 1
                  ? 'motor'
                  : 'car' + ((i + Math.floor(seed * 8)) % 8)
            road.agents.push({
              road,
              dir,
              seed: Math.floor(mix() * 4294967296),
              d: offset % path.length,
              offset,
              speed: pause ? 0 : speed,
              model,
              side: walk ? (kind === 33 ? 0.3 + mix() * 1.9 : 0.33 + mix() * 0.18) : cycle ? 0.41 : 1.26,
              scale: walk && !runner && !plaza && mix() < 0.22 ? 0.65 : 1,
              phase: seed * 3 + i,
            })
          }
        }
        for (const a of road.agents) {
          const fixed = runner || plaza || dog
          if (!fixed && !a.road.links) {
            a.road = road
            a.d = a.offset % path.length
            a.last = null
          }
          const step = dt * a.speed
          const next = fixed
            ? { road, dir: 1, d: (a.offset + clock * a.speed) % path.length }
            : network.advance(a, step)
          if (dog) {
            const phase = (a.offset + clock * a.speed) % (2 * path.length)
            if (phase > path.length) {
              next.d = 2 * path.length - phase
              next.dir = -1
            }
          }
          const p = position(next, a.side, fixed ? null : a.last, step)
          if (
            (!runner && !plaza && inCore(p.x, p.z)) ||
            Math.hypot(view.x - p.x, view.z - p.z) > (walk || cycle ? 1320 : 1850)
          ) {
            Object.assign(a, next)
            a.last = null
            continue
          }
          p.y = runner ? 0.3 : 0.17
          p.scale = a.scale
          const r = walk ? 0.28 : cycle ? 0.38 : 1.04
          function place(q, phase) {
            if (buses.some((b) => Math.hypot(b.x - q.x, b.z - q.z) < 9.2)) return false
            const key = Math.floor(q.x / 6) * 100000 + Math.floor(q.z / 6)
            for (let u = -1; u <= 1; u++)
              for (let v = -1; v <= 1; v++) {
                const cell = occupied.get(key + u * 100000 + v)
                if (cell?.some((b) => Math.hypot(q.x - b.x, q.z - b.z) < b.r + r)) return false
              }
            if (draw.place(a.model, q, q.angle, phase, fixed ? undefined : a) === false) return false
            if (!occupied.has(key)) occupied.set(key, [])
            q.r = r
            occupied.get(key).push(q)
            return true
          }
          if (place(p, step ? a.phase : 0)) {
            Object.assign(a, next)
            a.last = p
            a.phase += dt * 5
          } else if (!fixed && a.last) place(a.last, 0)
        }
      }
  }
  // Keep the small lane index even while a neighbouring tile is still
  // loading or drawing at low detail. Include separate bridge decks.
  const busTiles = new Map()
  function lane(p, best) {
    const u = Math.floor(p.x / 1000),
      v = Math.floor(p.z / 1000)
    for (let i = u - 1; i <= u + 1; i++)
      for (let j = v - 1; j <= v + 1; j++) {
        if (p.x < i * 1000 - 18 || p.x > i * 1000 + 1018 || p.z < j * 1000 - 18 || p.z > j * 1000 + 1018)
          continue
        const key = i + ',' + j
        let query = cache.get(key)?.lane || busTiles.get(key)
        if (!query && !best) {
          const encoded = lookupPack(i, j, key)
          if (encoded) {
            query = roadLanes(
              [...unpackCell(encoded).features, ...(districtData(key).brug || [])]
                .filter(([k]) => k >= 20 && (k <= 32 || k === 34 || k === 38))
                .map(([k, pts]) => [roadWidths[k - 20], pts]),
            )
            if (busTiles.size >= 36) busTiles.delete(busTiles.keys().next().value)
            busTiles.set(key, query)
          }
        }
        if (query) best = query(p, best)
      }
    return best
  }
  function refresh() {
    for (const t of cache.values()) release(t)
    cache.clear()
    visible.length = 0
    docks.changed()
  }
  return { match, update, traffic, lane, berth: docks.place, refresh }
}
