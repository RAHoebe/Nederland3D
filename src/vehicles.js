import { stopsAtBridge } from './waterwerken.js'
import { belowSurface } from './terrain.js'
import { schipholTunnel, tunnelLevel } from './crossings.js'
import { inStadium } from './objectData.js'
import { transportModels } from './transportModels.js'
import { reservations } from './separation.js'
import { vehicleFit } from './cartoon.js'
import { elevationAt } from './relief.js'
import { bridgeLevel } from './bridges.js'
import { OVERVIEW_DISTANCE } from './mapScale.js'
import * as T from 'three'
import { geometries, painted, dusk } from './geometry.js'

// A moving miniature must never be baked into the much slower scenery shadow map.
// Project its footprint on the same road gradient and update in the same frame.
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
const limbMaterial = new T.MeshLambertMaterial({ color: 0x273953 })

export function vehicles(scene, cameraState, state) {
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
  let view,
    trafficClock = 0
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
    begin(clock = 0) {
      trafficClock = clock
      const spare = previous
      previous = traffic
      traffic = spare
      traffic.clear()
      view = cameraState()
      for (const mesh of pools.values()) mesh.count = 0
    },
    place(name, p, angle, phase = 0, owner) {
      if (view.d >= OVERVIEW_DISTANCE) return
      const person = name.startsWith('wandelaar'),
        bike = name.startsWith('fiets')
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
      if ((name.startsWith('car') || name.startsWith('motor') || name === 'bus') && inStadium(p.x, p.z))
        return false
      const deck =
        air || p.onMotorway || p.shipLength || name === 'schip' || name.startsWith('sloep')
          ? null
          : bridgeLevel(p.x, p.z, angle, /^(ic|spr|valley)/.test(name) && p.scale !== 0.78)
      if (stopsAtBridge(deck, trafficClock, name === 'bus' ? 7 : person || bike ? 1.5 : 3.6)) return false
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
      const hill = air ? 0 : (deck?.height ?? elevationAt(p.x, p.z))
      if (person || bike || name.startsWith('car') || name.startsWith('motor') || name === 'bus') {
        const size = dimensions(name)
        const length = size.x * scale.x * (p.scale || 1)
        const width = size.z * scale.z * (p.scale || 1)
        if (owner && !previous.take(p.x, p.z, p.y + hill, angle, length, width, owner, true)) return false
        if (!traffic.take(p.x, p.z, p.y + hill, angle, length, width, owner)) return false
      }
      const gear = name === 'vliegtuig' && p.surface ? 3.5 * (p.scale || 1) : 0
      transform.setPosition(p.x, p.y + hill + gear, p.z)
      pose.copy(transform)
      instance(name, geometries[name], painted)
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
      if (person || bike) legs(bike, phase)
      const { x: l, y: h, z: w } = dimensions(name)
      const train = /^(ic|spr|valley)/.test(name)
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
