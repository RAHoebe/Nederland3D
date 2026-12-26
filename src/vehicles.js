import { futureRoad } from './tijdreis.js'
import { horseCart } from './stoomtijd.js'
import { outfit, periodModel } from './straatjaren.js'
import { bicycleFrame, ridingFace, roll, carAxles, truckAxles, rimGeo, rimPaint } from './wielen.js'
import { fleetPaint } from './afwerking.js'
import { walkCycle, contactPaint } from './pasritme.js'
import { figure } from './mens.js'
import { pedestrianGroup, walkingOrder, darkHours } from './sportkalender.js'
import { frontRoad, rearRoad } from './verlichting.js'
import { precipitation, climateUniforms } from './weer.js'
import { winterAccessory, winterPaint, winterModel } from './winterverkeer.js'
import { belowSurface } from './terrain.js'
import { schipholTunnel, tunnelLevel } from './crossings.js'
import { inStadium } from './objectData.js'
import { transportModels } from './transportModels.js'
import { reservations } from './separation.js'
import { vehicleFit } from './cartoon.js'
import { elevationAt } from './relief.js'
import { belowStation } from './stationspassage.js'
import { bridgeLevel } from './bridges.js'
import { OVERVIEW_DISTANCE } from './mapScale.js'
import * as T from 'three'
import { geometries, painted, dusk } from './geometry.js'

// A moving miniature must never be baked into the much slower scenery shadow map.
// Project its footprint on the same road gradient and update in the same frame.
const mistPaint = new T.MeshBasicMaterial({
  color: 0xf4f8ff,
  transparent: true,
  opacity: 0.23,
  depthWrite: false,
})
const beamPaint = new T.MeshBasicMaterial({
  color: 0xffecb2,
  transparent: true,
  opacity: 0.095,
  depthWrite: false,
  blending: T.AdditiveBlending,
})
const headlight = new T.ConeGeometry(1, 1, 16, 1, true).rotateZ(Math.PI / 2)
const material = new T.ShaderMaterial({
  uniforms: { dusk },
  vertexShader: `
    varying vec2 coord;
    void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}
  `,
  fragmentShader: `
    varying vec2 coord;
    uniform float dusk;
    void main(){
      vec2 edge=abs(coord);
      float opacity=1.-smoothstep(.72,1.,length(max(edge-.32,vec2(0.)))+.32);
      gl_FragColor=vec4(.023,.042,.058,opacity*(.36-.19*dusk));
      #include <colorspace_fragment>
    }
  `,
  transparent: true,
  depthWrite: false,
})
const shadowPlane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
const headPaint = new T.MeshBasicMaterial({ color: 0xfff1b6 })
const tailPaint = new T.MeshBasicMaterial({ color: 0xff3624 })
const limbMaterial = new T.MeshLambertMaterial({ color: 0x273953 })

export function vehicles(scene, cameraState, state = {}) {
  transportModels()
  const silhouette = new T.MeshBasicMaterial({
    color: 0x1e2b38,
    transparent: true,
    opacity: 0.27,
    depthWrite: false,
    side: T.FrontSide,
  })
  const pools = new Map(),
    transform = new T.Matrix4(),
    sizes = new Map()
  const limbGeo = new T.BoxGeometry(1, 1, 1)
  const skinMaterial = new T.MeshLambertMaterial()
  const human = new T.InstancedMesh(geometries.body, skinMaterial, 18000)
  const rgb = new T.Color(),
    body = new T.Matrix4(),
    member = new T.Matrix4()
  human.instanceMatrix.setUsage(T.DynamicDrawUsage)
  human.count = 0
  human.frustumCulled = false
  function humanPart(color, x, y, z, w, h, d, angle = 0) {
    if (!human.parent) scene.add(human)
    if (human.count >= human.instanceMatrix.count) return
    joint
      .makeRotationZ(angle)
      .scale(scale.set(w, h, d))
      .setPosition(x, y, z)
    transform.multiplyMatrices(body, joint)
    human.setMatrixAt(human.count, transform)
    human.setColorAt(human.count++, rgb.setHex(color))
  }
  function walker(id, phase, child, rain, stride, detail) {
    figure(humanPart, id, {
      ...outfit(state.period?.year, id),
      phase,
      stride,
      detail,
      pack: !(state.period?.year < 1960) && !rain && !child && id % 29 === 7,
      sleeves: state.period?.year < 1958 || rain || state.season === 'winter',
    })
    if (state.period?.year < 1958 && !child) {
      const h = 1.77 - 0.048 * stride * Math.abs(Math.sin(phase))
      humanPart(0x342e2a, 0, h, 0, 0.49, 0.055, 0.46)
      humanPart(0x433936, -0.015, h + 0.086, 0, 0.34, 0.15, 0.37)
      if (id % 3 === 0) humanPart(0x443b3c, 0, 0.72, 0, 0.43, 0.58, 0.51)
    }
  }
  const strides = new WeakMap()
  let view, interval
  // Reserve the last frame too. A vehicle cannot drive into another's
  // waiting spot just because it happened to be drawn first this frame.
  let traffic = reservations(),
    previous = reservations()
  function instance(name, geometry, mat, capacity = 1024, tint) {
    if (!pools.has(name)) {
      const mesh = new T.InstancedMesh(geometry, mat, capacity)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.frustumCulled = false
      mesh.receiveShadow = mat !== material
      mesh.count = 0
      pools.set(name, mesh)
      scene.add(mesh)
    }
    const mesh = pools.get(name)
    if (mesh.geometry !== geometry) mesh.geometry = geometry
    if (mesh.count >= mesh.instanceMatrix.count) return
    if (tint != null) mesh.setColorAt(mesh.count, rgb.setHex(tint))
    mesh.setMatrixAt(mesh.count++, transform)
  }
  function dimensions(name) {
    if (!sizes.has(name)) {
      const geo = geometries[name]
      geo.computeBoundingBox()
      sizes.set(name, geo.boundingBox.getSize(new T.Vector3()))
    }
    return sizes.get(name)
  }
  const scale = new T.Vector3(),
    pose = new T.Matrix4(),
    joint = new T.Matrix4()
  const wheelStates = new WeakMap()
  const fittings = new T.MeshLambertMaterial()
  function bicyclePart(col, x, y, z, w, h, d, r = 0) {
    joint
      .makeRotationZ(r)
      .scale(scale.set(w, h, d))
      .setPosition(x, y, z)
    transform.multiplyMatrices(pose, joint)
    instance('bicycleParts', limbGeo, fittings, 4096, col)
  }
  function wheels(name, bike, owner, p, phase, detail) {
    const sx = Math.hypot(pose.elements[0], pose.elements[1], pose.elements[2])
    let row = owner && wheelStates.get(owner)
    if (!row) {
      row = { x: p.x, z: p.z, distance: owner ? 0 : phase * 0.59, step: 0 }
      if (owner) wheelStates.set(owner, row)
    }
    roll(row, p.x, p.z, sx, interval)
    if (bike) {
      const mtb = name === 'fietsMTB',
        rot = -row.distance / (mtb ? 0.395 : 0.364)
      const crank = row.distance * (mtb ? 2.36 : 1.55)
      for (const sign of [-1, 1]) {
        const u = sign * (mtb ? 0.63 : 0.647),
          height = mtb ? 0.395 : 0.357
        for (let i = 0; i < 7; i++)
          bicyclePart(0xbac7cd, u, height, 0, 0.63, 0.009, 0.011, rot + (Math.PI * i) / 7)
        bicyclePart(
          0xffa41b,
          u + 0.24 * Math.cos(rot),
          height + 0.24 * Math.sin(rot),
          0,
          0.06,
          0.085,
          0.029,
          rot,
        )
        const a = -crank + (sign < 0 ? Math.PI : 0)
        bicyclePart(
          0x33404a,
          -0.13 + 0.09 * Math.cos(a),
          0.334 + 0.09 * Math.sin(a),
          sign * 0.129,
          0.19,
          0.035,
          0.038,
          a,
        )
        bicyclePart(
          0xc9d2d7,
          -0.13 + 0.179 * Math.cos(a),
          0.259 + 0.179 * Math.sin(a),
          sign * 0.175,
          0.224,
          0.031,
          0.13,
        )
      }
      if (!mtb && state.period?.year <= 1996) {
        bicyclePart(0x313336, -0.664, 0.784, 0, 0.59, 0.035, 0.27)
        for (const s of [-1, 1]) bicyclePart(0x694331, -0.71, 0.59, s * 0.148, 0.37, 0.33, 0.113)
        bicyclePart(0x313336, -0.4, 0.34, 0, 0.74, 0.174, 0.085)
      }
      body.copy(pose)
      ridingFace(humanPart, name, (owner?.seed ?? owner?.id ?? 0) >>> 0, crank, detail)
      transform.copy(pose)
      return crank
    }
    const truck = name === 'car8',
      radius = truck ? 0.56 : 0.394,
      diameter = truck ? 0.682 : 0.482
    const turn = -row.distance / radius
    for (const x of truck ? truckAxles : carAxles)
      for (const side of [-1, 1]) {
        joint
          .makeRotationZ(turn)
          .scale(scale.set(diameter, diameter, row.step / radius + 0.001))
          .setPosition(x, radius, side * (truck ? 1.537 : 1.153))
        transform.multiplyMatrices(pose, joint)
        instance('rims', rimGeo, rimPaint, 2048)
      }
    transform.copy(pose)
    return phase
  }
  function legs(bike, phase, pedals = false) {
    for (const sign of [-1, 1]) {
      const f = (bike ? -phase : phase) + (sign < 0 ? Math.PI : 0)
      const x = bike ? -0.13 + 0.179 * Math.cos(f) : 0.255 * Math.sin(f)
      const y = bike ? 0.334 + 0.179 * Math.sin(f) : 0.078 + Math.max(0, 0.134 * Math.cos(f))
      const hipX = bike ? -0.19 : 0,
        hipY = bike ? 0.954 : 0.865
      const length = Math.hypot(x - hipX, y - hipY)
      const bend = Math.sqrt(Math.max(0, 0.435 ** 2 - (length / 2) ** 2))
      const kneeX = (x + hipX) / 2 + ((hipY - y) * bend) / length
      const kneeY = (y + hipY) / 2 + ((x - hipX) * bend) / length
      function segment(x0, y0, x1, y1, w) {
        joint.makeRotationZ(Math.atan2(y1 - y0, x1 - x0))
        joint.scale(scale.set(Math.hypot(x1 - x0, y1 - y0) + 0.034, w, w))
        joint.setPosition((x0 + x1) / 2, (y0 + y1) / 2, sign * (bike ? 0.177 : 0.119))
        transform.multiplyMatrices(pose, joint)
        instance('legs', limbGeo, limbMaterial, 16384)
      }
      if (pedals) {
        const off = sign * 0.173
        bicyclePart(
          0x273953,
          (hipX + kneeX) / 2,
          (hipY + kneeY) / 2,
          off,
          Math.hypot(kneeY - hipY, kneeX - hipX) + 0.064,
          0.156,
          0.14,
          Math.atan2(kneeY - hipY, kneeX - hipX),
        )
        bicyclePart(
          0x687987,
          (x + kneeX) / 2,
          (y + kneeY) / 2,
          off,
          Math.hypot(kneeY - y, kneeX - x) + 0.03,
          0.114,
          0.117,
          Math.atan2(y - kneeY, x - kneeX),
        )
        bicyclePart(0x263344, x + 0.04, y - 0.004, off, 0.263, 0.114, 0.142, -0.08 + 0.16 * Math.cos(f))
        continue
      }
      segment(hipX, hipY, kneeX, kneeY, 0.156)
      segment(kneeX, kneeY, x, y, 0.129)
      segment(x - 0.071, y, x + 0.156, y, 0.123)
    }
  }
  return {
    begin(dt = 1 / 60) {
      interval = dt
      const spare = previous
      previous = traffic
      traffic = spare
      traffic.clear()
      view = cameraState()
      human.count = 0
      for (const mesh of pools.values()) mesh.count = 0
    },
    busLimit: (owner, step, car) => previous.busLimit(owner, step, car),
    passing: (owner, step) => previous.passing(owner, step),
    place(name, p, angle, phase = 0, owner) {
      if (view.d >= OVERVIEW_DISTANCE) return
      const person = name.startsWith('wandelaar'),
        bike = name.startsWith('fiets')
      const modernPassages = !(state.period?.year < 1982)
      if (modernPassages && (person || bike) && belowStation(p.x, p.z, angle)) return true
      // A hidden vehicle still progresses along its route, including in queues.
      if (
        modernPassages &&
        (person || bike || name.startsWith('car') || name.startsWith('motor') || name === 'bus')
      ) {
        const tunnel = Math.abs(p.x) < 2600 && Math.abs(p.z) < 3600 ? tunnelLevel({ ...p, angle }) : null
        if (tunnel) p = tunnel
        else if (schipholTunnel(p.x, p.z, angle) || belowSurface(p.x, p.z, angle)) return true
      }
      const air = /^(vliegtuig|balloon|sportplane|rotor|glider|fighter|armyRotor|trainer)$/.test(name)
      if (
        state.period?.year < 1958 &&
        (air ||
          name === 'car8' ||
          name === 'fietsMTB' ||
          (bike && state.period.year < 1885) ||
          (state.period.year < 1920 && name.startsWith('motor')))
      )
        return true
      if ((view.d >= 2800 && name === 'schip') || (view.d >= 6100 && name.startsWith('sloep'))) return
      const range = air
        ? 23000
        : person || bike
          ? Math.min(1350, 180 + view.d * 0.94)
          : Math.max(850, view.d * 2.2)
      if (Math.hypot(view.x - p.x, view.z - p.z) > range || ((person || bike) && view.d > 2200)) return
      if (
        state.period &&
        !owner?.onMap &&
        (person || bike || /^(car|motor|bus)/.test(name)) &&
        futureRoad(state.period, p.x, p.z, person || bike ? 'path' : p.onMotorway ? 'motorway' : 'road')
      )
        return true
      // Reject a move into a cordon instead of advancing an invisible car.
      // Live buses must stay on the positions supplied by the operator.
      if (
        state.roadAlerts &&
        (name.startsWith('car') || name.startsWith('motor') || (name === 'bus' && !state.ov)) &&
        state.roadAlerts.blocked(p)
      )
        return false
      if ((name.startsWith('car') || name.startsWith('motor') || name === 'bus') && inStadium(p.x, p.z))
        return false
      const deck =
        air || p.onMotorway || p.shipLength || name === 'schip' || name.startsWith('sloep')
          ? null
          : bridgeLevel(p.x, p.z, angle, /^(ic|spr|valley)/.test(name) && p.scale !== 0.78)
      transform.makeRotationY(-angle)
      if (deck || p.pitch) transform.multiply(joint.makeRotationZ(deck?.pitch ?? p.pitch))
      if (p.roll) transform.multiply(joint.makeRotationX(p.roll))
      if (p.shipLength) {
        const size = dimensions(name)
        transform.scale(
          scale.set(
            p.shipLength / size.x,
            Math.min(3, Math.max(0.7, p.shipBeam / size.z)),
            p.shipBeam / size.z,
          ),
        )
      } else if (p.coachLength) transform.scale(scale.set((p.coachLength - 0.25) / dimensions(name).x, 1, 1))
      else if (p.scale) transform.scale(scale.setScalar(p.scale))
      transform.scale(scale.set(...(air && p.surface ? [1, 1, 1] : vehicleFit(name))))
      const id = (owner?.seed ?? owner?.id ?? 0) >>> 0
      const car = /^car[0-7]$/.test(name)
      const rain = precipitation(state.climate?.type)
      const accessory =
        person && rain
          ? 'rain' + (id % 4)
          : state.season === 'winter'
            ? winterAccessory(name, owner, p.scale ?? 1)
            : state.season === 'autumn' && car && id % 42 === 9
              ? 'sweeper'
              : null
      const hill = air ? 0 : (deck?.height ?? elevationAt(p.x, p.z))
      if (
        modernPassages &&
        (person || bike || name.startsWith('car') || name.startsWith('motor') || name === 'bus')
      ) {
        const size = dimensions(name)
        const extra = accessory === 'sled' ? 2 * scale.x : 0
        const length = size.x * scale.x * (p.scale || 1) + extra
        const width = Math.max(accessory === 'plough' ? 2.54 : 0, size.z * scale.z * (p.scale || 1))
        const x = p.x - (Math.cos(angle) * extra) / 2,
          z = p.z - (Math.sin(angle) * extra) / 2
        if (owner && !previous.take(x, z, p.y + hill, angle, length, width, owner, true)) return false
        if (
          !traffic.take(
            x,
            z,
            p.y + hill,
            angle,
            length,
            width,
            owner,
            false,
            p.passLine,
            name === 'bus' ? { id: p.busId, speed: p.speed ?? 0 } : null,
          )
        )
          return false
      }
      const gear = name === 'vliegtuig' && p.surface ? 3.5 * (p.scale || 1) : 0
      transform.setPosition(p.x, p.y + hill + gear, p.z)
      pose.copy(transform)
      // Only after tunnel, year, distance and collision checks have accepted this instance.
      if (state.listen && !(p.speed === 0 && /^(ic|spr|valley)/.test(name)))
        state.listen(
          p.runner ? 'atletiek' : p.racing ? 'racecar' : owner?.cart ? 'paard' : name,
          p.x,
          p.y + hill + gear,
          p.z,
        )
      if (owner?.cart) {
        const row = wheelStates.get(owner) ?? { x: p.x, z: p.z, distance: 0, step: 0 }
        wheelStates.set(owner, row)
        roll(row, p.x, p.z, Math.hypot(pose.elements[0], pose.elements[1], pose.elements[2]), interval)
        body.copy(pose)
        horseCart(humanPart, row.distance / 0.46)
        return true
      }
      if (accessory) instance(accessory, winterModel(accessory), winterPaint, 256)
      const detailed =
        person &&
        view.d < 365 &&
        Math.hypot(view.x - p.x, view.z - p.z) < Math.min(390, view.d * 1.41 + 42) &&
        human.count < 17800
      const nearWalk = detailed && view.d < 110
      const close = view.d < 95 && Math.hypot(view.x - p.x, view.z - p.z) < 140
      const portrait = view.d < 50 && Math.hypot(view.x - p.x, view.z - p.z) < 79
      const pedals = bike && close && human.count < 17950
      if (detailed) {
        let gait
        if (nearWalk && owner) {
          gait = strides.get(owner)
          if (!gait) strides.set(owner, (gait = []))
        }
        const initial = id || ((Number(name.at(-1)) || 0) + 1) * 121
        const seed = owner ? (owner.walkSeed ??= initial) : initial
        const family =
          owner && owner.speed > 0 && accessory !== 'sled' && !darkHours(state) ? pedestrianGroup(seed) : 1
        const wide = owner?.type === 'winkel' || owner?.road?.kind === 33
        const pace = owner?.speed === 0 || phase === 0 ? 0 : p.runner ? 1.27 : 1
        // Fall into single file when passing, including children and partners.
        const tuck = Math.min(1, Math.abs(p.passLine?.shift || 0) / 0.32)
        const style = seed % 431
        for (let i = 0; i < family; i++) {
          const child = i === 2,
            offset = child ? -0.78 : 0.78
          const along = !i ? 0 : wide ? (child ? -0.22 : -0.017) : i === 1 ? -0.61 : -1.42
          const u = along * (1 - tuck) - i * 0.87 * tuck
          const v = (!i ? 0 : wide ? offset : child ? -0.09 : -0.54) * (1 - tuck)
          const slot = walkingOrder(seed, i, family)
          const scaleFactor = family > 1 ? (child ? 0.655 : slot === 1 ? 1.01 : 1) / (p.scale || 1) : 1
          member.makeScale(scaleFactor, scaleFactor, scaleFactor).setPosition(u, 0, v)
          body.multiplyMatrices(pose, member)
          if (i && !traffic.take(body.elements[12], body.elements[14], p.y + hill, angle, 0.51, 0.56, owner))
            continue
          if (child) state.listen?.('kind', body.elements[12], body.elements[13], body.elements[14])
          const idx = style + slot * 37
          let swing = phase + i * 1.34,
            motion = pace
          if (gait) {
            const g = (gait[i] = walkCycle(
              gait[i],
              body.elements[12],
              body.elements[14],
              interval,
              Math.hypot(body.elements[0], body.elements[1], body.elements[2]),
              swing,
              pace,
            ))
            swing = g.phase
            motion = g.motion
          }
          walker(idx, swing, child, rain, motion, portrait ? 2 : nearWalk)
          if (nearWalk) {
            joint.makeScale(1.02, 1, 0.71).setPosition(0.033, 0.023, -0.026)
            transform.multiplyMatrices(body, joint)
            instance('contact', geometries.disc, contactPaint, 1024)
          }
          if (i && rain) {
            transform.copy(body)
            const gear = 'rain' + (idx % 4)
            instance(gear, winterModel(gear), winterPaint, 256)
          }
        }
        transform.copy(pose)
      } else if (accessory !== 'plough' && accessory !== 'sweeper') {
        const geo = periodModel(geometries[name], name, state.period?.year)
        if (pedals) instance(name + '-near', bicycleFrame(geo, name === 'fietsMTB'), painted)
        else instance(name, geo, /^(car|ic|valley|spr|bus|motor)/.test(name) ? fleetPaint : painted)
      }
      if (view.d < 620) {
        const time = climateUniforms.clockSky.value
        if (person && state.season === 'winter') {
          const q = (time * 0.51 + id / 71) % 1
          joint
            .makeScale(0.41 * q + 0.08, 0.25 * q + 0.04, 0.29 * q + 0.04)
            .setPosition(0.28 + q * 0.5, 1.54 + 0.18 * q, 0)
          transform.multiplyMatrices(pose, joint)
          if (q < 0.76) instance('breath', geometries.ball, mistPaint, 480)
        }
        if (person && rain) {
          for (const s of [-1, 1]) {
            joint
              .makeScale(0.28, 0.29, 0.197)
              .setPosition(
                0.038 + s * 0.255 * Math.sin(phase),
                0.14 + Math.max(0, 0.134 * s * Math.cos(phase)),
                s * 0.117,
              )
            transform.multiplyMatrices(pose, joint)
            instance('boots', limbGeo, limbMaterial, 1024)
          }
        }
        if (car && (rain || state.climate?.type === 'fog')) {
          for (const s of [-1, 1]) {
            if (state.climate.type === 'fog') {
              joint.makeScale(8, 0.63, 1.21).setPosition(6, 0.57, s * 0.58)
              transform.multiplyMatrices(pose, joint)
              instance('fogbeam', headlight, beamPaint, 520)
            } else if (owner?.speed > 1) {
              joint
                .makeScale(0.88, 0.16 + 0.15 * Math.sin(id + time * 11), 0.33)
                .setPosition(-2.01, 0.18, s * 0.85)
              transform.multiplyMatrices(pose, joint)
              instance('spray', geometries.ball, mistPaint, 500)
            }
          }
        }
        transform.copy(pose)
      }
      if (gear && p.y - elevationAt(p.x, p.z) < 55) {
        for (const [x, z] of [
          [10, 0],
          [-3, 3],
          [-3, -3],
        ]) {
          joint.makeScale(0.29, 2.52, 0.25).setPosition(x, -2.16, z)
          transform.multiplyMatrices(pose, joint)
          instance('gear', limbGeo, limbMaterial, 1024)
          joint.makeScale(0.94, 0.94, 0.69).setPosition(x, -3.04, z)
          transform.multiplyMatrices(pose, joint)
          instance('wheels', geometries.axle, limbMaterial, 1024)
        }
      }
      if (pedals || (close && !(state.period?.year < 1958) && (car || name === 'car8') && owner))
        phase = wheels(name, bike, owner, p, phase, portrait ? 2 : true)
      if ((person && !detailed) || bike) legs(bike, phase, pedals)
      const { x: l, y: h, z: w } = dimensions(name)
      const train = /^(ic|spr|valley)/.test(name)
      if (dusk.value > 0.04 && view.d < 1550 && (bike || car || name === 'bus' || name.startsWith('motor'))) {
        const single = bike || name.startsWith('motor'),
          builtIn = name === 'fiets0' || name === 'fiets1',
          front = builtIn ? 0.56 : bike ? 0.49 : l * 0.5,
          rear = builtIn ? -0.932 : bike ? -0.98 : -l * 0.5
        for (const s of single ? [0] : [-1, 1]) {
          for (const tail of [false, true]) {
            // The city bike already has a luminous lens in the Blender mesh.
            if (builtIn && !tail) continue
            const size = bike ? 0.13 : 0.206
            joint
              .makeScale(size, size, size * (single ? 1 : 1.75))
              .setPosition(tail ? rear : front, bike ? (tail ? 0.72 : 1.04) : 0.74, s * w * 0.31)
            transform.multiplyMatrices(pose, joint)
            instance(tail ? 'redTail' : 'beamFront', geometries.ball, tail ? tailPaint : headPaint, 2048)
          }
        }
        for (const tail of [false, true]) {
          const len = tail ? (bike ? 1.25 : 3.3) : bike ? 5 : 12
          joint
            .makeScale(len, 1, tail ? (bike ? 0.72 : 2.9) : bike ? 1.67 : 4.29)
            .setPosition(tail ? rear - len * 0.28 : front + len * 0.41, 0.038, 0)
          transform.multiplyMatrices(pose, joint)
          instance(tail ? 'tailPool' : 'frontPool', geometries.disc, tail ? rearRoad : frontRoad, 1024)
        }
        transform.copy(pose)
      }
      if (air) {
        const dx = Math.min(32, Math.max(0, p.y * 0.19)),
          x = p.x + dx,
          z = p.z - 0.68 * dx
        transform.copy(pose)
        const m = transform.elements
        m[1] = 0
        m[5] = 0.0001
        m[9] = 0
        transform.setPosition(
          x,
          p.surface && p.y - elevationAt(x, z) < 5 ? p.y + 0.03 : elevationAt(x, z) + 0.54,
          z,
        )
        instance('shade-' + name, geometries[name], silhouette, 192)
        return
      }
      if (nearWalk) return
      const shadowHeight = train ? 0.38 : p.y + 0.012
      const dx = Math.min(1.3, h * 0.37)
      transform.copy(pose)
      transform.scale(scale.set(l * 1.14 + 0.27, 1, w * 1.31 + 0.3))
      transform.setPosition(
        p.x + dx,
        shadowHeight +
          hill +
          Math.tan(deck?.pitch ?? p.pitch ?? 0) * dx * (Math.cos(angle) - 0.68 * Math.sin(angle)),
        p.z - dx * 0.68,
      )
      instance('shadow', shadowPlane, material, 4096)
    },
    end() {
      if (human.count)
        for (const attr of [human.instanceMatrix, human.instanceColor]) {
          attr.clearUpdateRanges()
          attr.addUpdateRange(0, human.count * attr.itemSize)
          attr.needsUpdate = true
        }
      for (const mesh of pools.values()) {
        if (!mesh.count) continue
        if (mesh.instanceColor) {
          mesh.instanceColor.clearUpdateRanges()
          mesh.instanceColor.addUpdateRange(0, mesh.count * 3)
          mesh.instanceColor.needsUpdate = true
        }
        const buffer = mesh.instanceMatrix
        buffer.clearUpdateRanges()
        buffer.addUpdateRange(0, mesh.count * 16)
        buffer.needsUpdate = true
      }
    },
  }
}
