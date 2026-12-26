import { drawLookouts, lookoutPreview, towerAt } from './uitzicht.js'
import { storefrontPoints } from './buurtpunten.js'
import { vergeTile } from './berm.js'
import { trackDetails } from './spoor.js'
import { formerFrontages, historicFerries } from './stadsverleden.js'
import { historicalParking } from './straatjaren.js'
import { historicalRails } from './omgevingtoen.js'
import { historicalStations, stationTile } from './emplacement.js'
import { historicBuilding, oldHome, localMonuments } from './gebouwenToen.js'
import { tilePeriod, restoreLand } from './tijdreis.js'
import { blockReviews, reviewCrossings, bridgeSquares } from './kaarttoets.js'
import { bridgeBuildings, bridgeSupports, stairs } from './brugdetails.js'
import fixes from '../data/wegcorrecties.json' with { type: 'json' }
import { normalizeRoads, cleanLine, reviewedLinks } from './wegcorrectie.js'
import { castles } from './kastelen.js'
import pondsForFishing from '../data/visvijvers.json' with { type: 'json' }
import { atCell, boulesCourts, stoutenburg } from './leisureSites.js'
import { springGarden, corso, flowerBanks } from './bloemen.js'
import { dispatch } from './hulpdiensten.js'
import { terminal } from './overslag.js'
import { streetscape, crowd } from './stadsleven.js'
import { addLocks, locks, daily } from './waterwerken.js'
import { waterSports, addLaunchWater } from './waterSports.js'
import { outbuildings, shed, blockUses } from './berging.js'
import { excursions, excursions3D, golfSurfaces } from './ontdekken.js'
import { rinkSurface, rinkSigns } from './ijs.js'
import { quietCoast, beachHuts } from './coast.js'
import { shoreLife } from './outdoors.js'
import { woodenDecks, allotments } from './village.js'
import { alignHomes } from './terraces.js'
import { updateBirds, habitatDetails, gardenBirds } from './birds.js'
import { surveyedSites } from './scenery.js'
import { woodlandGroups } from './boswild.js'
import { markDirections, orientTraffic, trafficStarts } from './rijrichting.js'
import { cycleDensity, landMask, outdoors as trailZones, trailTraffic } from './trails.js'
import { matchingRoad, paintLanes, pavementWidth } from './lanes.js'
import { survey, surveyedRoofs, infill, facilities } from './amenities.js'
import { yearScenes } from './jaarbeeld.js'
import { yearSites } from './jaarplaatsen.js'
import { flowerDisplay } from './flowers.js'
import { surveyedDetails, noiseScreens, waterCourses } from './kaartdetails.js'
import { landscapePass, wildPlaces, crops, farming } from './fields.js'
import { switchDetail } from './detail.js'
import { terrain as terrainData, belowSurface, planting, infrastructure, aqueductSurface } from './terrain.js'
import fauna from '../data/wadden.json' with { type: 'json' }
import { shoalPoint, seals, wetlandBirds } from './nature.js'
import { schipholTunnel, tunnelZone } from './crossings.js'
import { buildingHeight } from './oldTowns.js'
import { flag } from './heritage.js'
import { delayed, junctions, position, restart, sidestep, streetPose } from './junctions.js'
import { botanicalGardens } from './parkScenery.js'
import { matchLine, wayIndex } from './trackMatch.js'
import { crowds } from './tribunes.js'
import { production as showModel, venuesAt } from './podia.js'
import { buildingObjects, artworks, fortOutlets } from './cityObjects.js'
import { habitats } from './habitats.js'
import { plazas, hof, bridgeTraffic, localObstacles, nearbyRoads, protectBanks } from './streetDetail.js'
import { athletics, airfield, flightsAndRacing } from './raceways.js'
import { objectsAt, hasDetails } from './objectData.js'
import { siteBuildings, churchSites, groundsDetail } from './siteModels.js'
import { neighbourhood, alignTraffic, localSurroundings, picnics, equestrian } from './neighbourhood.js'
import { pavement, streetObjects, shuttles } from './publicSpace.js'
import { fleet, waterwaysAt } from './flotilla.js'
import { landmarksForPark } from './parkBuildings.js'
import { visitors } from './visitors.js'
import { industry, workshops } from './industry.js'
import { hasHighways } from './highways.js'
import { urbanDecks, districtData, underDeck, drawBridges, onBridge } from './bridges.js'
import { gardenPlans, finishGardens, available } from './plots.js'
import { outsideData, localLines, joinWays, estates, grove, thicket, carStock } from './countryside.js'
import { recreation, tractor } from './recreation.js'
import { chairlift, parkRides, reserveTrack, parkPaths } from './rides.js'
import { extraData, furniture } from './facilities.js'
import { mergeSurvey, storefronts, farmBuildings } from './landuse.js'
import { sporting, darkHours, outAtNight } from './sportkalender.js'
import { onDeck } from './parkeerdek.js'
import { schoolBuildings, schoolGround } from './schoolplein.js'
import { snowSurface } from './sneeuwpad.js'
import { stationClearance, overvechtEntrances } from './stationspassage.js'
import { parkCourt, recreationExclusion } from './parkspel.js'
import { pitchMask, playground, keepClear } from './sport.js'
import { localSurfaces, outdoors } from './outdoors.js'
import { visitorSurface, visitorPaths, woodland, amersfoortZoo } from './dierenpark.js'
import { neighbourhoodHomes } from './woonvormen.js'
import { parkLodging } from './camping.js'
import { civicBuildings, roofData } from './civic.js'
import { animals, flock, landscape, localVisitors } from './nature.js'
import { moorings } from './vessels.js'
import { localHistory, historicHouse, specialBlock } from './oldTowns.js'
import { lift, elevationAt, onShore, terrainGeometry, coastalTerrain, groundRelief } from './relief.js'
import { landscapeMaterial } from './seasons.js'
import { roadFinish } from './wegdek.js'
import { waterWidth, localBanks, hasBank } from './water.js'
import { roadLanes } from './busLane.js'
import { OVERVIEW_DISTANCE, streetDetail } from './mapScale.js'
import * as T from 'three'
import { gunzipSync, strFromU8 } from 'fflate'
import { Batch, Path, generator } from './geometry.js'
import { town, detail, cityRoads } from './world.js'
import { inside, gardenSpace, parking } from './grounds.js'
import { playHill, sledRun, parkSlope } from './slee.js'
import { onRink, sledField } from './winterterrein.js'
import { pondSurfaces, pondBanks } from './bospark.js'
import { gardenLights, shoppingLights } from './kerst.js'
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
snowSurface(paving, 'square')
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
  diffuseColor.rgb=mix(vec3(.165,.234,.072),mix(vec3(.267,.143,.176),vec3(.459,.226,.388),bloom),jaar.z);
  `,
    )
}
landscapeMaterial(heather, false, 'ground')
landscapeMaterial(terrain, true, 'route')
roadFinish(snowSurface(terrain, 'street'), true)
landscapeMaterial(landMaterial)
const shades = [
  0, 0x378ca0, 0x5d9c50, 0xa18b92, 0xeccd8f, 0x71a879, 0x99c25a, 0x94bd54, 0xc0c866, 0x74af54, 0xa9c97c,
  0xb7b5a8, 0x61aa58, 0x8c9497, 0x7fbb5e, 0xeed89c, 0xb5c56b, 0x7d994d, 0x9c8688, 0x9fa65b,
]
const roadWidths = [10.8, 5.5, 9, 5.5, 8, 5.5, 7.8, 5, 6.6, 4.7, 5.8, 4, 5.5, 6, 6, 2.4, 1.8, 1.6, 4.2]
const inner = (v) => Uint8Array.from(atob(v), (c) => c.charCodeAt(0))
export function unpackCell(encoded, key, directions) {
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
  const [features, outlines, city] = JSON.parse(strFromU8(raw.subarray(length + 4)))
  if (city) features.push(...city.streets)
  markDirections(features, directions)
  if (key) {
    normalizeRoads(key, features, fixes)
    if (city) city.roads = city.roads.filter(([, p]) => cleanLine(p).length >= 2)
    reviewedLinks(key, features, city?.roads)
    reviewCrossings(key, features)
    bridgeSquares(key, features)
  }
  return { blocks, features, outlines, city }
}
// A narrow embankment between the coarse samples can still have produced a
// depth mesh. Drape the roads, cycleways and markings over that same relief.
export function flatCell(tx, tz, relief, dyke) {
  return (
    !relief &&
    !dyke &&
    Array.from({ length: 9 }, (_, i) =>
      elevationAt((tx + (i % 3) * 0.5) * 1000, (tz + Math.floor(i / 3) * 0.5) * 1000),
    ).every((y) => y === 0)
  )
}
function groundMesh(
  features,
  group,
  seed,
  trees,
  tx,
  tz,
  distant = false,
  lines = [],
  routes = [],
  year = 2026,
) {
  // Separate land from elevated roads. Draw the fills from broad land use to
  // local vegetation, water and parking without touching the 3D depth buffer.
  const env = landscape(tx + ',' + tz)
  const walk = []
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
    tone.setHex(contour.every((q) => q.distanceToSquared(contour[0]) < 140 ** 2) ? 0x388ca0 : shades[1])
    for (const ring of [contour, ...holes]) for (const point of ring) vertex(point.x, 0.085, point.y)
    if (!fills.has(15)) fills.set(15, [])
    const water = fills.get(15)
    for (const tri of tris) for (const id of tri) water.push(start + id)
  }
  const banks = features
    .filter(([k]) => k === 1)
    .map(([, p]) => p)
    .concat(polygons.map((p) => p[0]))
  const { forest } = trailZones(features)
  function strip(pts, w, h, col, offset = 0, foot = false) {
    const airport = year >= 1967 && tx >= -46 && tx <= -43 && tz >= -19 && tz <= -18 && h >= 0.1 && h < 0.19
    const context = terrainData(tx + ',' + tz),
      road = h >= 0.1 && h < 0.19
    if (airport || (road && (context.tunnels || context.major))) {
      const sampled = [pts[0]]
      for (let j = 1; j < pts.length; j++) {
        const [u, v] = pts[j - 1],
          [x, z] = pts[j],
          n = Math.ceil(Math.hypot(u - x, v - z) / 4)
        for (let i = 1; i <= n; i++) sampled.push([u + ((x - u) * i) / n, v + ((z - v) * i) / n])
      }
      pts = sampled
    }
    // Fixed painter order, even when two crossing ways have identical heights.
    const indices = roads[h < 0.1 ? 0 : h <= 0.103 ? 1 : h < 0.12 ? 2 : h < 0.145 ? 3 : h < 0.25 ? 4 : 5]
    tone.setHex(col)
    const pedestrian = foot || col === 0xd4b191 || col === 0xb5a481
    const paved = col === 0x606d7a || col === 0x858681 || col === 0xc5795b
    let along = 1
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i],
        a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(pts.length - 1, i + 1)]
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
      const index = positions.length / 3
      if (
        i &&
        !(year >= 1982 && road && context.tunnels && belowSurface((a[0] + x) / 2, (a[1] + z) / 2, angle)) &&
        !(airport && schipholTunnel((a[0] + x) / 2, (a[1] + z) / 2, angle)) &&
        (year < 1982 || h < 0.1 || !underDeck(a[0], a[1], x, z, h > 0.19))
      )
        indices.push(index - 2, index - 1, index, index, index - 1, index + 1)
      if (i) along += Math.hypot(x - a[0], z - a[1])
      const width = w < 0 ? waterWidth(-w, x, z, banks) : w
      for (const side of [-0.5, 0.5]) {
        const d = offset + side * width * (foot && forest(x, z) ? 0.65 : 1)
        if (pedestrian || paved) {
          const at = (positions.length / 3) * 2
          walk[at] = pedestrian ? along : -along
          walk[at + 1] = d + (paved && col !== 0xc5795b ? 1.725 : 0)
        }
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
      strip(p, -k / 10, 0.089, k >= -55 ? 0x388ca0 : 0x378ca0)
      continue
    }
    strip(
      p,
      k === 1 ? 2.76 : k === 2 ? 3.05 : k === 4 ? 1.83 : 1.55,
      k === 4 ? 0.15 : 0.1025,
      k === 1 ? 0xb5a481 : k === 2 ? 0xa9a396 : k === 3 ? 0xcbbaa2 : 0xe1cfad,
      0,
      k === 3 || k === 5,
    )
  }
  const moving = [],
    corridors = []
  // A tile owns its own streets and houses. Only visible tiles reach the GPU.
  for (const [k, pts, holes, colorOverride, order] of features) {
    if (distant && k > 32 && k < 40) continue
    const highway = k === 20 || k === 21 ? new Path(pts) : null
    const road = highway && matchingRoad(highway, k)
    const nLanes = highway ? (road?.lanes ?? (k === 20 ? 2 : 1)) : 0

    if (!distant && (highway || k === 40)) {
      const px = pts.map((p) => p[0]),
        pz = pts.map((p) => p[1])
      corridors.push({
        path: new Path(pts),
        margin: highway ? pavementWidth(nLanes) / 2 : 1.9,
        left: Math.min(...px),
        right: Math.max(...px),
        top: Math.min(...pz),
        bottom: Math.max(...pz),
      })
    }
    if (road) continue
    if (k < 20) {
      if (pts.length < 4) continue
      const priority =
        order ??
        (k === 19 ? 9.5 : k >= 15 ? 1.8 : k === 10 || k === 11 ? k - 11 : k === 1 ? 15 : k === 13 ? 16 : k)
      if (!fills.has(priority)) fills.set(priority, [])
      const fill = fills.get(priority)
      if (order === 8.26 && pts.length === 5) {
        const start = positions.length / 3
        tone.setHex(colorOverride)
        for (let i = 0; i < 4; i++) vertex(pts[i][0], 0.084, pts[i][1])
        fill.push(start, start + 1, start + 2, start, start + 2, start + 3)
        continue
      }
      const ring = pts.slice(0, -1).map(([x, z]) => new T.Vector2(x, z))
      const h = k === 13 ? 0.096 : k === 1 ? 0.085 : k === 10 || k === 11 ? 0.005 : 0.012 + 0.004 * k
      const first = positions.length / 3
      tone.setHex(colorOverride ?? shades[k])
      if (k === 1 && !colorOverride && ring.every((q) => q.distanceToSquared(ring[0]) < 140 ** 2))
        tone.setHex(0x388ca0)
      if (k === 5 && !colorOverride && (tx < -36 || tz < -104)) {
        const sample = ring.reduce((a, p) => a.add(p), new T.Vector2()).divideScalar(ring.length)
        if (shoalPoint(sample.x, sample.y)) tone.setHex(0xe4cc94)
        else if (!onShore(sample.x, sample.y)) tone.setHex(0x3797ad)
      }
      if (k === 3 && env.park) tone.setHex(0x99828a)
      if (k >= 15 && k !== 19 && !colorOverride) tone.multiplyScalar(0.94 + seed() * 0.11)
      if ((k === 8 || k === 7) && !(order >= 14.8 && year < 2026)) tone.multiplyScalar(0.84 + 0.25 * seed())
      const gaps = Array.isArray(holes)
        ? holes.map((p) => p.slice(0, -1).map(([x, z]) => new T.Vector2(x, z)))
        : []
      const triangles = T.ShapeUtils.triangulateShape(ring, gaps)
      const points = gaps.length ? [ring, ...gaps].flat() : ring
      for (const { x, y } of points) vertex(x, h, y)
      for (const tri of triangles) {
        for (const v of tri) fill.push(first + v)
        if (distant || colorOverride) continue
        const scrub =
          k === 3 ||
          k === 19 ||
          (year < 1982 && (k === 5 || k === 4) && order >= 14.8) ||
          (env.park && (k === 4 || k === 5 || k === 7))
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
      const width = highway ? pavementWidth(nLanes) : roadWidths[k - 20]
      const old = year < 1950 && !highway
      const w = old ? Math.min(width, year < 1900 ? 4.8 : 6) : width
      strip(pts, w + 1.6, 0.102, 0xe4d2b2, 0, k === 36 || k === 37)
      strip(
        pts,
        w,
        0.112 + 0.001 * (37 - k),
        old
          ? k >= 33
            ? 0xdbc398
            : year < 1900
              ? 0xae9476
              : 0x998e7c
          : k === 36 || k === 37
            ? 0xe3c996
            : k === 35
              ? 0xc5795b
              : k === 33
                ? 0xd4b191
                : k < 27
                  ? 0x606d7a
                  : 0x858681,
        0,
        k === 36 || k === 37,
      )
      if (highway) paintLanes(strip, pts, highway, nLanes, distant)
      else if (!old && k < 27) strip(pts, 0.15, 0.149, 0xffeed3)

      if (!distant && k !== 34 && k !== 20 && k !== 21) {
        const path = new Path(pts)
        if (path.length > 9 && k !== 38)
          moving.push({ path, kind: k, seed: seed(), supplement: pts.supplement })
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
  if (!distant)
    for (const [kind, pts] of routes) {
      if (kind === 'mtb' || kind === 'horse')
        strip(pts, kind === 'mtb' ? 1.16 : 1.55, 0.159, kind === 'mtb' ? 0x484e52 : 0xc2a275)
    }
  const dyke = !!objectsAt(tx + ',' + tz).dyke
  const flat = flatCell(tx, tz, relief, dyke)
  const position = new T.Float32BufferAttribute(positions, 3),
    color = new T.Float32BufferAttribute(colors, 3)
  function layer(index, material, order) {
    const geo = flat
      ? new T.BufferGeometry()
      : terrainGeometry(
          positions,
          colors,
          index,
          distant,
          coastalTerrain(tx + ',' + tz).length > 0,
          dyke,
          material === terrain ? walk : null,
        )
    if (flat) {
      if (material === terrain) {
        const uv = new Float32Array(position.count * 2)
        for (let i = 0; i < walk.length; i++) uv[i] = walk[i] || 0
        geo.setAttribute('walkUV', new T.BufferAttribute(uv, 2))
      }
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
    [priorities.filter((k) => k > 3 && k < 8.25), landMaterial, -54],
    [[8.25, 8.26], landMaterial, -53.8],
    [priorities.filter((k) => k > 8.26 && k < 13.9), landMaterial, -53.5],
    [[13.9], paving, -53],
    [priorities.filter((k) => k > 13.9 && k < 14.81), landMaterial, -52.8],
    [[14.81], heather, -52.5],
    [priorities.filter((k) => k > 14.81 && k !== 19.5 && k !== 19.6), landMaterial, -52],
    [[19.5], paving, -36],
    [[19.6], landMaterial, -35],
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
      if (o.userData.shopSign) o.material.map.dispose()
      o.geometry.dispose()
      if (
        !o.userData.sharedMaterial &&
        o.material !== terrain &&
        o.material !== landMaterial &&
        o.material !== heather &&
        o.material !== paving
      )
        for (const material of [o.material].flat()) material.dispose()
    }
  })
}
function inBloom(settings) {
  const c = settings.climate
  return c?.automatic ? c.month >= 3.35 && c.month <= 5.7 : ['spring', 'summer'].includes(settings.season)
}
export function localMap(scene, encoded, woods = {}, core, settings = {}) {
  const updatePlatforms = platforms(scene)
  let oldRails
  const cache = new Map()
  const docks = moorings(cache)
  const localSites = new Map()
  for (const p of heritage) {
    const key = Math.floor(p.x / 1000) + ',' + Math.floor(p.z / 1000)
    if (!localSites.has(key)) localSites.set(key, [])
    localSites.get(key).push(p)
  }
  const sights = buildPlaces(scene, {
    global: true,
    places: attractions,
    lookup: ({ x, z }) => survey(Math.floor(x / 1000) + ',' + Math.floor(z / 1000)),
  })
  const index = JSON.parse(encoded)
  const requested = new Set()
  const failures = new Map()
  const loaded = new Map()
  // The download can be one self-contained HTML or the smaller loader with local 5 km packs.
  window.nlKaart = (name, pack) => {
    if (!Object.hasOwn(index, name)) return
    failures.delete(name)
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
        atCell(key).some(([k]) => k !== 'club') ||
        excursions(key).length ||
        locks(key).length ||
        daily(key).length ||
        hasHighways(key) ||
        settings.period?.roads[key] ||
        settings.period?.roads.railCells?.[key] ||
        (settings.period?.year < 1982 && settings.period.roads.streets?.[key]) ||
        settings.period?.ground[key] ||
        fauna[key] ||
        hasDetails(key) ||
        landscape(key).marsh ||
        hasBank(key) ||
        waterwaysAt(key) ||
        woods[key] ||
        globalThis.nlLeven?.[key] ||
        globalThis.nlBuiten?.[key] ||
        globalThis.nlBuurt?.[key] ||
        globalThis.nlObjecten?.[key] ||
        globalThis.nlStreek?.[key] ||
        globalThis.nlRegio?.[key] ||
        globalThis.nlTerrein?.[key]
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
    const retry = failures.get(zone) || 0
    script.src =
      (globalThis.nlAssetRoot || './kaart/') + zone + '.js?v=city1' + (retry ? '&retry=' + retry : '')
    script.onload = () => script.remove()
    script.onerror = () => {
      script.remove()
      if (retry < 3) {
        failures.set(zone, retry + 1)
        setTimeout(() => requested.delete(zone), 500 * 2 ** retry)
      } else document.getElementById('scale').textContent = 'Kaartdeel ontbreekt'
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
            ? unpackCell(value, key)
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
  function load(tx, tz, key, distant = false, preview = false) {
    const encoded = lookup(tx, tz, key)
    const { blocks, features, outlines, city } =
      encoded === true
        ? { blocks: [], features: [], outlines: [] }
        : unpackCell(encoded, key, core?.directions?.[key])
    const leisureRows = atCell(key)
    addLaunchWater(leisureRows, features)
    const era = tilePeriod(settings.period, key)
    if (era?.sea) {
      const group = new T.Group()
      scene.add(group)
      const water = era.ground.filter((p) => p.kind === 1).map((p) => [1, p.outline, p.holes, 0x378ca0, 19.7])
      const { mesh, moving, rings, piers } = groundMesh(water, group, generator(1), [], tx, tz, true)
      return { tx, tz, group, mesh, moving, rings, piers, parts: new Map(), distant, preview, wildlife: [] }
    }
    const nationalCount = blocks.length
    if (city) {
      for (const [x, z, ...shape] of city.extra) blocks.push([x - tx * 1000, z - tz * 1000, ...shape])
    }
    if (era && city) {
      city.houses = city.houses.filter(
        ([, x, z, w, d, , h], i) =>
          !era.absent(i + blocks.length, x, z, w, d, h) && !core.specialSites?.occupied(x, z),
      )
      if (era.year >= 1863 && core.rail) {
        oldRails ??= historicalRails(core.rail)
        features.push(...(oldRails.get(key) || []))
      }
    }
    const rebuild =
      era &&
      (city ||
        era.year < 1982 ||
        stationTile(key, tx, tz, era.year) ||
        (blocks.length >= 30 &&
          blocks.reduce((n, _, i) => n + Number(era.future(i)), 0) >= blocks.length * 0.8))
    if (woods[key]) features.push(...JSON.parse(strFromU8(gunzipSync(inner(woods[key])))))
    const extra = { ...survey(key) }
    if (era) {
      for (const k of ['chain', 'showroom', 'fuel', 'shop', 'mall', 'visitor', 'bedrijf', 'sport'])
        if (extra[k]) extra[k] = extra[k].filter(([x, z]) => !era.cleared(x, z))
      if (extra.sights) extra.sights = extra.sights.filter(([, x, z]) => !era.cleared(x, z))
    }
    for (const [name, ring] of urbanDecks(key))
      features.push([18, ring, [], name === 'Maliebrug' ? 0xb3a99a : 0x858681, 17])
    if (key === '-13,6' || key === '-12,6')
      for (const row of features) {
        if (row[0] === 11 && row[1].some(([x, z]) => Math.hypot(x + 12077, z - 6691) < 205)) row[3] = 0x93b76a
      }
    features.push(...coastalTerrain(key))

    const passage = stationClearance(key, features)
    const rawDistrict = districtData(key)
    const district =
        passage && rawDistrict.plein
          ? { ...rawDistrict, plein: rawDistrict.plein.filter(([, r]) => !passage.square(r)) }
          : rawDistrict,
      community = neighbourhood(key)
    if (passage)
      for (let i = features.length - 1; i >= 0; i--) {
        const [kind, p] = features[i]
        if (
          kind === 33 &&
          p.length > 3 &&
          p[0][0] === p.at(-1)[0] &&
          p[0][1] === p.at(-1)[1] &&
          passage.square(p)
        )
          features.splice(i, 1)
      }
    localSurroundings(community, features)
    const wildlife = []
    shuttles(district, wildlife)
    pavement(district, features)
    const rawObjects = { ...objectsAt(key) }
    const obj =
      passage && rawObjects.squares
        ? { ...rawObjects, squares: rawObjects.squares.filter((r) => !passage.square(r)) }
        : rawObjects
    for (const [type, r, , holes] of obj.areas || [])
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
    const vents = fortOutlets(obj, local, key)
    const outside = distant ? {} : { ...outsideData(key) },
      lines = localLines(outside, tx, tz)
    for (const [p] of obj.linie || []) lines.push([4, p])
    for (const ring of outside.d || []) features.push([1, ring])
    if (local.g) features.push(...localSurfaces(local.g))
    const trips = excursions(key)
    if (!rebuild) {
      golfSurfaces(trips, local, features)
      rinkSurface(key, features, settings.season === 'winter')
    }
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
      outside.rides = waterCourses(key, outside.rides)
      parkPaths(outside.rides, features, key)
    }
    if (!distant)
      joinWays(
        features,
        lines,
        localBanks(key).map((p) => p[0]),
      )
    landscapePass(features, lines, key, extra.surf)
    if (city) for (const [, path] of city.streets) path.supplement = true
    const seed = generator(7531 + tx * 1777 + tz * 523)
    const group = new T.Group(),
      trees = []
    scene.add(group)
    docks.changed()
    if (!rebuild && key === '1,0') {
      playHill(group)
      if (!distant && settings.season === 'winter') sledRun(wildlife, [1022, 944, 1009, 913], 4)
    }
    const ponds = key === '19,9' ? pondSurfaces(features) : []
    const fills = features.slice()
    const onZooPath = !rebuild && visitorSurface(key, fills)
    const bloom = inBloom(settings)
    if (!rebuild) crops(extra, fills, distant, settings.season, bloom)
    if (bloom && !rebuild) springGarden(key, extra, fills, distant)
    if (!distant) corso(key, wildlife)
    if (!rebuild) aqueductSurface(key, fills)
    if (era) restoreLand(era, features, fills, lines, city)
    if (rebuild) {
      // The core used to have separate always-on routes for pedestrians, cars
      // and rails. Historical traffic now starts on the actual surviving paths.
      wildlife.length = 0
      if (city)
        for (const [w, p] of city.roads) {
          if (w === 11 || w === 6) continue
          const k =
            w < 0
              ? Math.max(41, 40 - w)
              : w === 2
                ? 35
                : w <= 3
                  ? 36
                  : w <= 4
                    ? 31
                    : w <= 5
                      ? 30
                      : w <= 7
                        ? 28
                        : 24
          fills.push([k, p])
        }
    } else if (city) cityRoads(group, city.roads, core.land)
    const { mesh, moving, obstructs, rings, piers } = groundMesh(
      fills,
      group,
      seed,
      trees,
      tx,
      tz,
      distant,
      lines,
      rebuild ? [] : extra.routes,
      era?.year,
    )
    // Undated moorings and boat sheds often resemble a row of terraced
    // houses in the building layer. Respect real islands and dated buildings.
    const overWater = (i, x, z) =>
      era?.year < 1982 &&
      !era.built(i) &&
      !era.dryLand(x, z) &&
      rings.some(([ring, ...holes]) => inside(x, z, ring) && !holes.some((h) => inside(x, z, h)))
    if (era?.year < 1960) historicFerries(era, wildlife)
    else if (!rebuild) fleet(district, wildlife, key, rings)
    if (distant) {
      if (preview) {
        // Use the same building centres, orientation and heights during the
        // first pass. The detailed tile replaces this entire group atomically.
        const mass = new Batch()
        function block(x, z, w, d, a, h, home) {
          if (w < 2 || d < 2 || h <= 0 || towerAt(x, z) || era?.flooded(x, z) || era?.beforeTown(x, z)) return
          const y = elevationAt(x, z),
            gabled = home && h > 4 && w < 19 && d < 19
          const rise = gabled ? Math.min(h * 0.29, 2.7) : 0
          mass.box(home ? 0xbf876d : 0xaba9a0, x, y + (h - rise) * 0.5, z, w, h - rise, d, a)
          if (gabled) mass.add('roof', 0x875b4e, x, y + h - rise, z, w, rise, d, a)
          else mass.box(settings.season === 'winter' ? 0xd8e6ed : 0x75797c, x, y + h, z, w, 0.16, d, a)
        }
        for (const [i, [x, z, ...shape]] of blocks.entries())
          if (
            !era?.absent(i, x + tx * 1000, z + tz * 1000, shape[0], shape[1], shape[3]) &&
            !overWater(i, x + tx * 1000, z + tz * 1000)
          )
            block(x + tx * 1000, z + tz * 1000, ...shape)
        if (city) for (const [, x, z, w, d, a, h] of city.houses) block(x, z, w, d, a, h, true)
        if (!rebuild) lookoutPreview(key, mass)
        mass.finish(group, false)
      }
      drawBridges(key, group, true, era)
      for (const model of wildlife) group.add(model.group)
    }
    if (distant)
      return { tx, tz, group, mesh, moving, rings, piers, parts: new Map(), distant, preview, wildlife }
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
          distantTrees: [new Batch(), new Batch()],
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
    if (era) historicalStations(key, settings.period, part)
    if (era) formerFrontages(era, tx, tz, blocks, city, features, rings, obstructs, part)
    if (city && !era) {
      const houses = city.houses.map((row) => row.slice(1))
      const small = outbuildings(
        houses,
        [],
        undefined,
        community.park,
        blockUses(key, houses),
        city.streets.map(([, p]) => new Path(p)),
      )
      for (const [i, [id, ...block]] of city.houses.entries())
        core.drawHouse(part, id, block, small.get(i), !!era)
    }
    if (rebuild) {
      localMonuments(key, era.year, part)
      for (const [k, p, , , , secondary] of features) {
        if (k === 40 && (secondary || city) && p.length > 1)
          trackDetails(
            new Path(p),
            (x, z) => part(x, z).basic,
            () => false,
            () => false,
            0.205,
          )
      }
      const describe = localHistory(key)
      if (city)
        for (const [, ...block] of city.houses)
          historicBuilding(block, era.year, part, seed, describe(-1, block))
      const lots = blocks.map(([u, v, ...shape]) => [tx * 1000 + u, tz * 1000 + v, ...shape])
      const traits = lots.map((b, i) => {
        if (
          era.absent(i, b[0], b[1], b[2], b[3], b[5]) ||
          overWater(i, b[0], b[1]) ||
          sights.occupied(b[0], b[1]) ||
          (city && inCore(b[0], b[1]) && i < nationalCount)
        )
          return
        const f = describe(i, b)
        b[5] = buildingHeight(b, f)
        return f
      })
      // Preserve courtyards and recessed street fronts. A bounding rectangle
      // can otherwise occupy a whole block, including the street behind it.
      const footprints = []
      for (const [id, ring] of outlines) {
        const f = traits[id]
        if (!f || f.hidden || [8, 13, 15].includes(f.kind) || oldHome(f, era.built(id), lots[id])) continue
        if (!lots[id][6] || lots[id][2] * lots[id][3] > 420)
          footprints.push([id, ring, f.historic || era.year < 1945 ? 'Historisch' : '', 'brick', f.levels])
      }
      const skip = new Set()
      for (const [id, f] of traits.entries()) if (!f) skip.add(id)
      const camp = parkLodging(
        key,
        part,
        rings,
        (x, z) => era.beforeSite(x, z) || era.cleared(x, z) || obstructs(x, z, 4.6),
        settings.season,
        era.year,
      )
      camp.cabins(
        lots,
        skip,
        () => 0,
        (i) => era.year >= 1950 || !!era.built(i),
      )
      const shaped = cityBlocks(
        group,
        { blocks: lots, footprints: footprints.filter(([i]) => !skip.has(i)) },
        part,
      )
      // The present neighbourhood did not exist. Keep individual earlier
      // buildings and roads. Omit contemporary furnishings, garages and POIs
      // which are generated independently from the dated building records.
      for (const [i, b] of lots.entries())
        if (traits[i] && !shaped.has(i) && !skip.has(i))
          historicBuilding(b, era.year, part, seed, traits[i], era.built(i))
      for (const [x, z, k] of trees) {
        const cover = era.surface(x, z)
        if ((cover && cover !== k) || era.flooded(x, z) || obstructs(x, z, 2) || camp.reserved(x, z)) continue
        if (k === 3 || k === 4 || k === 5 || k === 19) {
          if ((k !== 19 || cover === 19) && seed() < 0.36)
            part(x, z).basic.add(
              'crown',
              k === 3 ? 0x855678 : k === 4 ? 0xb5b568 : 0x67934c,
              x,
              0.44,
              z,
              2.4,
              0.91,
              1.85,
            )
          continue
        }
        if (k !== 2 && k !== 9) continue
        const batch = part(x, z).basic,
          h = 5 + seed() * 5
        batch.box(0x875b37, x, h * 0.26, z, 0.47, h * 0.51, 0.47)
        batch.add('crown', 0x6a9e49, x, h * 0.69, z, h * 0.67, h * 0.78, h * 0.67)
      }
      for (const t of parts.values()) {
        t.basic.finish(t.group)
        t.simple.finish(t.medium)
        t.group.add(t.medium)
        t.foliage = []
      }
      lift(group)
      drawBridges(key, group, false, era)
      for (const road of moving) orientTraffic(road)
      const lane = roadLanes(
        features.filter(([k]) => k >= 20 && k <= 32).map(([k, p]) => [roadWidths[k - 20], p]),
      )
      const ferries = wildlife.filter((m) => m.pont && era.year < 1960)
      for (const m of ferries) group.add(m.group)
      return { tx, tz, group, mesh, moving, rings, piers, parts, lane, wildlife: ferries }
    }
    if (key === '4,0') stoutenburg(part)
    excursions3D(trips, part, wildlife, rings, local, extra.decks)
    rinkSigns(key, part, settings.season === 'winter')
    if (key === '-58,-13' || key === '-58,-14') flowerBanks(extra, part)
    if (leisureRows.length) waterSports(leisureRows, part, rings, wildlife, extra.decks, features, lines)
    if (leisureRows.length) boulesCourts(leisureRows, outside)
    local.seaside = !!extra.surf?.length || (tz < -105 && !!coastalTerrain(key).length)
    if (extra.surf?.length && settings.season !== 'winter')
      shoreLife(
        extra.surf,
        features,
        tx,
        tz,
        wildlife,
        part,
        blocks.map(([x, z, w, h]) => [x + tx * 1000, z + tz * 1000, w, h]),
      )
    woodenDecks(extra.decks, part)
    const tracks = []
    // Service tracks also occur in the detailed Amersfoort layer. Keep its
    // continuous alignment instead of laying a second set of ties per tile.
    const covered = (x, z, u, v) => inCore((x + u) / 2, (z + v) / 2) || underDeck(x, z, u, v, true)
    for (const [k, p, , , , secondary] of features) {
      if (k !== 40) continue
      const path = new Path(p)
      tracks.push(path)
      if (secondary && !p.every(([x, z]) => inCore(x, z)))
        trackDetails(
          path,
          (x, z) => part(x, z).basic,
          covered,
          () => false,
          0.205,
        )
    }
    const railFree = (x, z) => tracks.every((p) => p.project(x, z).error > 4)
    const stock = [...(outside.lot || []), ...(outside.lotMask || [])]
    const inStock = (x, z) =>
      stock.some(([, a, ring, ...holes]) => inside(x, z, ring) && !holes.some((p) => inside(x, z, p)))
    for (const [k, pts] of features)
      if (k === 13) {
        const full = outside.dealer?.some(([x, z]) => inside(x, z, pts))
        parking(
          pts,
          part,
          seed,
          full,
          (x, z) => era?.cleared(x, z) || era?.later(x, z) || inStock(x, z) || !railFree(x, z),
        )
      }
    for (const lot of outside.lot || []) carStock(lot, part, (x, z) => !era?.cleared(x, z) && railFree(x, z))
    const reserved = reserveTrack([...(outside.rides || []), ...(outside.trackMask || [])])
    const rugby = [...(obj.rugby || [])]
    for (const pitch of extra.rugbyPitch || [])
      if (!rugby.some(([x, z]) => Math.hypot(x - pitch[0], z - pitch[1]) < 35)) rugby.push(pitch)
    const notRugby = ([, x, z]) => !rugby.some(([u, v]) => Math.hypot(u - x, v - z) < 35)
    if (rugby.length) {
      local.s = local.s?.filter(notRugby)
      outside.game = [...(outside.game || []).filter(notRugby), ...rugby.map((row) => ['rugby', ...row, 1])]
    }
    // Older tiles also contained a second, elliptical track fitted to an
    // infield polygon. Only use the reviewed circuit in objectsAt().
    if (outside.game) outside.game = outside.game.filter((row) => row[0] !== 'athletics')
    if (key === '1,2' && local.s) {
      // Three parallel korfball courts and the neighbouring handball court.
      local.s = local.s
        .filter(([k, x, z]) => k !== 'korfball' || Math.hypot(x - 1782, z - 2563) > 57)
        .map((row) =>
          row[0] === 'handball' && Math.hypot(row[1] - 1842, row[2] - 2556) < 12
            ? [...row.slice(0, 6), 1]
            : row,
        )
      for (const i of [-1, 0, 1])
        local.s.push([
          'korfball',
          1782 + 22 * i,
          2563 + 1.57 * i,
          42,
          21,
          Math.PI / 2 + 0.071,
          Number(i !== 0),
        ])
    }
    const events = era ? [] : venuesAt(key, obj, local, outside)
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
    for (const [x, z, , fronts, , sport] of obj.grandstand || []) {
      if (!sport) continue
      const [, , l, w, a] = fronts[0]
      fields.push(['reserved', x, z, l, w, a])
    }
    const onField = pitchMask([...fields, ...(extra.safeFields || [])])
    const pitch = landMask(features, [12])
    const noGrazing = (x, z, r = 0) => onField(x, z, r + 4) || pitch(x, z) || obstructs(x, z, r)
    if (outside.herd) outside.herd = outside.herd.filter(([x, z]) => !onField(x, z, 24))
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
    const customCastles = castles.filter((site) => site.key === key)
    const playSites = (local.p || []).filter((row) => row[0] === 24)
    const clearOfTrees = (x, z) =>
      (events.length &&
        events.some(
          ([k, u, v, , scale]) => Math.hypot(u - x, v - z) < (k === 'theater' ? 13 * scale : 19),
        )) ||
      towerAt(x, z, 5) ||
      ((pondsForFishing[key] || customCastles.length) &&
        rings.some(([ring, ...holes]) => inside(x, z, ring) && !holes.some((h) => inside(x, z, h)))) ||
      onZooPath(x, z) ||
      schoolGround(x, z) ||
      onDeck(x, z, 2.5) ||
      obj.zooWater?.some((ring) => inside(x, z, ring)) ||
      obj.gardens?.some(([, , ring]) => inside(x, z, ring)) ||
      obj.zooPlay?.some(([u, v, r]) => Math.hypot(u - x, v - z) < Math.min(9, r)) ||
      preserve.some((row) => inside(x, z, row[7])) ||
      reserved(x, z, 3) ||
      inStock(x, z) ||
      onField(x, z, 3.8) ||
      outside.herd?.some(([u, v]) => Math.hypot(u - x, v - z) < 18)
    const holiday = tx === 19 && tz === 9 && !era?.beforeSite(19322, 9671)
    if (holiday) {
      const winter = settings.season === 'winter'
      holidayPark(part, ponds, winter)
      pondBanks(part, ponds, winter)
    }
    const forts = [...(obj.sites || []), ...(obj.outworks || [])].filter(
      ([k, , , , , , , ring]) => k === 'fort' && ring?.length >= 3,
    )
    const places = churchSites(community, localSites.get(key) || [], heritage)
    for (const [x, z, type, ring] of extra.manors || []) {
      if (
        Math.floor(x / 1000) !== tx ||
        Math.floor(z / 1000) !== tz ||
        sights.occupied(x, z) ||
        heritage.some(
          (p) => Math.abs(p.x - x) < 40 && Math.hypot(p.x - x, p.z - z) < Math.min(32, p.length * 0.42 + 5),
        )
      )
        continue
      const xs = ring.map((q) => q[0]),
        zs = ring.map((q) => q[1])
      places.push({
        x,
        z,
        angle: 0,
        length: Math.max(...xs) - Math.min(...xs),
        width: Math.max(...zs) - Math.min(...zs),
        name: type === 'castle' ? 'Kasteel' : 'Landhuis',
        type: type === 'castle' ? 'castle' : 'estate',
      })
    }
    for (const [type, x, z, length, width, angle, name] of leisureRows) {
      if (!['castle', 'estate'].includes(type) || places.some((p) => Math.hypot(x - p.x, z - p.z) < 35))
        continue
      places.push({
        type,
        x,
        z,
        length,
        width,
        angle,
        name: name || (type === 'castle' ? 'Kasteel' : 'Landhuis'),
      })
    }
    const landmarks = buildPlaces(group, {
      extra,
      places: places
        .filter(
          (p) =>
            !era?.cleared(p.x, p.z) &&
            !customCastles.some(
              (c) => Math.hypot(c.x - p.x, c.z - p.z) < Math.max(c.width, c.length) * 0.6,
            ) &&
            !(['gallery', 'barracks'].includes(p.type) && forts.some((row) => inside(p.x, p.z, row[7]))) &&
            !sights.occupied(p.x, p.z) &&
            !inCore(p.x, p.z) &&
            !obj.sites?.some(
              ([k, , x, z]) => ['mosque', 'temple'].includes(k) && Math.hypot(p.x - x, p.z - z) < 35,
            ),
        )
        .concat(customCastles),
    })
    const lodging = parkLodging(
      key,
      part,
      rings,
      (x, z) =>
        inCore(x, z) ||
        inPark(x, z) ||
        era?.beforeSite(x, z) ||
        era?.cleared(x, z) ||
        landmarks.occupied(x, z) ||
        sights.occupied(x, z) ||
        obstructs(x, z, 4.6),
      settings.season,
    )
    for (const b of blocks) {
      b[0] += tx * 1000
      b[1] += tz * 1000
    }
    const bridgeReviews = blockReviews(key, blocks)
    const skip = new Set()
    if (era)
      for (let i = 0; i < blocks.length; i++)
        if (era.absent(i, blocks[i][0], blocks[i][1], blocks[i][2], blocks[i][3], blocks[i][5])) skip.add(i)
    bridgeSupports(key, part, blocks, skip)
    alignHomes(
      blocks,
      features.filter(([k]) => k >= 22 && k <= 33).map(([, p]) => p),
    )
    const roofs = surveyedRoofs(mergeSurvey(roofData(key), local), extra, blocks),
      surveyed = new Set(roofs.map(([id]) => id))
    const describe = localHistory(key),
      traits = []
    for (const [id, b] of blocks.entries()) {
      const [x, z] = b
      traits[id] = describe(id, b)
      b[5] = buildingHeight(b, traits[id])
      if (!skip.has(id) && traits[id].townHall && !inCore(x, z))
        flag(part(x, z).basic, x, z, b[5] + (traits[id].historic ? 2 : 0))
      const platform =
        Math.abs((x + 18970) * 0.866 - (z - 7188) * 0.5) < 121 &&
        Math.abs((x + 18970) * 0.5 + (z - 7188) * 0.866) < 215
      if (
        traits[id].hidden ||
        towerAt(x, z) ||
        (key === '3,55' && Math.hypot(x - 3672, z - 55438.5) < 3) ||
        (Math.hypot(x - 2587.5, z + 5632.5) < 2 && b[2] * b[3] < 100) ||
        onBridge(x, z, b[2], b[3]) ||
        (Math.hypot(x + 23110.5, z - 56399) < 5 && b[2] * b[3] > 3000) ||
        Math.hypot(x + 33754, z + 24348) < 11 ||
        (holiday && (inPark(x, z) || (Math.hypot(x - 19322, z - 9671) < 34 && b[2] * b[3] > 230))) ||
        (platform && b[2] * b[3] < 375) ||
        sights.occupied(x, z) ||
        landmarks.occupied(x, z) ||
        (id < nationalCount && inCore(x, z)) ||
        (!surveyed.has(id) && obstructs(x, z, Math.min(b[2], b[3]) * 0.47))
      )
        skip.add(id)
    }
    if (forts.length && extra.sights)
      extra.sights = extra.sights.filter(
        ([type, x, z]) => type !== 'barracks' || !forts.some((row) => inside(x, z, row[7])),
      )
    stairs(part, features)
    bridgeBuildings(part, blocks, skip, bridgeReviews)
    surveyedDetails(key, part, blocks, skip, local)
    noiseScreens(key, part)
    const cabins = beachHuts(part, blocks, features, extra.surf, skip)
    if (cabins.length && extra.sights)
      extra.sights = extra.sights.filter(
        ([type, x, z]) => type !== 'hut' || !cabins.some(([u, v]) => Math.hypot(u - x, v - z) < 3),
      )
    if (key === '80,-94') {
      const id = blocks.findIndex(([x, z]) => Math.hypot(x - 80126, z + 93535) < 4)
      const ring = outlines.find(([j]) => j === id)?.[1]
      if (ring && !surveyed.has(id)) {
        const [x, z] = blocks[id]
        roofs.push([id, x, z, 0, [[13, ring.flatMap(([u, v]) => [(u - x) * 4, (v - z) * 4])]]])
        traits[id].style = 'cinema'
      }
    }
    amersfoortZoo(key, part, blocks, skip)
    const characteristic = neighbourhoodHomes(key, blocks, part, skip, features, era)
    const uses = blockUses(key, blocks)
    const facades = features.filter(([k]) => k >= 27 && k <= 37).map(([, p]) => new Path(p))
    for (const [id, home] of outbuildings(blocks, traits, undefined, community.park, uses, facades)) {
      if (holiday && !uses[id]) continue
      const block = blocks[id]
      if (skip.has(id) || (!uses[id] && (surveyed.has(id) || inPark(block[0], block[1])))) continue
      shed(part(...block).basic, block, home)
      skip.add(id)
    }
    surveyedSites(extra, part, blocks, skip, false, rings)
    facilities(
      key,
      extra,
      blocks,
      part,
      skip,
      roofs,
      extra.fuel || extra.showroom
        ? features.filter(([k]) => k >= 20 && k <= 34).map(([, p]) => new Path(p))
        : [],
      traits,
      outlines,
    )
    infill(
      extra,
      part,
      false,
      (x, z) =>
        era?.cleared(x, z) || sights.occupied(x, z) || landmarks.occupied(x, z) || obstructs(x, z, 1.5),
    )
    farming(extra, part, blocks, skip, features, wildlife, noGrazing)
    const geo = terrainData(key),
      villages = []
    infrastructure(key, part)
    overvechtEntrances(key, part)
    // The local Eemplein model owns the cinema, including its stepped roof.
    const high = (geo.high || []).filter(([x, z, style]) => style !== 'eemcinema' && !era?.cleared(x, z))
    civicBuildings(
      high.map(([x, z, style, parts], i) => [i, x, z, 0, parts]),
      part,
      high,
      new Set(),
      high.map(([, , style]) => ({ style })),
    )
    for (const [id, b] of blocks.entries()) {
      const [x, z, l, w] = b,
        f = traits[id]
      if (geo.mask?.some((r) => inside(x, z, r))) skip.add(id)
      if (
        skip.has(id) ||
        !(f.village || f.area === 'Bourtange' || Math.hypot(x - 123522, z + 94881) < 128) ||
        Math.min(l, w) < 4 ||
        Math.max(l, w) > 55 ||
        l * w > 800 ||
        ![0, 1, 2, 3, 4, 12, 16].includes(f.kind)
      )
        continue
      historicHouse(part(x, z), b, { ...f, village: true, area: f.area || '', height: false })
      villages.push(b)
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
    for (const [tile, row, id] of characteristic) {
      if (!plan(tile, row, id)) {
        const front = garden(id, 1),
          back = garden(id, -1)
        if (Math.max(front, back) > 3.2)
          tile.gardens.push([row, id, front >= back ? 1 : -1, Math.min(10, Math.max(front, back))])
      }
    }
    lodging.cabins(blocks, skip, garden, era && ((i) => !era.beforeSite(blocks[i][0], blocks[i][1])))
    for (const [type, x, z, r] of local.e || []) {
      if (['hedge', 'row', 'cup', 'flag'].includes(type)) continue
      for (const [i, [u, v, w, d]] of blocks.entries())
        if (Math.hypot(u - x, v - z) < r * 0.62 && Math.max(w, d) < r * 2.85) skip.add(i)
    }
    // A cinema or a large retail complex may also have a generic stage or garage POI.
    // Keep the measured outline of the entire building in that case.
    const complexes = roofs.filter(
      ([id]) =>
        ['cinema', 'retail', 'outlet'].includes(traits[id]?.style) && blocks[id][2] * blocks[id][3] > 3200,
    )
    for (const id of civicBuildings(complexes, part, blocks, skip, traits)) skip.add(id)
    // Replace only the small stage footprints matched by tools/podia.py.
    for (const [, , , , , stages] of events)
      if (stages)
        for (const [id, [px, pz]] of blocks.entries())
          if (stages.some(([x, z]) => px === x && pz === z)) skip.add(id)
    const barracks = buildingObjects(obj, blocks, part, skip, rings, outlines, vents, key, complexes)
    for (const [id, [x, z]] of blocks.entries()) if (onDeck(x, z)) skip.add(id)
    siteBuildings(community, blocks, part, skip, traits, events)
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
          j % 4 ? 'crown' : 'pine',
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
    allotments(extra.plots, part, blocks, skip, obstructs)
    const production = workshops(district, features, blocks, part, skip, traits, roofs, local, outlines)
    farmBuildings(production, blocks, part, skip, traits, roofs, outside.barn)
    const tenants = storefrontPoints(tx, tz).filter(([x, z]) => !inCore(x, z))
    storefronts(
      local,
      blocks,
      part,
      skip,
      roofs,
      true,
      tenants,
      features.filter(([k]) => k >= 24 && k <= 38).map(([, p]) => p),
    )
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
          f.levels,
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
      if ((!b[6] && (b[2] * b[3] >= 320 || f.historic || f.kind > 0)) || [8, 13, 15].includes(f.kind)) {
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
    if (core?.directions?.['b' + key] && extra.routes) {
      extra.routes = extra.routes.map(([kind, pts, ...rest]) => [kind, pts.slice(), ...rest])
      markDirections(extra.routes, core.directions['b' + key])
    }
    trailTraffic(extra, features, moving, wildlife)
    alignTraffic(community, features, moving, seed, wildlife)
    const noRecreation = recreationExclusion(features, onField, keepClear, (x, z) =>
      playground(x, z, playSites),
    )
    picnics(community, features, blocks, rings, wildlife, seed, noRecreation)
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
    outdoors(
      group,
      local,
      part,
      rings,
      wildlife,
      blocks,
      tx,
      tz,
      obstructs,
      clearOfTrees,
      (x, z) => playground(x, z, playSites) || keepClear(x, z),
    )
    furniture(local.p, part, features)
    const streets = [...features, ...lines.filter(([k]) => k > 0).map(([k, p]) => [k === 4 ? 35 : 36, p])]
    streetObjects(
      {
        ...district,
        kazerne: district.kazerne?.filter(
          (r) => !extra.sights?.some(([k, x, z]) => k === 'barracks' && inside(x, z, r)),
        ),
      },
      streets,
      blocks,
      part,
      wildlife,
      rings,
    )
    bridgeTraffic(
      moving,
      streets.filter(([k]) => k >= 22 && k <= 32).map(([, p]) => new Path(p)),
    )
    const obstacles = localObstacles(blocks, rings)
    const ways = streets
      .filter(([k]) => k >= 20 && k <= 38)
      .map(([k, p]) => [new Path(p), roadWidths[k - 20] * 0.5 || 1.2, k])
    const waysAt = nearbyRoads(ways)
    const avoid = (x, z, r = 0) =>
      obstacles(x, z, r) || waysAt(x, z, r).some(([p, w]) => p.project(x, z).error < w + r)
    drawLookouts(key, part, avoid, extra.decks)
    for (const [tile, [x, z, w, d], id, style, a] of characteristic) {
      const rand = generator(id * 6803 + 314109)
      if (rand() < (style === 'sand' ? 0.16 : 0.53)) continue
      const u = (rand() - 0.5) * Math.max(w, d),
        v = (style === 'sand' ? 1 : -1) * (Math.max(w, d) / 2 + 4 + rand() * 5.6)
      const X = x + Math.cos(a) * u - Math.sin(a) * v,
        Z = z + Math.sin(a) * u + Math.cos(a) * v
      if (avoid(X, Z, 1.65) || onField(X, Z, 2.5) || onZooPath(X, Z)) continue
      const h = 4.4 + rand() * 5.7
      tile.simple.box(0x63422d, X, h * 0.31, Z, 0.29, h * 0.62, 0.3)
      tile.simple.add(
        'crown',
        [0x83a957, 0x43734c, 0x5d9548, 0x618b47][id % 4],
        X,
        h * 0.68,
        Z,
        h * 0.61,
        h * 0.8,
        h * 0.61,
      )
    }
    const slope =
      settings.season === 'winter' && !inCore(tx * 1000 + 500, tz * 1000 + 500)
        ? parkSlope(
            community.park,
            (x, z, r) =>
              x < tx * 1000 + r ||
              x > (tx + 1) * 1000 - r ||
              z < tz * 1000 + r ||
              z > (tz + 1) * 1000 - r ||
              avoid(x, z, r) ||
              onField(x, z) ||
              obstructs(x, z, r) ||
              onRink(x, z),
          )
        : null
    const run = slope ? new Path([slope.slice(0, 2), slope.slice(2)]) : null
    if (slope) sledRun(wildlife, slope, 2)
    planting(
      key,
      part,
      (x, z, r) =>
        run?.project(x, z).error < 5 ||
        onRink(x, z) ||
        sledField(x, z) ||
        (holiday && inPark(x, z)) ||
        tunnelZone(x, z, 2) ||
        obstructs(x, z, r) ||
        avoid(x, z, r) ||
        onField(x, z),
      villages,
    )
    const tables = []
    plazas(
      key,
      obj,
      district,
      streets,
      part,
      moving,
      passage ? (x, z, r) => passage.blocked(x, z, r) || obstacles(x, z, r) : obstacles,
      (x, z) => waysAt(x, z, 2.6).some(([p, w, k]) => k >= 33 && p.project(x, z).error < w + 2.6),
      tables,
    )
    streetscape(key, wildlife, avoid, streets, moving, tables)
    if (settings.season === 'winter') {
      const sites = [...(extra.shop || []), ...(extra.chain || [])]
      const shopping = ways.filter(([p, w, k]) => {
        if (![30, 31, 33, 36].includes(k) || p.length < 13) return false
        const q = p.at(p.length / 2)
        if (inCore(q.x, q.z)) return false
        return (
          sites.filter(
            ([x, z]) =>
              Math.hypot(x - q.x, z - q.z) < Math.min(110, p.length * 0.55 + 26) &&
              p.project(x, z).error < 24,
          ).length >= (k === 33 ? 1 : 3)
        )
      })
      shoppingLights(
        part,
        shopping.map(([p, w, k]) => [p.points, Math.max(k < 33 ? 5.4 : 3.85, w + 1)]),
      )
    }
    dispatch(daily(key), streets, city?.roads, wildlife)
    terminal(key, daily(key), part, rings, wildlife, avoid)
    habitatDetails(key, extra, features, part, rings, noGrazing, avoid, wildlife)
    artworks(obj, part, avoid)
    habitats(obj, part, wildlife, (x, z, r) => onZooPath(x, z) || avoid(x, z, r))
    woodland(
      key,
      part,
      avoid,
      onZooPath,
      (x, z) => onField(x, z, 3) || rings.some(([ring]) => inside(x, z, ring)),
    )
    const gardensMapped = (extra.botany || []).filter(
      ([, , r]) => !obj.gardens?.some(([, , p]) => inside(...r[0], p)),
    )
    botanicalGardens({ gardens: [...(obj.gardens || []), ...gardensMapped] }, part, avoid)
    athletics(obj, part, moving)
    airfield(obj, part)
    parkRides(outside.rides, wildlife)
    recreation(
      { ...outside, boat: outside.boat?.filter(([type]) => type !== 'zeil') },
      part,
      rings,
      wildlife,
      blocks,
      features,
      obstructs,
      extra.fields,
      settings.season,
      key,
    )
    wildPlaces(key, extra, part, rings, wildlife, obj, blocks, noGrazing)
    for (const spot of fauna[key] || []) {
      const [x, z, type] = spot
      if (type === 'seal') {
        wildlife.push(seals(x, z))
      } else animals(spot, part, noGrazing, wildlife)
    }
    const species = wetlandBirds(tx * 1000 + 500, tz * 1000 + 500, env.park)
    if (species.length) {
      const random = generator(tx * 11171 + tz)
      for (let j = 0; j < 3; j++) {
        const kind = species[Math.floor(random() * species.length)]
        wildlife.push(
          flock(
            tx * 1000 + 120 + random() * 760,
            tz * 1000 + 120 + random() * 760,
            true,
            tx * 751 + tz + j,
            kind === 'zeearend' && j !== 0 ? 'grauwe gans' : kind,
          ),
        )
      }
    }
    const spots = [...(outside.a || []), env.animals, ...(env.extra || []), ...(env.groups || [])].filter(
      (p) => p && !inCore(...p),
    )
    if (spots.length) {
      const obstacles = features
        .filter(([k]) => k === 13 || k >= 20)
        .map(([k, ring, holes]) => ({ k, ring, holes, path: new Path(ring) }))
      for (const spot of spots) {
        const [x, z] = spot
        if (extra.fields?.some(([k, r]) => k !== 0 && inside(x, z, r))) continue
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
        if (clear) animals(spot, part, noGrazing, wildlife)
      }
    }
    let rails
    const groups = woodlandGroups(
      tx,
      tz,
      env.park,
      features,
      spots,
      (x, z, r) =>
        inCore(x, z) ||
        inPark(x, z) ||
        lodging.reserved(x, z) ||
        onZooPath(x, z) ||
        clearOfTrees(x, z) ||
        noGrazing(x, z, r) ||
        avoid(x, z, r) ||
        (rails ??= features.filter(([k]) => k >= 40).map(([, p]) => new Path(p))).some(
          (path) => path.project(x, z).error < r + 5,
        ),
    )
    for (const spot of groups) {
      animals(spot, part, noGrazing, wildlife)
      spots.push(spot)
    }
    if (env.park || env.marsh) {
      const water = !!env.marsh || ['De Biesbosch', 'Nieuw Land', 'Oostvaardersplassen'].includes(env.park)
      const x = tx * 1000 + 500,
        z = tz * 1000 + 500
      wildlife.push(flock(x, z, water || species.length > 0, tx * 751 + tz, species[0]))
      for (const [u, v] of spots)
        if (Math.hypot(x - u, z - v) > 180) wildlife.push(flock(u, v, water, u * 751 + v))
    }
    const coast = !!extra.surf?.length || !!coastalTerrain(key).length
    const sand = landMask(features, [15])
    for (const [x, z, kind] of trees) {
      if (era?.flooded(x, z)) continue
      if (onRink(x, z) || sledField(x, z) || run?.project(x, z).error < 5) continue
      if (coast && (!onShore(x, z) || ((kind === 19 || kind === 5) && sand(x, z)))) continue
      if (tunnelZone(x, z, 2)) continue
      const cover = era?.surface(x, z)
      if (cover && cover !== kind) continue
      if (lodging.reserved(x, z) || clearOfTrees(x, z) || playground(x, z, playSites) || keepClear(x, z))
        continue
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
        if (reed && (!onShore(x, z) || !onShore(x + 2, z + 2) || !onShore(x + 2, z) || !onShore(x, z + 2)))
          continue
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
      const groveBatch = t.distantTrees[Number(style === 1)]
      groveBatch.box(0x875b37, x, h * 0.26, z, 0.52, h * 0.5, 0.52)
      groveBatch.add(
        style === 1 ? 'farTree' : 'crown',
        [0x66ac49, 0x41865a, 0x98b748][style],
        x,
        h * 0.67,
        z,
        w,
        h * 0.7,
        w,
      )
    }
    schoolBuildings(key, part, city && core?.footprints ? core.footprints : outlines)
    for (const t of parts.values()) {
      gardenBirds(t)
      finishGardens(t)
      t.basic.finish(t.group)
      gardens(t, t.simple, true)
      t.simple.finish(t.medium)
      const n = t.medium.children.length
      for (const batch of t.distantTrees) batch.finish(t.medium)
      t.foliage = t.medium.children.slice(n)
      delete t.distantTrees
      t.group.add(t.medium)
      t.far.items.clear()
    }
    const lane = roadLanes(
      [...features, ...(district.brug || [])]
        .filter(([k]) => k >= 20 && (k <= 32 || k === 34 || k === 38))
        .map(([k, p]) => [roadWidths[k - 20], p]),
    )
    if (outside.r && settings.season !== 'winter') {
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
    if (era) historicalParking(group, era)
    lift(group)
    drawBridges(key, group, false, era)
    addLocks(key, wildlife)
    if (!era) crowds(obj, wildlife)
    for (const site of events) wildlife.push(showModel(site))
    for (const model of wildlife) group.add(model.group)
    const games = []
    for (const m of wildlife)
      if (m.field) {
        m.informal = parkCourt(m.field, community.park)
        games.push(m.field)
      }
    for (const row of obj.running || []) games.push(['athletics', ...row])
    for (const road of moving) orientTraffic(road)
    const sites = yearSites(
      key,
      extra,
      community,
      features,
      blocks,
      moving,
      parts,
      rings,
      avoid,
      core,
      lodging.pitches,
      games,
      noRecreation,
      passage,
    )
    if (era && sites.lamp)
      sites.lamp = sites.lamp.filter(({ x, z }) => !era.cleared(x, z) && !era.later(x, z))
    return {
      tx,
      tz,
      group,
      mesh,
      moving,
      rings,
      piers,
      parts,
      lane,
      wildlife,
      playSites,
      bulbs: extra.bulbs,
      yearSites: sites,
      verge: vergeTile(
        tx,
        tz,
        ways,
        roadWidths,
        district,
        core,
        obstacles,
        city?.roads,
        features.filter(([k]) => k === 40),
      ),
      visitorRoutes: visitorPaths(key),
    }
  }
  const showYear = yearScenes(scene)
  const flowers = flowerDisplay(scene)
  let frame = 0
  function update(x, z, d, travelling, ahead, treeFraction = 0.62) {
    frame++
    if (d < OVERVIEW_DISTANCE) sights.update(x, z, Math.min(d, 2600), settings.period?.year)
    visible.length = 0
    const radius = Math.min(5700, Math.max(ahead ? 1460 : 1080, d * 1.35))
    if (d < OVERVIEW_DISTANCE) updatePlatforms(x, z, Math.min(2900, radius), settings.period)
    const wanted = []
    if (ahead && d < OVERVIEW_DISTANCE && !travelling) {
      const u = Math.floor(ahead.x / 1000),
        v = Math.floor(ahead.z / 1000)
      lookup(u, v, u + ',' + v)
      available(u, v)
    }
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
    // At intermediate zoom an empty city block is conspicuous. First fill
    // the centre with inexpensive shells, then refine in distance order.
    // Avoid the second pass at street level or when just one tile changes.
    const shells = d >= 1650 && wanted.filter(({ key, r }) => r <= 2900 && !cache.has(key)).length
    const filling = shells > 1 || (shells === 1 && wanted.some(({ key }) => cache.get(key)?.preview))
    let budget = d > 3600 ? 7 : 2
    let built = false
    const now = performance.now(),
      deadline = now + 6
    for (const { u, v, key, r } of wanted.sort((a, b) => a.priority - b.priority)) {
      let t = cache.get(key)
      const preview = filling && !t && r <= 2900
      const distant = preview || r > 2900
      if (
        !t ||
        t.period !== settings.period ||
        (t.distant && !filling && (r < 2450 || (t.preview && r <= 2900))) ||
        (!distant && (t.season !== settings.season || t.bloom !== inBloom(settings)))
      ) {
        const ready = distant || available(u, v)
        if ((!budget || !ready) && !t) continue
        if (budget && ready && (!built || performance.now() < deadline)) {
          built = true
          if (t) release(t)
          cache.set(key, (t = load(u, v, key, distant, preview)))
          t.period = settings.period
          t.season = settings.season
          t.bloom = inBloom(settings)
          budget -= distant ? 0.5 : 1
          budget = Math.max(0, budget)
        }
      }
      if (!t || t.period !== settings.period) continue
      t.seen = frame
      t.group.visible = true
      if (t.distant ? t.wildlife.length && r < 5700 : r < (d > 1300 ? 3320 : 2100)) visible.push(t)
      else if (t.wildlife) for (const model of t.wildlife) model.group.visible = false
      for (const s of t.parts.values()) {
        const dist = Math.hypot(x - s.x, z - s.z)
        let close = streetDetail(
          dist,
          d,
          s.detail?.visible,
          ahead && Math.hypot(ahead.x - s.x, ahead.z - s.z) < 430,
        )
        if (close && !s.detail && built && performance.now() >= deadline) close = false
        if (close && !s.detail) {
          built = true
          detail(s, t.period?.year)
          if (t.period) historicalParking(s.detail, tilePeriod(t.period, key))
          lift(s.detail)
        }
        updateBirds(s, now / 1000, dist < 650 && d < 1200)
        switchDetail(s, close, now)
        if (s.medium.visible)
          for (const tree of s.foliage)
            tree.count = Math.ceil(tree.instanceMatrix.count * (dist > 1050 || d > 2700 ? treeFraction : 1))
        gardenLights(s, settings.season === 'winter', dist < 820 && d < 1400)
        s.group.visible = dist < radius + 170
      }
    }
    flowers(x, z, d, visible, travelling || (!inBloom(settings) && settings.season !== 'summer'))
    let releases = 6
    for (const [key, t] of cache)
      if (t.seen !== frame) {
        t.group.visible = false
        if (releases > 0 && (frame - t.seen > 65 || cache.size > 55)) {
          releases--
          release(t)
          cache.delete(key)
        }
      }
    return built
  }
  const network = junctions()
  let previousClock
  function traffic(draw, view, state, clock, targets) {
    const dt = Math.max(0, Math.min(0.2, clock - (previousClock ?? clock)))
    previousClock = clock
    showYear(visible, view, state, clock)
    for (const tile of visible)
      for (const model of tile.wildlife) {
        if (
          (model.sport === 'racing' && !state.car) ||
          (model.sport && !sporting(model.sport, state)) ||
          ((model.visitor || model.worker || model.leisure) && darkHours(state)) ||
          (model.corso &&
            (state.climate?.automatic
              ? state.climate.event !== 'Bloemencorso'
              : state.season !== 'spring' && state.season !== 'summer')) ||
          (model.pont && !state.ferries) ||
          (model.leisure && (!state.launches || !state.water)) ||
          (model.traffic && !state.car) ||
          (model.visitor && !state.people) ||
          (model.worker && !state.people)
        )
          model.group.visible = false
        else model.update(view, clock, state, targets)
      }
    if (!(state.period?.year < 1960)) flightsAndRacing(visible, draw, view, state, clock, targets)
    if (view.d > 3050) return
    const buses = [...targets.values()].filter(
      (p) => p.kind === 'bus' && Math.hypot(view.x - p.x, view.z - p.z) < 1200,
    )
    const occupied = new Map()
    for (const tile of visible)
      for (const model of tile.wildlife) {
        if (!model.traffic || !model.group.visible) continue
        const { x, z } = model.vehicle?.position || model.group.position
        if (
          buses.some((q) => {
            const c = Math.cos(q.angle),
              s = Math.sin(q.angle)
            return (
              Math.abs(c * (x - q.x) + s * (z - q.z)) < 8 && Math.abs(c * (z - q.z) - s * (x - q.x)) < 2.35
            )
          })
        ) {
          model.group.visible = false
          continue
        }
        const key = Math.floor(x / 6) * 100000 + Math.floor(z / 6)
        occupied.set(key, [{ x, z, r: 3.26 }])
      }
    network.update(visible)
    network.begin(dt, state.roadAlerts?.sites)
    const { shoppers } = crowd(state)
    for (const t of visible)
      for (const road of t.moving) {
        const { path, kind, seed, density, dog, disabled, plaza, runner } = road
        if (disabled || (runner && !sporting('athletics', state)) || (road.mtb && darkHours(state))) continue
        const walk = kind === 33 || kind === 36 || kind === 37,
          cycle = kind === 35
        if (walk || cycle ? !state.people : !state.car) continue
        if (!road.agents) {
          road.agents = []
          const n =
            runner || plaza
              ? 1
              : Math.floor(
                  (path.length * network.volume(road)) /
                    cycleDensity(
                      density || (walk ? (kind === 33 ? 8 : 127) : cycle ? 94 : 153),
                      cycle && road.rural,
                    ) +
                    seed,
                )
          const starts = walk ? null : trafficStarts(road, n, seed)
          const year = state.period?.year
          if ((year < 1970 && road.mtb) || (cycle && year < 1885)) continue
          for (let i = 0; i < n; i++) {
            const mix = generator(Math.round(seed * 973598) + i * 7919)
            const cart =
              !walk && !cycle && (year < 1910 || (year < 1950 && mix() < (year < 1925 ? 0.66 : 0.23)))
            if (!walk && !cycle && year < 1960 && mix() > (year < 1946 ? 0.37 : 0.64)) continue
            const speed = cart
              ? 2.45 + mix() * 0.55
              : runner
                ? 3.5 + seed * 2
                : dog
                  ? 1.14
                  : walk
                    ? 0.85 + mix() * 0.68
                    : cycle
                      ? (road.mtb ? 4.7 : 3.3) + mix() * 1.7
                      : 6.15 + mix() * 1.85
            const initial = walk ? (!runner && !plaza && !dog && mix() > 0.5 ? -1 : 1) : starts[i].dir
            const dir = road.mtb ? network.rideDirection(road, initial) : initial
            const pause = !runner && !plaza && !dog && walk && mix() < 0.18
            const offset = !walk
              ? starts[i].offset
              : path.length * (seed + (i + (walk && !dog ? mix() * 0.89 : 0)) / n)
            const model = walk
              ? 'wandelaar' + ((i + Math.floor(seed * 12)) % 4)
              : cycle
                ? road.mtb
                  ? 'fietsMTB'
                  : 'fiets' + (i % 2)
                : (i + Math.floor(seed * 1000)) % 23 === 1
                  ? 'motor'
                  : 'car' + ((i + Math.floor(seed * 8)) % 8)
            road.agents.push({
              road,
              home: road,
              onMap: !!state.period,
              initialDir: dir,
              dir,
              seed: Math.floor(mix() * 4294967296),
              d: offset % path.length,
              startD: offset % path.length,
              offset,
              speed: pause ? 0 : speed,
              cart,
              model: cart ? 'car1' : model,
              side: walk
                ? kind === 33
                  ? 0.3 + mix() * 1.9
                  : 0.33 + mix() * 0.18
                : cycle
                  ? (road.edge ?? 0.52)
                  : 1.4,
              scale: walk && !runner && !plaza && mix() < 0.22 ? 0.65 : 1,
              phase: seed * 3 + i,
            })
          }
        }
        for (const a of road.agents) {
          if ((walk || cycle) && !outAtNight(a.seed, state)) continue
          if (road.shopping && (a.seed % 1000) / 1000 > shoppers) continue
          if (a.cooldown > 0) {
            a.cooldown -= dt
            continue
          }
          const fixed = runner || plaza || dog
          if (!fixed && !a.road.links) {
            a.road = road
            a.d = a.offset % path.length
            a.last = null
          }
          const travel = dt * a.speed
          let step = fixed
            ? travel
            : (state.signals?.limit(a.last, travel, walk ? 'walk' : cycle ? 'bike' : 'car', a, dt) ?? travel)
          if (!fixed && !walk && !cycle) step = network.limit(a, step)
          if (!fixed) step = draw.busLimit?.(a, step, !walk && !cycle) ?? step
          const holding = step < travel && step < 0.0001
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
          if (next.ended) {
            restart(a)
            continue
          }
          let p = holding
            ? { ...a.last }
            : fixed
              ? position(next, a.side, null, step)
              : streetPose(draw, network, next, a, step, !walk && !cycle)
          if (
            ((walk || cycle) && quietCoast(p.x, p.z)) ||
            (!runner && !plaza && !road.localCycle && !road.supplement && inCore(p.x, p.z)) ||
            Math.hypot(view.x - p.x, view.z - p.z) > (walk || cycle ? 1320 : 1850)
          ) {
            Object.assign(a, next)
            a.last = null
            continue
          }
          p.y = runner ? 0.3 : 0.17
          if (runner) p.runner = true
          p.scale ??= a.scale
          const r = walk ? 0.28 : cycle ? 0.38 : 1.04
          function place(q, phase) {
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
          const allowed = fixed || holding || network.mayEnter(a)
          let moved = allowed && place(p, step ? a.phase : 0)
          if (!moved && allowed && !fixed && step && (walk || cycle)) {
            const alt = sidestep(p, a.last, step, cycle)
            if (alt && place(alt, a.phase)) {
              p = alt
              moved = true
            }
          }
          if (moved) {
            a.wait = 0
            Object.assign(a, next)
            a.last = p
            if (!holding) a.phase += dt * (runner ? 9 : 5)
          } else if (!fixed) {
            if (step && !holding && delayed(a, dt)) restart(a)
            else if (a.last) place(a.last, 0)
          }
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
              [...unpackCell(encoded, key).features, ...(districtData(key).brug || [])]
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
  return { match, update, traffic, lane, berth: docks.place, refresh, visible }
}
