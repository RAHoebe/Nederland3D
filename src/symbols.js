import { elevationAt } from './relief.js'
import * as T from 'three'

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
// Low-poly, vertex-coloured geometry. +X is the nose. Keep the same depth buffer as the map.
export function miniature(mode) {
  const parts = []
  function paint(g, col, x, y, z, angle = 0) {
    if (g.index) g = g.toNonIndexed()
    g.rotateY(-angle).translate(x, y, z)
    g.deleteAttribute('uv')
    const color = new T.Color(col),
      rgb = []
    for (let i = 0; i < g.attributes.position.count; i++) rgb.push(...color.toArray())
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    parts.push(g)
  }
  const box = (col, x, y, z, l, h, w, a) => paint(new T.BoxGeometry(l, h, w), col, x, y, z, a)
  const glass = 0x143553,
    ice = 0xf6fafb,
    blue = 0x1585d3
  if (mode === 'boat') {
    box(0x143553, 0, 0.066, 0, 0.95, 0.149, 0.27)
    box(0xc25435, 0.03, 0.149, 0, 0.92, 0.076, 0.24)
    box(ice, -0.3, 0.24, 0, 0.216, 0.135, 0.245)
    box(glass, -0.3, 0.285, 0, 0.219, 0.05, 0.255)
    box(0x2d88ac, 0.126, 0.214, 0, 0.53, 0.065, 0.187)
  } else if (mode === 'flight') {
    paint(new T.CylinderGeometry(0.055, 0.078, 0.75, 9).rotateZ(-Math.PI / 2), ice, 0, 0.08, 0)
    paint(new T.SphereGeometry(0.073, 8, 6).scale(1.86, 0.94, 0.94), ice, 0.367, 0.08, 0)
    box(glass, 0.422, 0.125, 0, 0.056, 0.033, 0.116)
    for (const s of [-1, 1]) {
      // Taper from the root to swept-back wingtips.
      for (const tail of [false, true]) {
        const root = tail ? -0.29 : 0.12,
          tip = tail ? -0.497 : -0.19,
          span = tail ? 0.21 : 0.5
        const shape = new T.Shape()
        shape.moveTo(root, 0)
        shape.lineTo(tip, span)
        shape.lineTo(tip - 0.053, span)
        shape.lineTo(root - (tail ? 0.106 : 0.207), 0)
        shape.closePath()
        const g = new T.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: false }).rotateX(
          (s * Math.PI) / 2,
        )
        paint(g, tail ? blue : 0xd6e8f4, 0, 0.063 + s * 0.022, 0)
        box(blue, tip - 0.026, 0.086, s * span, 0.073, 0.08, 0.023)
      }
      paint(new T.CylinderGeometry(0.04, 0.04, 0.16, 7).rotateZ(-Math.PI / 2), blue, -0.004, 0.04, s * 0.19)
      box(glass, 0.077, 0.04, s * 0.19, 0.01, 0.065, 0.065)
    }
    paint(new T.BoxGeometry(0.115, 0.23, 0.036).rotateZ(0.49), blue, -0.395, 0.185, 0)
  } else {
    const bus = mode === 'bus',
      count = bus ? 1 : mode === 'tram' ? 2 : 3
    const body = { bus: 0x18baa7, tram: 0xef5237, metro: 0x4484e6, train: 0xffbb0d }[mode]
    const len = 1 / count,
      w = bus ? 0.464 : mode === 'train' ? 0.218 : 0.277,
      h = w * 0.84
    for (let i = 0; i < count; i++) {
      const x = -0.5 + (i + 0.5) * len
      box(glass, x, h * 0.22, 0, len * 0.95, h * 0.33, w * 0.87)
      box(body, x, h * 0.44, 0, len * 0.976, h * 0.42, w)
      box(glass, x, h * 0.766, 0, len * 0.951, h * 0.377, w * 1.012)
      box(body, x, h * 0.983, 0, len * 0.97, h * 0.16, w)
      box(mode === 'train' ? 0x566785 : ice, x, h * 1.065, 0, len * 0.69, h * 0.09, w * 0.71)
      for (const s of [-1, 1]) {
        box(body, x + len * 0.408 * s, h * 0.72, 0, len * 0.074, h * 0.46, w * 1.03)
        if (bus) box(0x162631, x + len * 0.29 * s, h * 0.14, 0, 0.125, h * 0.29, w * 0.99)
      }
    }
    box(ice, 0.496, h * 0.36, 0, 0.02, h * 0.137, w * 0.8)
  }
  return mergeGeometries(parts)
}
export function magnified(view, state, mode) {
  if (!state.enlarge) return false
  const threshold = mode === 'train' ? 4300 : mode === 'flight' ? 3300 : 2800
  return view.d >= threshold
}
export function symbols(scene, state) {
  const pools = new Map(),
    transform = new T.Matrix4(),
    size = new T.Vector3()
  function pool(mode) {
    if (!pools.has(mode)) {
      const mat = new T.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: 0x121319 })
      const mesh = new T.InstancedMesh(miniature(mode), mat, mode === 'bus' || mode === 'boat' ? 8500 : 1200)
      mesh.frustumCulled = false
      mesh.renderOrder = mode === 'flight' ? 53 : mode === 'train' ? 52 : 51
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.count = 0
      scene.add(mesh)
      pools.set(mode, mesh)
    }
    return pools.get(mode)
  }
  return (view, targets) => {
    for (const m of pools.values()) m.count = 0
    if (!state.enlarge || view.d < 2800) return
    const unit = view.d / Math.max(520, innerHeight)
    const density = Math.max(0.38, Math.min(1, (18000 / view.d) ** 0.45))
    const occupied = new Set()
    for (const p of targets.values()) {
      if (
        !['train', 'bus', 'flight', 'boat'].includes(p.kind) ||
        (p.kind === 'boat' && !p.live && !p.ferry) ||
        Math.hypot(view.x - p.x, view.z - p.z) > view.d * 2.7
      )
        continue
      const air = p.kind === 'flight',
        train = p.kind === 'train'
      const mode = p.kind === 'bus' ? p.mode || 'bus' : p.kind
      if (!magnified(view, state, mode)) continue
      const length = Math.max(
        air ? 36 : train ? 76 : mode === 'bus' ? 12 : 28,
        unit *
          state.factor *
          Math.max(0.61, density) *
          (air ? 14 : train ? 16 : mode === 'boat' ? 6.7 : mode === 'bus' ? 6.2 : 10),
        p.shipLength || 0,
      )
      const angle = Number.isFinite(p.angle) ? p.angle : 0
      if (view.d > 3900) {
        const cell = unit * density * (air ? 28 : train ? 24 : 23) * Math.max(1, (view.d / 32000) ** 0.55)
        const id = mode + ':' + Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell)
        if (occupied.has(id)) continue
        occupied.add(id)
      }
      const m = pool(mode)
      if (m.count >= m.instanceMatrix.count) continue
      transform
        .makeRotationY(-angle)
        .scale(size.setScalar(length))
        .setPosition(p.x, air ? p.y || 0 : Math.max(1, p.y || 0) + elevationAt(p.x, p.z), p.z)
      m.setMatrixAt(m.count++, transform)
    }
    for (const m of pools.values()) if (m.count) m.instanceMatrix.needsUpdate = true
  }
}
export function routeLabels(state, focus) {
  const group = document.getElementById('routeLabels'),
    pool = [],
    v = new T.Vector3()
  return (targets, camera, selected) => {
    const cells = new Set()
    let n = 0
    if (state.trainLabels || state.busLabels)
      for (const [id, p] of targets) {
        if (
          id === selected ||
          !(p.kind === 'train' ? state.trainLabels : p.kind === 'bus' && state.busLabels)
        )
          continue
        v.set(p.x, (p.y || 0) + 5 + elevationAt(p.x, p.z), p.z).project(camera)
        if (Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.9 || Math.abs(v.z) > 1) continue
        const x = Math.round(((1 + v.x) * innerWidth) / 2),
          y = Math.round(((1 - v.y) * innerHeight) / 2) - 11
        if (y < 90 || y > innerHeight - 78) continue
        const key = Math.floor(x / 84) + ',' + Math.floor(y / 31)
        if (cells.has(key)) continue
        cells.add(key)
        let button = pool[n]
        if (!button) {
          button = document.createElement('button')
          button.onclick = () => focus(button.dataset.target)
          group.append(button)
          pool.push(button)
        }
        button.hidden = false
        button.dataset.target = id
        button.className = p.mode || p.kind
        const text = p.short || p.title.split(' · ')[0]
        if (button.textContent !== text) button.textContent = text
        button.title = p.title + ' · ' + p.source
        button.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-100%)'
        if (++n >= 140) break
      }
    for (let i = n; i < pool.length; i++) pool[i].hidden = true
  }
}
