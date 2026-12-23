import { futureRoad } from './tijdreis.js'
import { busMotion } from './ovbeweging.js'
import { trafficLights } from './verkeerslichten.js'
import { aboveGround } from './nature.js'
import { position } from './services.js'
import { stopSigns } from './busSigns.js'
import { roadLanes, onRoad, timetable, busQueue } from './busLane.js'
import { OVERVIEW_DISTANCE } from './mapScale.js'
import { highwayBus, motorwayService, heavyCruise } from './highways.js'
import { motorways, observations } from './motorways.js'
import { streetLevel } from './crossings.js'
import { busNetwork, along } from './buses.js'
import { streetLife } from './streetlife.js'
import { Path, clamp, generator } from './geometry.js'

import { vehicles } from './vehicles.js'

export function motion(scene, data, state, cameraState, local, atlas) {
  state.signals = trafficLights()
  const draw = vehicles(scene, cameraState, state)
  const highways = motorways(scene, atlas.items, state, atlas.highwayGraph)

  const centreLanes = roadLanes([...data.roads, ...data.a28.map((p) => [13.8, p])])
  const lookup = (p) => local.lane(p, centreLanes(p))
  const signs = stopSigns(scene, data.sites, lookup)
  const queue = busQueue()
  const lastLane = new Map()
  const followBus = busMotion()
  const busPose = (id, path, d, sign, p) => {
    const view = cameraState()
    if (view.d >= 3800 || Math.hypot(view.x - p.x, view.z - p.z) > 2180) return p
    const axis = along(path, d, 0, 3.8, sign)
    const highway = highwayBus(
      axis,
      id === 'ride' || String(id).startsWith('sim:') ? state.roadAlerts?.sites : undefined,
    )
    if (highway) return highway
    const road = onRoad(path, d, sign, lookup)
    if (!road) {
      const last = lastLane.get(id)
      if (last?.path === path && clock - last.time < 5) {
        const delta = Math.abs(last.d - d)
        const weight = Math.max(0, 1 - delta / 32)
        p = {
          ...p,
          x: p.x + (last.road.x - last.raw.x) * weight,
          z: p.z + (last.road.z - last.raw.z) * weight,
        }
      }
      // GTFS supplies a continuous centreline even where the road archive
      // omits a bus-only connector. Never drop a trip solely for that gap.
      return streetLevel({ ...p, y: 0.18, estimated: true })
    }
    const remember = (road) => {
      if (id != null) lastLane.set(id, { path, d, time: clock, road, raw: p })
      return road
    }
    if (road.express) {
      road.y = 0.29
      return remember(road)
    }
    return remember(streetLevel(road))
  }
  let regionalBuses, regionalLines, planned
  function linesNL() {
    if (!regionalLines) {
      regionalLines = data.loadBuses()
      atlas.busRoads(regionalLines.routes)
    }
    return regionalLines
  }
  // Simulated departures use directional GTFS shapes and their actual sequence of stops.
  function simulation() {
    const routes = []
    const seen = new Set()
    for (const [index, [base, dir, label, to, parts, type]] of linesNL().routes.entries()) {
      if (seen.has(base + ':' + dir) || !parts.length || (type === 3 && !data.calls[index]?.length)) continue
      const points = parts.reduce((a, b) => (a.length > b.length ? a : b))
      if (points.length < 2) continue
      const path = new Path(points)
      if (path.length < 450 || path.length > 100000) continue
      seen.add(base + ':' + dir)
      const mode = type === 0 ? 'tram' : type === 1 ? 'metro' : 'bus'
      const name = mode === 'metro' ? 'Metro' : mode === 'tram' ? 'Tram' : 'Bus'
      const speed = mode === 'metro' ? 14 : mode === 'tram' ? 8 : 7
      const service = timetable(path.length, speed, data.calls[index])
      const n = Math.min(7, Math.ceil(path.length / 4900))
      const middle = path.at(path.length / 2)
      const seed = generator(30271 * routes.length)()
      for (let i = 0; i < n; i++)
        routes.push({
          index,
          id: 'sim:' + base + ':' + dir + ':' + i,
          service,
          mode,
          path,
          label,
          to,
          name,
          middle,
          motorway: mode === 'bus' && motorwayService(path.length, data.calls[index], i),
          offset: service.duration * (seed + i / n),
        })
    }
    return routes
  }
  let lastMeasurements, measuredSpeed
  function simulateArea(dt, selected) {
    if (lastMeasurements !== state.ndw) {
      lastMeasurements = state.ndw
      measuredSpeed = state.ndw ? observations(state.ndw) : null
    }
    const view = cameraState()
    planned ??= simulation()
    const range = Math.max(1300, view.d * 1.65)
    for (const route of planned) {
      const { id, index, mode, path, label, to, name, service, middle } = route
      if (state.period?.year < 1920 && mode === 'bus') continue
      if (Math.hypot(middle.x - view.x, middle.z - view.z) > range + path.length / 2) continue
      const consecutive = dt > 0 && route.pose && Math.abs(clock - route.seen - dt) < 0.001
      let rate = 1
      if (consecutive && route.pose.onMotorway) {
        const reading = measuredSpeed?.(route.pose, route.pose.motorwayNumber)
        rate = Math.min(heavyCruise, reading ? reading.speed / 3.6 : heavyCruise) / 7
        route.offset += dt * (rate - 1)
      }
      let { d, stop, speed } = service.at(route.offset + clock)
      speed *= rate
      if (mode === 'bus' && consecutive) {
        const step = d - route.distance
        if (step > 0 && step < 30) {
          const allowed = Math.min(
            state.signals.limit(route.pose, step, 'bus', route, dt),
            state.roadAlerts?.busLimit(route.pose, step) ?? step,
          )
          if (allowed < step) {
            route.offset -= dt * rate * (1 - allowed / step)
            d = route.distance + allowed
            speed = allowed / dt
          }
        }
      }
      let p = along(path, d, 0)
      if (Math.hypot(p.x - view.x, p.z - view.z) > range || (view.d >= OVERVIEW_DISTANCE && !atlas.onLand(p)))
        continue
      if (
        mode === 'metro' &&
        (!aboveGround(p) ||
          !aboveGround(path.at(Math.max(0, d - 16))) ||
          !aboveGround(path.at(Math.max(0, d - 32))))
      )
        continue
      if (mode === 'bus') {
        p = busPose(id, path, d, 1, p)
        if (!p) continue
        p = followBus(id, p, path, d, 1, clock)
        route.pose = p
        route.distance = d
        route.seen = clock
        if (p.onMotorway && !route.motorway && id !== selected) continue
      }
      if (state.period && futureRoad(state.period, p.x, p.z, p.onMotorway ? 'motorway' : mode)) continue
      if (view.d < OVERVIEW_DISTANCE) {
        if (mode !== 'bus')
          for (let j = 0; j < (mode === 'metro' ? 3 : 2) && d >= j * 16; j++) {
            const car = along(path, d - j * 16)
            car.scale = 0.78
            draw.place((mode === 'metro' ? 'spr' : 'valley') + (j ? '' : 'Front'), car, car.angle)
          }
      }
      targets.set(id, {
        ...p,
        kind: 'bus',
        path,
        d,
        index,
        mode,
        short: name + ' ' + label,
        title: name + ' ' + label + ' · ' + to,
        speed,
        source:
          (state.period ? 'Simulatie · huidige route · ' : 'Simulatie · ') +
          (stop != null ? 'halte ' + data.sites[stop][3] : 'GTFS-lijnroute'),
      })
    }
  }
  let wallTime = Date.now(),
    clock = 0,
    lastOV
  const targets = new Map()
  const city = streetLife(data, state, draw, cameraState, targets, local)
  function buses(dt, selected) {
    if (data.busPending) return
    if (lastOV !== state.ov) {
      lastOV = state.ov
      if (lastOV && !regionalBuses) regionalBuses = busNetwork({ ...data, lines: linesNL() })
      regionalBuses?.update(lastOV || [], clock, state.auto, selected)
    }
    if (state.ov) {
      const visit = (id, p, b) => {
        const mode = b.route?.mode || 'bus'
        const name = mode === 'metro' ? 'Metro' : mode === 'tram' ? 'Tram' : 'Bus'
        if (
          id !== selected &&
          Math.hypot(p.x - cameraState().x, p.z - cameraState().z) > Math.max(1700, cameraState().d * 2.7)
        )
          return
        if (id !== selected && cameraState().d >= OVERVIEW_DISTANCE && !atlas.onLand(p)) return
        if (
          mode === 'metro' &&
          (!aboveGround(p) ||
            !aboveGround(b.path.at(b.draw - 16 * b.sign)) ||
            !aboveGround(b.path.at(b.draw - 32 * b.sign)))
        )
          return
        if (id === selected || cameraState().d < OVERVIEW_DISTANCE) {
          if (mode === 'bus') {
            p = busPose(id, b.path, b.draw, b.sign, p)
            if (!p) return
            p = followBus(id, p, b.path, b.draw, b.sign, clock, id === selected)
          } else
            for (let j = 0; j < (mode === 'metro' ? 3 : 2); j++) {
              const coach = along(b.path, b.draw - j * 16 * b.sign, 0, 3.8, b.sign)
              coach.scale = 0.78
              draw.place((mode === 'metro' ? 'spr' : 'valley') + (j ? '' : 'Front'), coach, coach.angle)
            }
        }
        targets.set(id, {
          ...p,
          kind: 'bus',
          path: b.path,
          d: b.draw,
          sign: b.sign,
          index: b.route?.index,
          speed: b.velocity,
          mode,
          short: name + ' ' + (b.route?.label || ''),
          title: b.route ? name + ' ' + b.route.label + ' · ' + b.route.to : 'Bus · ' + id.split(':')[1],
          source:
            (b.missingSince != null ? 'Laatste positie' : state.auto ? 'OVapi' : 'Momentopname') +
            ' · ' +
            (b.stop != null && Math.abs(b.draw - b.goal) < 2
              ? 'halte ' + data.sites[b.stop][3]
              : b.route
                ? p.estimated
                  ? 'lijnroute benaderd'
                  : 'lijnroute'
                : 'weg benaderd') +
            ' · ' +
            (b.stamp ??= new Date(b.time).toLocaleTimeString('nl-NL')),
        })
      }
      regionalBuses?.step(clock, dt, visit, cameraState(), selected)
    } else {
      simulateArea(dt, selected)
    }
  }
  return {
    targets,
    signs,
    step(dt, selected) {
      clock += dt
      state.roadAlerts?.update(cameraState(), lookup)
      state.signals.begin(cameraState(), state, clock, targets)
      if (dt > 0) wallTime = Date.now()
      for (const [id, last] of lastLane) if (clock - last.time >= 5) lastLane.delete(id)
      targets.clear()
      draw.begin(dt)
      state.activity?.step(dt, draw)
      if (state.ride) {
        const ride = state.ride
        let step = dt
        if (ride.mode === 'bus' && ride.pose && dt > 0) {
          const distance = position(ride, ride.time + dt) - ride.pose.d
          if (distance > 0 && distance < 30)
            step *=
              Math.min(
                state.signals.limit(ride.pose, distance, 'bus', ride, dt),
                state.roadAlerts?.busLimit(ride.pose, distance) ?? distance,
              ) / distance
        }
        ride.time += step
        if (!ride.ferry && ride.time <= ride.calls.at(-1).arrive) {
          const d = position(ride, ride.time)
          const raw = ride.path.at(d)
          const rail = ride.mode === 'metro' || ride.mode === 'tram'
          const bus = rail
            ? raw
            : followBus('ride', busPose('ride', ride.path, d, 1, raw), ride.path, d, 1, clock)
          if (ride.mode === 'bus') ride.pose = { ...(bus || raw), d }
          const hidden =
            ride.mode === 'metro' &&
            [0, 16, 32].some((off) => !aboveGround(ride.path.at(Math.max(0, d - off))))
          if (rail && !hidden) {
            for (let j = 0; j < (ride.mode === 'metro' ? 3 : 2) && d >= 16 * j; j++) {
              const p = along(ride.path, d - 16 * j)
              p.scale = 0.78
              draw.place((ride.mode === 'metro' ? 'spr' : 'valley') + (j ? '' : 'Front'), p, p.angle)
            }
          }
          const next = ride.calls.find((p) => p.arrive > ride.time)
          targets.set('ride', {
            ...(bus || raw),
            mode: ride.mode,
            hidden,
            path: ride.path,
            d,
            kind: 'bus',
            title: ride.title,
            source: 'Rijsimulatie' + (next ? ' · ' + next.name : ''),
          })
        }
      }
      signs(cameraState(), state.bus && !(state.period?.year < 1950))
      if (state.bus) buses(dt, selected)
      if (cameraState().d < OVERVIEW_DISTANCE)
        queue(
          targets,
          selected,
          dt,
          (p) => draw.place('bus', p, p.angle),
          (path, d, sign) => busPose(null, path, d, sign, along(path, d, 0, 3.8, sign)),
        )
      atlas.traffic(draw, cameraState(), clock, targets, selected)
      highways(cameraState(), dt, draw, targets)
      local.traffic(draw, cameraState(), state, clock, targets)
      city(dt, clock, wallTime)
      state.journeys.step(cameraState(), dt)
      draw.end()
    },
  }
}
