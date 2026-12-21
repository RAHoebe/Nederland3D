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
  const skinMaterial = new T.MeshLambertMaterial({ flatShading: true })
  const human = new T.InstancedMesh(geometries.body, skinMaterial, 18000)
  const rgb = new T.Color(),
    body = new T.Matrix4(),
    member = new T.Matrix4()
  human.instanceMatrix.setUsage(T.DynamicDrawUsage)
  human.count = 0
  human.frustumCulled = false
  function walker(id, phase, child, rain, stride, detail) {
    if (!human.parent) scene.add(human)
    function emit(color, x, y, z, w, h, d, angle = 0) {
      if (human.count >= human.instanceMatrix.count) return
      joint
        .makeRotationZ(angle)
        .scale(scale.set(w, h, d))
        .setPosition(x, y, z)
      transform.multiplyMatrices(body, joint)
      human.setMatrixAt(human.count, transform)
      human.setColorAt(human.count++, rgb.setHex(color))
    }
    figure(emit, id, {
      phase,
      stride,
      detail,
      pack: !rain && !child && id % 29 === 7,
      sleeves: rain || state.season === 'winter',
    })
  }
  let view
  // Reserve the last frame too. A vehicle cannot drive into another's
  // waiting spot just because it happened to be drawn first this frame.
  let traffic = reservations(),
    previous = reservations()
  function instance(name, geometry, mat, capacity = 1024) {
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
    if (mesh.count < mesh.instanceMatrix.count) mesh.setMatrixAt(mesh.count++, transform)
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
  function legs(bike, phase) {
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
      segment(hipX, hipY, kneeX, kneeY, 0.156)
      segment(kneeX, kneeY, x, y, 0.129)
      segment(x - 0.071, y, x + 0.156, y, 0.123)
    }
  }
  return {
    begin() {
      const spare = previous
      previous = traffic
      traffic = spare
      traffic.clear()
      view = cameraState()
      human.count = 0
      for (const mesh of pools.values()) mesh.count = 0
    },
    place(name, p, angle, phase = 0, owner) {
      if (view.d >= OVERVIEW_DISTANCE) return
      const person = name.startsWith('wandelaar'),
        bike = name.startsWith('fiets')
      if ((person || bike) && belowStation(p.x, p.z, angle)) return true
      // A hidden vehicle still progresses along its route, including in queues.
      if (person || bike || name.startsWith('car') || name.startsWith('motor') || name === 'bus') {
        const tunnel = Math.abs(p.x) < 2600 && Math.abs(p.z) < 3600 ? tunnelLevel({ ...p, angle }) : null
        if (tunnel) p = tunnel
        else if (schipholTunnel(p.x, p.z, angle) || belowSurface(p.x, p.z, angle)) return true
      }
      const air = /^(vliegtuig|balloon|sportplane|rotor|glider|fighter|armyRotor|trainer)$/.test(name)
      if ((view.d >= 2800 && name === 'schip') || (view.d >= 6100 && name.startsWith('sloep'))) return
      const range = air
        ? 23000
        : person || bike
          ? Math.min(1350, 180 + view.d * 0.94)
          : Math.max(850, view.d * 2.2)
      if (Math.hypot(view.x - p.x, view.z - p.z) > range || ((person || bike) && view.d > 2200)) return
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
      } else if (p.scale) transform.scale(scale.setScalar(p.scale))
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
      if (person || bike || name.startsWith('car') || name.startsWith('motor') || name === 'bus') {
        const size = dimensions(name)
        const extra = accessory === 'sled' ? 2 * scale.x : 0
        const length = size.x * scale.x * (p.scale || 1) + extra
        const width = Math.max(accessory === 'plough' ? 2.54 : 0, size.z * scale.z * (p.scale || 1))
        const x = p.x - (Math.cos(angle) * extra) / 2,
          z = p.z - (Math.sin(angle) * extra) / 2
        if (owner && !previous.take(x, z, p.y + hill, angle, length, width, owner, true)) return false
        if (!traffic.take(x, z, p.y + hill, angle, length, width, owner)) return false
      }
      const gear = name === 'vliegtuig' && p.surface ? 3.5 * (p.scale || 1) : 0
      transform.setPosition(p.x, p.y + hill + gear, p.z)
      pose.copy(transform)
      if (accessory) instance(accessory, winterModel(accessory), winterPaint, 256)
      const detailed =
        person &&
        view.d < 365 &&
        Math.hypot(view.x - p.x, view.z - p.z) < Math.min(390, view.d * 1.41 + 42) &&
        human.count < 17800
      if (detailed) {
        const initial = id || ((Number(name.at(-1)) || 0) + 1) * 121
        const seed = owner ? (owner.walkSeed ??= initial) : initial
        const family =
          owner && owner.speed > 0 && accessory !== 'sled' && !darkHours(state) ? pedestrianGroup(seed) : 1
        const wide = owner?.type === 'winkel' || owner?.road?.kind === 33
        const pace = owner?.speed === 0 || phase === 0 ? 0 : p.runner ? 1.27 : 1
        const style = seed % 431
        for (let i = 0; i < family; i++) {
          const child = i === 2,
            offset = child ? -0.78 : 0.78
          const u = !i ? 0 : wide ? (child ? -0.22 : -0.017) : i === 1 ? -0.61 : -1.42
          const v = !i ? 0 : wide ? offset : child ? -0.09 : -0.54
          const slot = walkingOrder(seed, i, family)
          const scaleFactor = family > 1 ? (child ? 0.655 : slot === 1 ? 1.01 : 1) / (p.scale || 1) : 1
          member.makeScale(scaleFactor, scaleFactor, scaleFactor).setPosition(u, 0, v)
          body.multiplyMatrices(pose, member)
          if (i && !traffic.take(body.elements[12], body.elements[14], p.y + hill, angle, 0.51, 0.56, owner))
            continue
          const idx = style + slot * 37
          walker(idx, phase + i * 1.34, child, rain, pace, view.d < 110)
          if (i && rain) {
            transform.copy(body)
            const gear = 'rain' + (idx % 4)
            instance(gear, winterModel(gear), winterPaint, 256)
          }
        }
        transform.copy(pose)
      } else if (accessory !== 'plough' && accessory !== 'sweeper') instance(name, geometries[name], painted)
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
      if ((person && !detailed) || bike) legs(bike, phase)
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
        const buffer = mesh.instanceMatrix
        buffer.clearUpdateRanges()
        buffer.addUpdateRange(0, mesh.count * 16)
        buffer.needsUpdate = true
      }
    },
  }
}
