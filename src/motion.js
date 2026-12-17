import { symbols } from './symbols.js'
import { motorways } from './motorways.js'
import { streetLevel } from './crossings.js'
import { trainPositions, advanceTrain, stationDistance, valleyRoute, lineFor } from './rail.js'
import { busNetwork, along } from './buses.js'
import { streetLife } from './streetlife.js'
import { Path, clamp, generator } from './geometry.js'
import { elevation } from './world.js'
import { vehicles } from './vehicles.js'

const wrap = (d, length) => ((d % length) + length) % length
const names = { ic: 'Intercity', spr: 'Sprinter', valley: 'RS34 · Valleilijn' }
export function motion(scene, data, state, cameraState, local, atlas) {
  const draw = vehicles(scene, cameraState)
  const icons = symbols(scene, state)
  const highways = motorways(scene, atlas.items, state)

  const stations = ['4b', '2', '5a', '7', '1', '6', '4a']
  const tracks = [
    lineFor('4', 13682),
    lineFor('2', 3297),
    lineFor('5', 13741, -2640),
    lineFor('7', 3287, -2649),
    lineFor('1', 3297, -2645),
    lineFor('6', 13741, -2640),
    lineFor('4', 3287),
  ]
  const lines = data.bus.map((p) => new Path(p))
  const busesLive = busNetwork(data)
  let regionalBuses
  const coreBus = (p) => p.x > -2180 && p.x < 5320 && p.z > -3840 && p.z < 1670
  const central = tracks.map((t, i) => stationDistance(t, stations[i]))
  const hoevelaken = tracks.map((t) => t.project(4786, -1392).distance)
  const demo = [
    ['ic', 2, -1, 0],
    ['spr', 3, -1, 96],
    ['ic', 1, 1, -431],
    ['valley', 0, 1, 4],
    ['spr', 4, 1, 1120],
    ['ic', 3, -1, 2120],
    ['ic', 5, -1, 4520],
    ['spr', 1, 1, 3560],
    ['valley', 0, -1, 3300],
  ]
  const coaches = lines.flatMap((line, i) =>
    Array.from({ length: Math.ceil(line.length / 166) }, (_, j) => ({
      line,
      offset: line.project(-934, 115).distance + j * 166 - i * 41,
      speed: 5.7 + i,
    })),
  )
  let wallTime = Date.now()
  let clock = 0,
    liveTrains = new Map(),
    lastNS,
    lastBoard,
    lastOV
  const targets = new Map()
  const city = streetLife(data, state, draw, cameraState, targets)
  const valleyProgress = new Map()
  function train(id, type, route, d, sign, source) {
    const count = type === 'ic' ? 6 : type === 'spr' ? 4 : 3
    const facing = sign < 0 ? Math.PI : 0
    const p = route.at(d)
    if (d < 0 || d > route.length) return
    targets.set(id, {
      ...p,
      kind: 'train',
      valley: type === 'valley',
      title: names[type],
      short:
        type === 'valley'
          ? 'RS34'
          : (type === 'ic' ? 'IC' : 'SPR') + (id.startsWith('ns') ? ' ' + id.slice(2) : ''),
      source,
      coaches: [],
    })
    if (cameraState().d > 6100) return
    for (let i = 0; i < count; i++) {
      const s = d + ((count - 1) / 2 - i) * 20.25 * sign
      if (s < 0 || s > route.length) continue
      const car = route.at(s)
      targets.get(id).coaches.push(car)
      const end = i === count - 1
      draw.place(type + (!i || end ? 'Front' : ''), car, car.angle + facing + (end ? Math.PI : 0))
    }
  }
  function trains(dt) {
    if (lastNS !== state.trains || lastBoard !== state.platforms) {
      lastBoard = state.platforms
      lastNS = state.trains
      liveTrains = trainPositions(lastNS || [], liveTrains, clock, lastBoard, wallTime)
    }
    if (!state.trains) {
      demo.forEach(([type, i, sign, offset], index) => {
        const route = type === 'valley' && sign < 0 ? lineFor('4', 13741) : tracks[i]
        let d
        if (type === 'valley') {
          const length = hoevelaken[i] - central[i]
          const seconds = length / 18
          const phase = wrap(clock + (sign > 0 ? offset : length - offset) / 18, seconds + 18)
          const progress = Math.max(0, phase - 9) * 18
          d = sign > 0 ? central[i] + progress : hoevelaken[i] - progress
        } else {
          const v = type === 'ic' ? 19 : 14
          const duration = route.length / v + 16
          const t = wrap(clock + (central[i] + sign * offset) / v, duration)
          const stop = central[i] / v
          const delta = t - stop
          const distance = delta < 0 ? delta : Math.max(0, delta - 16)
          d = wrap(central[i] + sign * distance * v, route.length)
        }
        train(
          'demo' + index,
          type,
          route,
          d,
          sign,
          type === 'valley'
            ? sign > 0
              ? 'Simulatie · via Barneveld naar Ede-Wageningen'
              : 'Simulatie · naar Amersfoort Centraal'
            : 'Simulatie · Amersfoort Centraal · spoor ' + stations[i],
        )
      })
      return
    }
    for (const [id, t] of liveTrains) {
      if (targets.has('ns' + id)) continue
      advanceTrain(t, dt, clock, wallTime)
      train(
        'ns' + id,
        state.valley?.some((trip) => String(trip.id) === id) ? 'valley' : t.type,
        t.track,
        t.draw,
        t.sign,
        'NS · trein ' + id + (t.stop ? ' · Amersfoort spoor ' + t.stop.ref : ' · spoor geschat'),
      )
    }
    const now = wallTime
    const active = new Set()
    for (const trip of state.valley || []) {
      if (liveTrains.has(String(trip.id)) || now < trip.start - 55000 || now > trip.end + 35000) continue
      const fraction = clamp((now - trip.start) / (trip.end - trip.start), 0, 1)
      const { path, from, to, ref } = valleyRoute(trip)
      const length = to - from
      const progress = length * (fraction - (Math.sin(fraction * Math.PI * 2) * 0.38) / (Math.PI * 2))
      const previous = valleyProgress.get(trip.id) ?? progress
      const current = clamp(progress, previous, previous + dt * 39)
      active.add(trip.id)
      valleyProgress.set(trip.id, current)
      const distance = trip.forward ? from + current : to - current
      train(
        'rs' + trip.id,
        'valley',
        path,
        distance,
        trip.forward ? 1 : -1,
        'Geschat · ' +
          trip.id +
          (/^Ede/.test(trip.route) ? ' via Barneveld' : '') +
          ' naar ' +
          trip.route +
          ' · Amersfoort ' +
          ref,
      )
    }
    for (const id of valleyProgress.keys()) if (!active.has(id)) valleyProgress.delete(id)
  }
  function buses(dt) {
    if (lastOV !== state.ov) {
      lastOV = state.ov
      busesLive.update((lastOV || []).filter(coreBus), clock, state.auto)
      if (lastOV && !regionalBuses)
        regionalBuses = busNetwork({ ...data, roads: [], lines: data.loadBuses() })
      regionalBuses?.update(
        (lastOV || []).filter((p) => !coreBus(p)),
        clock,
        state.auto,
      )
    }
    if (state.ov) {
      const visit = (id, p, b) => {
        const mode = b.route?.mode || 'bus'
        const name = mode === 'metro' ? 'Metro' : mode === 'tram' ? 'Tram' : 'Bus'
        if (Math.hypot(p.x - cameraState().x, p.z - cameraState().z) > Math.max(1700, cameraState().d * 2.7))
          return
        if (cameraState().d < 6100) {
          if (mode === 'bus') draw.place('bus', streetLevel(p), p.angle)
          else
            for (let j = 0; j < (mode === 'metro' ? 3 : 2); j++) {
              const coach = along(b.path, b.draw - j * 16 * b.sign, 0, 3.8, b.sign)
              coach.scale = 0.78
              draw.place((mode === 'metro' ? 'spr' : 'valley') + (j ? '' : 'Front'), coach, coach.angle)
            }
        }
        targets.set(id, {
          ...p,
          kind: 'bus',
          speed: b.velocity,
          mode,
          short: name + ' ' + (b.route?.label || ''),
          title: b.route ? name + ' ' + b.route.label + ' · ' + b.route.to : 'Bus · ' + id.split(':')[1],
          source:
            (state.auto ? 'OVapi' : 'Momentopname') +
            ' · ' +
            (b.route ? 'lijnroute' : 'weg benaderd') +
            ' · ' +
            (b.stamp ??= new Date(b.time).toLocaleTimeString('nl-NL')),
        })
      }
      busesLive.step(clock, dt, visit)
      regionalBuses?.step(clock, dt, visit, cameraState())
    } else {
      for (let i = 0; i < 5; i++) {
        const x = -100 + i * 9
        const p = {
          x: -995 + x * Math.cos(0.058) + 97 * Math.sin(0.058),
          y: 0.2,
          z: 97 * Math.cos(0.058) - x * Math.sin(0.058),
        }
        draw.place('bus', p, -1.178)
        targets.set('stand' + i, { ...p, kind: 'bus', title: 'Bus', source: 'Simulatie · standplaats' })
      }
      coaches.forEach(({ line, offset, speed }, i) => {
        const p = along(line, wrap(offset + clock * speed, line.length), 1.1, 3.8)
        streetLevel(p)
        draw.place('bus', p, p.angle)
        targets.set('bus' + i, { ...p, kind: 'bus', title: 'Bus', speed, source: 'Simulatie · Amersfoort' })
      })
    }
  }
  return {
    targets,
    step(dt) {
      clock += dt
      if (dt > 0) wallTime = Date.now()
      targets.clear()
      draw.begin()
      atlas.traffic(draw, cameraState(), clock, targets)
      if (state.train) trains(dt)
      if (state.bus) buses(dt)
      highways(cameraState(), dt, draw, targets)
      local.traffic(draw, cameraState(), state, clock, targets)
      city(dt, clock, wallTime)
      icons(cameraState(), targets)
      draw.end()
    },
  }
}
