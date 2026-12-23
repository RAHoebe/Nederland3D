import { trainReports, regionalFixes, timedRoutes, timedPosition, simulationRail } from './rail.js'
import { yardEdge } from './emplacement.js'
import { futureRoad } from './tijdreis.js'
import { closedSegments } from './jaartal.js'
import { consist, drawCoaches } from './materieel.js'
import { railMotion, railPose } from './ovbeweging.js'
import { motorwayGraph } from './motorways.js'
import { registerMotorways } from './lanes.js'
import { overviewPainter, paint, timing } from './overview.js'
import { shoalPoint } from './nature.js'
const sandbank = ([ring]) => ring.every(([x, z]) => shoalPoint(x, z))
import { overviewWater } from './water.js'
import { OVERVIEW_DISTANCE, BACKDROP_DISTANCE, atlasSpan } from './mapScale.js'
import * as T from 'three'
import { landscapeMaterial, overviewMaterial } from './seasons.js'
import { networkLines } from './networkLines.js'
import { skyline } from './horizon.js'
import { Path, clamp } from './geometry.js'
import { inCore, inRegion } from './region.js'
import { stations, activeStop, boardTrains } from './stops.js'
import { attractions } from './attractions.js'

export const distance = (x, z, a, b) => Math.hypot(x - a, z - b)
export function nearest(entries, x, z) {
  let best,
    score = Infinity
  for (const item of entries) {
    const r = (x - item[2]) ** 2 + (z - item[3]) ** 2
    if (r < score) {
      score = r
      best = item
    }
  }
  return best
}
export function catalog(data) {
  const towns = data.places.filter((p) => p[0] === 'city' || p[0] === 'town')
  const stops = stations.map(({ name, x, z, code }) => ['station', name, x, z, code])
  const regional = towns.filter((p) => inRegion(p[2], p[3]))
  const roads = []
  for (const [k, name, pts] of data.routes)
    if (k === 20 && name) {
      const p = new Path(pts)
      if (p.length > 50) {
        const { x, z, angle } = p.at(p.length * 0.5)
        roads.push(['road', name, x, z, angle])
      }
    }
  const villages = data.places.filter((p) => p[0] === 'village' && inRegion(p[2], p[3]))
  return { towns, stations: stops, regional, roads, villages, settlements: [...towns, ...villages] }
}
// Keep a landmark associated with its city even just outside the urban core.
export function settlementAt(places, x, z) {
  const landmark = attractions.find((p) => Math.hypot(p.x - x, p.z - z) < Math.max(200, p.length))
  const city = landmark && places.regional.find((p) => p[1] === landmark.city)
  return city || nearest(places.settlements, x, z)
}
export const cameraFor = ([kind, name, x, z]) => {
  if (name === 'Giethoorn') return [48110, -63302, 186, 1.09, 0.49, 4]
  if (name === 'Thorn') return [31101, 110568, 177, -0.78, 0.44, 6]
  if (name === 'Marken') return [-19182, -33811, 196, -0.6, 0.41, 4]
  if (name === 'Volendam') return [-21280, -37833, 268, 1.2, 0.39, 8]
  if (name === 'Naarden') return [-15350, -15770, 1880, -0.17, 1.13]
  if (name === 'Bourtange') return [123515, -94882, 986, -0.29, 1.13]
  if (name === 'Heusden' && x < 0) return [-17039, 46747, 1850, -0.3, 1.19]
  if (name === 'Amsterdam') return [-33910, -24350, 405, 1.24, 0.59, 13]
  const site = attractions.find((p) => p.city === name && (kind === 'city' || kind === 'town'))
  if (site) return site.camera
  return [
    x,
    z,
    inRegion(x, z) ? (kind === 'station' ? 450 : 680) : 18500,
    -0.12,
    inRegion(x, z) ? 0.75 : 1.39,
  ]
}
function overview(c, x0, z0, span) {
  const map = c.pixels ? new T.DataTexture(c.pixels, c.width, c.width) : new T.CanvasTexture(c)
  if (c.pixels) {
    map.needsUpdate = true
    map.magFilter = T.LinearFilter
    map.flipY = false
    map.repeat.y = -1
    map.offset.y = 1
  }
  map.colorSpace = T.SRGBColorSpace
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  const mesh = new T.Mesh(
    new T.PlaneGeometry(span, span),
    overviewMaterial(new T.MeshBasicMaterial({ map, fog: false })),
  )
  mesh.rotation.x = -Math.PI * 0.5
  mesh.position.set(x0, -0.8, z0)
  mesh.userData.span = span
  mesh.material.depthWrite = false
  mesh.renderOrder = -85
  return mesh
}
function gridKey(x, z) {
  return Math.floor(x / 2000) * 1000 + Math.floor(z / 2000)
}
import { installHighways } from './highways.js'
export function indexNetwork(routes, decks = new Set()) {
  let order = 0
  const grid = new Map()
  const items = []
  for (const [kind, name, pts, count, aux] of routes) {
    if (kind === 41) continue
    const deck = (kind === 20 || kind === 21) && decks.has(order++)
    const path = new Path(pts)
    if (path.length < 1) continue
    const item = { kind, name, path, seed: items.length, aux, deck }
    if (kind === 20 || kind === 21) item.lanes = count || (kind === 20 ? 2 : 1)
    items.push(item)
    const cells = new Set()
    for (let d = 0; d < path.length + 240; d += 240) {
      const p = path.at(d)
      for (const dx of [-130, 130]) for (const dz of [-130, 130]) cells.add(gridKey(p.x + dx, p.z + dz))
    }
    for (const key of cells) {
      if (!grid.has(key)) grid.set(key, [])
      grid.get(key).push(item)
    }
  }
  return { grid, items }
}
// OSM splits a continuous track at bridges, platforms and points. Walk forward
// along the best aligned shared endpoint, never jump to a nearby parallel track.
export function connectedRoute(grid, match, reach) {
  const used = new Set([match.path])
  const extend = (sign, available) => {
    let path = match.path
    const points = []
    while (available < reach && used.size < 60) {
      const end = path.at(sign > 0 ? path.length : 0)
      const heading = end.angle + (sign < 0 ? Math.PI : 0)
      let best
      for (const item of grid.get(gridKey(end.x, end.z)) || []) {
        const other = item.path
        if (used.has(other) || item.kind !== 40) continue
        for (const direction of [1, -1]) {
          const start = other.at(direction > 0 ? 0 : other.length)
          if (Math.hypot(start.x - end.x, start.z - end.z) > 0.1) continue
          const alignment = direction * Math.cos(start.angle - heading)
          if (alignment > 0.83 && (!best || alignment > best.alignment))
            best = { other, direction, alignment }
        }
      }
      if (!best) break
      sign = best.direction
      path = best.other
      used.add(path)
      available += path.length
      if (sign > 0) points.push(...path.points.slice(1))
      else points.push(...path.points.slice(0, -1).reverse())
    }
    return points
  }
  const front = extend(1, match.path.length - match.d)
  const back = extend(-1, match.d).reverse()
  if (!front.length && !back.length) return match
  const path = new Path([...back, ...match.path.points, ...front])
  return { ...match, path, d: match.d + path.distances[back.length] }
}
export function matchRail(grid, row) {
  const x = (row.lng - 5.387) * 68430,
    z = (52.154 - row.lat) * 111270
  const heading = ((row.richting - 90) * Math.PI) / 180
  let best
  for (const { kind, path } of grid.get(gridKey(x, z)) || []) {
    if (kind !== 40) continue
    const m = path.project(x, z)
    const dot = Math.cos(heading - path.at(m.distance).angle) || 1
    const score = m.error + (1 - Math.abs(dot)) * 20
    if (!best || best.score > score) best = { score, path, d: m.distance, sign: dot < 0 ? -1 : 1 }
  }
  return best?.score < 90 ? best : null
}
export function national(scene, data, places, state, onLocation) {
  const { grid, items } = indexNetwork(data.routes, new Set(data.decks))
  const highwayGraph = motorwayGraph(items)
  installHighways(highwayGraph.roads)
  registerMotorways(items)
  const sidings = [],
    sidingIDs = []
  let railIndex = 0,
    sidingYear
  for (const [kind, , points, special] of data.routes) {
    if (kind !== 40) continue
    for (let i = 1; i < points.length; i++) {
      const index = railIndex++
      if (!special) continue
      const [x, z] = points[i - 1],
        [u, v] = points[i]
      if (inCore(x, z)) continue
      const len = Math.hypot(u - x, v - z) || 1
      for (const side of [-0.86, 0.86]) {
        const a = ((v - z) * side) / len,
          b = ((x - u) * side) / len
        sidingIDs.push(index)
        sidings.push(x + a, 0.245, z + b, u + a, 0.245, v + b)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(sidings, 3))
  const stationRails = new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0x36485b }))
  scene.add(stationRails)
  const land = data.coast.map(([ring]) => new T.Shape(ring.map(([x, z]) => new T.Vector2(x, -z))))
  const landSegments = new Map()
  for (const [ring] of data.coast) {
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = ring[i - 1],
        [u, v] = ring[i]
      for (let j = Math.floor(Math.min(b, v) / 500); j <= Math.floor(Math.max(b, v) / 500); j++) {
        const y = j * 500 + 250
        if (b > y === v > y) continue
        if (!landSegments.has(j)) landSegments.set(j, [])
        landSegments.get(j).push(a + ((u - a) * (y - b)) / (v - b))
      }
    }
  }
  // No second, simplified cut-out of the IJsselmeer. It used to flood the
  // Eemhof and other land between the surveyed banks of the Randmeren.
  const base = new T.Mesh(
    new T.ShapeGeometry(land),
    landscapeMaterial(new T.MeshLambertMaterial({ color: 0x9eca66, side: T.DoubleSide })),
  )
  // Fill the hinterland under otherwise uncovered farmland in border tiles.
  const abroad = new T.Mesh(
    new T.ShapeGeometry(
      (data.surround?.[0] || []).map((r) => new T.Shape(r.map(([x, z]) => new T.Vector2(x, -z)))),
    ),
    landscapeMaterial(new T.MeshLambertMaterial({ color: 0x9eca66, side: T.DoubleSide, depthWrite: false })),
  )
  abroad.rotation.x = -Math.PI * 0.5
  abroad.position.y = -0.18
  abroad.renderOrder = -82
  scene.add(abroad)
  let context
  const sea = new T.Mesh(
    new T.PlaneGeometry(480000, 480000),
    landscapeMaterial(new T.MeshLambertMaterial({ color: 0x3797ad, side: T.DoubleSide, depthWrite: false })),
  )
  sea.position.y = -0.28
  sea.rotation.x = -Math.PI * 0.5
  sea.renderOrder = -84
  scene.add(sea)
  base.rotation.x = -Math.PI * 0.5
  base.position.y = -0.12
  base.receiveShadow = true
  base.material.depthWrite = false
  base.renderOrder = -80
  const sand = new T.Mesh(
    new T.ShapeGeometry(land.filter((_, i) => sandbank(data.coast[i]))),
    landscapeMaterial(new T.MeshLambertMaterial({ color: 0xe4cc94, side: T.DoubleSide, depthWrite: false })),
  )
  sand.rotation.x = base.rotation.x
  sand.position.y = -0.11
  sand.renderOrder = -79
  sand.receiveShadow = true
  scene.add(base, sand)

  const daylight = new T.Color()
  const ocean = new T.Mesh(
    new T.PlaneGeometry(6000000, 6000000),
    new T.MeshBasicMaterial({ color: 0x77b8c2, fog: false }),
  )
  ocean.position.y = -400
  ocean.renderOrder = -95
  ocean.material.depthWrite = false
  ocean.rotation.x = -Math.PI * 0.5
  scene.add(ocean)
  const keyCities = [
    'Amsterdam',
    'Rotterdam',
    'Utrecht',
    'Amersfoort',
    'Den Haag',
    "'s-Gravenhage",
    'Groningen',
    'Maastricht',
    'Eindhoven',
    'Arnhem',
    'Zwolle',
    'Leeuwarden',
    'Middelburg',
    'Enschede',
    'Breda',
    'Almere',
    'Apeldoorn',
    'Nijmegen',
  ]
  const order = ([kind, name]) =>
    keyCities.includes(name) ? keyCities.indexOf(name) : kind === 'city' ? 50 : 100
  const labels = [...places.towns].sort((a, b) => order(a) - order(b)).map((place) => ({ place }))
  const project = new T.Vector3()
  const cityscape = skyline(scene)
  const lines = networkLines(scene, data)
  let localLines
  function busRoads(routes) {
    const used = new Set()
    localLines = []
    for (const [base, dir, , , parts, type] of routes) {
      if (type !== 3 || used.has(base + dir)) continue
      used.add(base + dir)
      for (const points of parts) {
        let x1 = Infinity,
          x2 = -Infinity,
          z1 = Infinity,
          z2 = -Infinity
        for (const [x, z] of points) {
          x1 = Math.min(x, x1)
          x2 = Math.max(x, x2)
          z1 = Math.min(z, z1)
          z2 = Math.max(z, z2)
        }
        localLines.push({ points, x1, x2, z1, z2 })
      }
    }
  }
  let painter
  const activeLabels = new Set()
  const labelProjection = new T.Matrix4(),
    labelView = new T.Matrix4()
  let labelWidth, labelHeight, labelDistance, labelYear
  const edge = { value: new T.Vector3() }
  let atlas,
    transition,
    prior,
    live = []
  function update(view, camera, night, goal = view, renderer) {
    const { x, z, d } = view
    const far = d >= OVERVIEW_DISTANCE
    const aspect = innerWidth / innerHeight
    const span = atlasSpan(d, aspect, atlas?.userData.span)
    const target = atlasSpan(goal.d, aspect, span)
    const anticipating = goal.d > BACKDROP_DISTANCE && Math.hypot(x - goal.x, z - goal.z) < d * 0.3
    const next = anticipating && goal.d > d ? target : span
    const active = d > BACKDROP_DISTANCE || anticipating
    const size = Math.min(
      3072,
      Math.max(2048, Math.ceil((Math.max(innerWidth, innerHeight) * 1.45) / 512) * 512),
    )
    const refresh =
      active &&
      (!atlas ||
        atlas.userData.year !== state.period?.year ||
        atlas.userData.span !== next ||
        atlas.userData.size !== size ||
        (next < 300000 && distance(atlas.position.x, atlas.position.z, x, z) > next * 0.19))
    if (refresh && !painter)
      painter = overviewPainter({
        coast: data.coast,
        sand: data.coast.map(sandbank),
        water: overviewWater,
        surround: data.surround,
        lines: localLines,
      })
    const done = painter?.(
      refresh
        ? {
            x: next >= 300000 ? -8000 : x,
            z: next >= 300000 ? 3000 : z,
            span: next,
            size,
            year: state.period?.year,
          }
        : null,
      state.period?.ground,
      state.period?.roads?.streets,
    )
    if (done) {
      if (atlas) {
        if (transition) {
          transition.removeFromParent()
          transition.material.dispose()
          transition = null
        }
        atlas.removeFromParent()
        atlas.geometry.dispose()
        atlas.material.map.dispose()
        atlas.material.dispose()
      }
      atlas = overview(done.image, done.x, done.z, done.span)
      atlas.userData.year = done.year
      atlas.userData.size = done.size
      if (renderer) {
        const start = performance.now()
        renderer.initTexture(atlas.material.map)
        timing('upload', performance.now() - start)
      }
      scene.add(atlas)
      if (done.year && done.span < 300000) {
        // Reuse the active texture. A radial fade conceals the straight edges of
        // the 1 km detail cells, also during the final zoom to the regional map.
        transition = new T.Mesh(
          atlas.geometry,
          overviewMaterial(
            new T.MeshBasicMaterial({
              map: atlas.material.map,
              fog: false,
              depthTest: false,
              depthWrite: false,
              transparent: true,
            }),
            edge,
          ),
        )
        transition.position.copy(atlas.position)
        transition.rotation.copy(atlas.rotation)
        transition.renderOrder = -84
        scene.add(transition)
      }
    }
    const showAtlas = !!atlas && d > BACKDROP_DISTANCE
    cityscape(x, z, d, state.period)
    lines(d, night, state.period)
    if (!far && sidingYear !== state.period?.year) {
      sidingYear = state.period?.year
      if (sidingYear) {
        const closed = closedSegments(state.period, 40)
        const indices = []
        for (let i = 0; i < sidingIDs.length; i++) {
          const j = i * 6
          if (
            !closed(sidingIDs[i]) &&
            !yardEdge((sidings[j] + sidings[j + 3]) / 2, (sidings[j + 2] + sidings[j + 5]) / 2, sidingYear)
          )
            indices.push(i * 2, i * 2 + 1)
        }
        geo.setIndex(indices)
      } else geo.setIndex(null)
    }
    stationRails.visible = !far
    if (atlas) {
      atlas.visible = d > BACKDROP_DISTANCE
      atlas.material.color.setHex(night ? 0x6982a1 : 0xffffff)
      if (transition) {
        transition.visible = showAtlas && !far && atlas.userData.year === state.period?.year
        transition.material.color.copy(atlas.material.color)
        edge.value.set(x, z, T.MathUtils.smoothstep(d, OVERVIEW_DISTANCE * 0.75, OVERVIEW_DISTANCE))
      }
    }

    ocean.visible = far
    ocean.material.color.setHex(0x77b8c2).multiply(atlas?.material.color || daylight)
    abroad.visible = sand.visible = base.visible = sea.visible = !showAtlas
    if (showAtlas && !context && data.surround) {
      context = overview(
        paint(
          document.createElement('canvas'),
          { surround: data.surround, coast: [], water: [], summary: [] },
          0,
          0,
          1620000,
          [],
        ),
        0,
        0,
        1620000,
      )
      context.renderOrder = -89
      context.position.y = -1.5
      scene.add(context)
    }
    if (context) {
      context.visible = showAtlas
      context.material.color.copy(atlas.material.color)
    }
    if (d <= 3200) {
      for (const item of activeLabels) item.btn.hidden = true
      activeLabels.clear()
      labelDistance = undefined
      return far
    }
    if (
      labelYear === state.period?.year &&
      labelDistance === d &&
      labelWidth === innerWidth &&
      labelHeight === innerHeight &&
      labelView.equals(camera.matrixWorldInverse) &&
      labelProjection.equals(camera.projectionMatrix)
    )
      return far
    labelYear = state.period?.year
    labelDistance = d
    labelWidth = innerWidth
    labelHeight = innerHeight
    labelView.copy(camera.matrixWorldInverse)
    labelProjection.copy(camera.projectionMatrix)
    const used = []
    const previousLabels = new Set(activeLabels)
    activeLabels.clear()
    for (const item of labels) {
      if (used.length >= 28) break
      const [, name, px, pz] = item.place
      if ((d < 210000 || order(item.place) < 50) && distance(px, pz, x, z) < d * 1.35) {
        if (state.period && futureRoad(state.period, px, pz, 'land')) continue
        project.set(px, 0, pz).project(camera)
        const left = (project.x + 1) * innerWidth * 0.5,
          top = (1 - project.y) * innerHeight * 0.5 + (name === 'Amersfoort' && d > 210000 ? -28 : 0)
        const w = name.length * 3.6 + 10
        if (
          !(top > innerHeight - 245 && (left < 185 || left > innerWidth - 98)) &&
          Math.abs(project.z) < 1 &&
          left > w &&
          left < innerWidth - w &&
          top > 88 &&
          top < innerHeight - 97 &&
          !used.some(([u, v, r]) => Math.abs(u - left) < r + w + 5 && Math.abs(v - top) < 31)
        ) {
          if (!item.btn) {
            const btn = (item.btn = document.createElement('button'))
            btn.className = 'mapLabel'
            btn.textContent = name
            btn.onclick = () => onLocation(item.place)
            document.getElementById('labels').append(btn)
          }
          item.btn.style.transform =
            'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px) translate(-50%,-50%)'
          used.push([left, top, w])
          if (item.btn.hidden) item.btn.hidden = false
          activeLabels.add(item)
          previousLabels.delete(item)
        }
      }
    }
    for (const item of previousLabels) item.btn.hidden = true
    return far
  }
  const followRail = railMotion(),
    reports = trainReports()
  let snapshot,
    timed = new Map(),
    simulate,
    lastOV,
    fixes = new Map()
  let priorBoard,
    lastBoardSample = 0
  function traffic(draw, view, clock, targets, selected) {
    const rows = reports(state.expectNS ? state.trains : null, clock)
    if (!state.train) return
    const refresh = snapshot !== state.railTimes
    if (refresh) {
      snapshot = state.railTimes
      timed = snapshot ? timedRoutes(snapshot, state.trainSchedule()) : new Map()
    }
    const far = view.d >= OVERVIEW_DISTANCE,
      now = Date.now(),
      active = state.expectNS || (state.publicRail && snapshot && now - snapshot.time < 180000)
    if (refresh || lastOV !== state.ov) {
      lastOV = state.ov
      fixes = regionalFixes(lastOV, timed, now)
    }
    if (prior !== rows || priorBoard !== state.boards || (rows && now - lastBoardSample > 3000)) {
      prior = rows
      priorBoard = state.boards
      lastBoardSample = now
      live = []
      for (const row of prior ? [...prior, ...boardTrains(state.boards, prior, now)] : []) {
        const stop = activeStop(state.boards, row, now)
        const x = (row.lng - 5.387) * 68430,
          z = (52.154 - row.lat) * 111270
        let match = matchRail(grid, row),
          mark
        if (stop) {
          const [sx, sz] = stop.pos
          const at = matchRail(grid, { lng: sx / 68430 + 5.387, lat: 52.154 - sz / 111270 })
          if (at) {
            const route = connectedRoute(grid, at, 2100)
            const m = route.path.project(x, z)
            const angle = route.path.at(route.d).angle
            const sign = Math.cos(((row.richting - 90) * Math.PI) / 180 - angle) < 0 ? -1 : 1
            if (stop.dwell || m.error < 15) {
              mark = route.d
              match = { path: route.path, d: stop.dwell ? mark : m.distance, sign }
            }
          }
        }
        // Keep a reported position even at yards or across gaps in the simplified rail graph.
        if (!match && Math.abs(x) < 150000 && Math.abs(z) < 175000) {
          const a = (((+row.richting || 0) - 90) * Math.PI) / 180
          match = {
            path: new Path([-1, 1].map((s) => [x + s * 310 * Math.cos(a), z + s * 310 * Math.sin(a)])),
            d: 310,
            sign: 1,
            isolated: true,
          }
        }
        if (!match) continue
        const speed = Math.max(0, +row.snelheid || 0) / 3.6
        const type = /^(SPR|S|ST|RS|RE)/.test(row.type) ? 'spr' : 'ic'
        live.push({
          ...connectedRoute(grid, match, Math.min(2800, 350 + speed * 36)),
          ...(mark != null ? match : {}),
          mark,
          stop,
          sample: row.sampleTime ?? clock,
          missing: !!row.until,
          id: 'ns' + row.treinNummer,
          title: (row.estimate ? 'Geschat' : row.type || 'NS') + ' ' + row.treinNummer,
          speed: match.isolated ? 0 : speed,
          type,
        })
      }
    }
    const updates = active && snapshot && now - snapshot.time < 180000
    function train(t, d, speed, source, stopped = false, simulation = false) {
      const { id, title, type } = t
      let { path, sign = 1 } = t
      let dx = 0,
        dz = 0
      if (!simulation) {
        const next = followRail(
          id,
          path,
          clamp(d, 0, path.length),
          sign,
          speed,
          clock,
          stopped,
          () => (updates && timed.get(id)?.path) || (id === selected ? state.railInfo?.route?.path : null),
        )
        if (next.waiting) {
          if (clock - next.time > 60) return
          source = 'Wachten op aansluitende treinpositie'
        }
        ;({ draw: d, velocity: speed, path, sign, dx, dz } = next)
      }
      const p = path.at(d)
      if (id !== selected && distance(p.x, p.z, view.x, view.z) > view.d * 2.7 + 1250) return
      if (state.period && futureRoad(state.period, p.x, p.z, 'rail')) return
      if (
        (simulation || t.stops) &&
        id !== selected &&
        !onLand(p) &&
        !grid.get(gridKey(p.x, p.z))?.some((r) => r.kind === 40 && r.path.project(p.x, p.z).error < 45)
      )
        return
      const pose = railPose(path, d)
      const target = {
        ...pose,
        x: pose.x + dx,
        z: pose.z + dz,
        dx,
        dz,
        kind: 'train',
        path,
        d,
        angle: pose.angle + (sign < 0 ? Math.PI : 0),
        title,
        short: (source.includes('geschat') && t.stops ? '≈ ' : '') + title,
        speed,
        source: state.period ? 'Simulatie · huidige dienstregeling' : source,
        coaches: [],
        formation: consist(state, id, type),
        simulatedStops: simulation ? t.stops : undefined,
        estimate: (!!t.stops && source.includes('geschat')) || title.startsWith('Geschat'),
      }
      if (!far) drawCoaches(draw, target, sign, 0.31)
      targets.set(id, target)
    }
    const occupied = new Set()
    if (prior)
      for (const t of live) {
        occupied.add(t.id)
        const age = clock - t.sample
        let d = t.d + t.sign * t.speed * clamp(age, 0, 20)
        if (
          t.mark != null &&
          (t.stop.dwell || (now < t.stop.dep && (t.mark - t.d) * t.sign >= 0 && (d - t.mark) * t.sign >= 0))
        )
          d = t.mark
        const source = t.missing
          ? 'Laatste NS-meting · wachten op nieuwe positie'
          : t.title.startsWith('Geschat')
            ? 'Stationsbord · positie geschat'
            : t.mark != null
              ? 'NS · ' + t.stop.label
              : 'NS · gemelde positie · spoor geschat'
        train(t, d, t.speed, source, t.stop?.dwell || t.speed === 0 || age > 20)
      }
    if (active && !updates) return
    if (!active) simulate ??= simulationRail(state.trainSchedule())
    const { routes, time } = active ? { routes: timed, time: now } : simulate(clock)
    for (const t of routes.values()) {
      if (occupied.has(t.id)) continue
      const position = timedPosition(t.stops, time)
      if (!position) continue
      const fix = active && fixes.get(t.id)
      if (fix && now - fix.time < 90000) {
        const age = (now - fix.time) / 1000
        const stop = t.stops.find((s) => s.d >= fix.d && s.dep > now / 1000)
        const d = Math.min(stop?.d ?? t.path.length, fix.d + clamp(age, 0, 20) * fix.speed)
        train(t, d, fix.speed, 'OVapi · regiotrein · gemelde positie', !fix.speed || age > 20)
      } else
        train(
          t,
          position.d,
          position.speed,
          active ? 'OVapi · positie geschat uit rittijden' : 'Simulatie · dienstregeling',
          position.speed === 0,
          !active,
        )
    }
  }
  // Cut detailed Dutch traffic at the border of the schematic map.
  const cells = new Map()
  function onLand({ x, z }) {
    const col = Math.floor(x / 500),
      row = Math.floor(z / 500),
      key = col * 10000 + row
    if (!cells.has(key))
      cells.set(
        key,
        (landSegments.get(row) || []).reduce((ok, x) => (x > col * 500 + 250 ? !ok : ok), false),
      )
    return cells.get(key)
  }
  return { update, traffic, items, busRoads, onLand, highwayGraph }
}
