import { elevationAt } from './relief.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { lanePoint } from './busLane.js'
import { streetLevel } from './crossings.js'

// A shared double-sided blue and yellow bus pictogram with a timetable case.
function model() {
  const shapes = []
  function part(hex, x, y, z, w, h, d) {
    const g = new T.BoxGeometry(w, h, d).translate(x, y, z),
      colors = []
    const c = new T.Color(hex)
    for (let i = 0; i < g.attributes.position.count; i++) colors.push(c.r, c.g, c.b)
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    shapes.push(g)
  }
  part(0x465964, 0, 1.42, 0, 0.112, 2.77, 0.112)
  part(0x5d686d, 0, 0.24, 0, 0.17, 0.48, 0.17)
  part(0x064c96, 0, 2.91, 0, 0.106, 1.29, 1.01)
  part(0xffcc18, 0, 3.46, 0, 0.14, 0.245, 1.01)
  part(0xffcc18, 0, 2.33, 0, 0.124, 0.12, 1.01)
  part(0xfaf7df, 0, 2.875, 0, 0.125, 0.656, 0.686)
  part(0x123958, 0, 2.93, 0, 0.15, 0.317, 0.55)
  for (const s of [-1, 1]) {
    part(0x123958, 0, 2.67, s * 0.21, 0.156, 0.085, 0.1)
    part(0x192f3a, 0, 2.501, s * 0.215, 0.128, 0.116, 0.094)
  }
  part(0x315275, 0, 1.54, 0, 0.16, 0.75, 0.49)
  part(0xfdf6dc, 0, 1.54, 0, 0.18, 0.65, 0.41)
  part(0xf6bd15, 0, 1.765, 0, 0.19, 0.095, 0.41)
  return mergeGeometries(shapes)
}
export function stopSigns(scene, sites, lookup) {
  const mesh = new T.InstancedMesh(
    model(),
    new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x151712 }),
    900,
  )
  mesh.count = 0
  mesh.frustumCulled = false
  scene.add(mesh)
  const grid = new Map()
  for (const [id, [x, z, angle]] of sites.entries()) {
    const key = Math.floor(x / 500) * 10000 + Math.floor(z / 500)
    if (!grid.has(key)) grid.set(key, [])
    grid.get(key).push({ x, z, angle, id })
  }
  const m = new T.Matrix4()
  const used = new Set()
  const update = ({ x, z, d }, show) => {
    update.visible.length = 0
    mesh.visible = show && d < 1350
    if (!mesh.visible) return
    mesh.count = 0
    used.clear()
    const base = Math.floor(x / 500) * 10000 + Math.floor(z / 500)
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        for (const p of grid.get(base + i * 10000 + j) || []) {
          if (Math.hypot(p.x - x, p.z - z) > 960 || mesh.count >= 900) continue
          const placed = streetLevel(lanePoint(p, lookup(p), true) || { ...p, y: 0.15 })
          const id = Math.round(placed.x / 2) * 1000000 + Math.round(placed.z / 2)
          if (used.has(id)) continue
          placed.y += elevationAt(placed.x, placed.z)
          used.add(id)
          update.visible.push({ ...placed, id: p.id })
          m.makeRotationY(-placed.angle).setPosition(placed.x, placed.y, placed.z)
          mesh.setMatrixAt(mesh.count++, m)
        }
      }
    mesh.instanceMatrix.needsUpdate = true
  }
  update.visible = []
  return update
}
