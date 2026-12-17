import * as T from 'three'
import { geometries, painted } from './geometry.js'

// One instanced draw per paint scheme, regardless of the passenger count or traffic flow.
export function vehicles(scene, cameraState) {
  const pools = new Map()
  const transform = new T.Matrix4()
  let view
  return {
    begin() {
      view = cameraState()
      for (const mesh of pools.values()) mesh.count = 0
    },
    place(name, p, angle) {
      if (Math.hypot(view.x - p.x, view.z - p.z) > Math.max(850, view.d * 2.2)) return
      if (!pools.has(name)) {
        const mesh = new T.InstancedMesh(geometries[name], painted, 1024)
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.frustumCulled = false
        mesh.castShadow = mesh.receiveShadow = true
        mesh.count = 0
        pools.set(name, mesh)
        scene.add(mesh)
      }
      const mesh = pools.get(name)
      if (mesh.count === mesh.instanceMatrix.count) return
      transform.makeRotationY(-angle)
      transform.setPosition(p.x, p.y, p.z)
      mesh.setMatrixAt(mesh.count++, transform)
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
