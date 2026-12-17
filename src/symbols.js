import * as T from 'three'

// Screen-space minimum for distant public transport. Keep the true position and heading.
export function symbols(scene, state) {
  const pool = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ fog: false }), 24000)
  const plane = new T.Shape()
  const outline = [
    [-0.48, -0.29],
    [-0.32, -0.05],
    [-0.08, -0.06],
    [0.12, -0.54],
    [0.22, -0.54],
    [0.15, -0.06],
    [0.45, -0.05],
    [0.56, 0],
    [0.45, 0.05],
    [0.15, 0.06],
    [0.22, 0.54],
    [0.12, 0.54],
    [-0.08, 0.06],
    [-0.32, 0.05],
    [-0.48, 0.29],
    [-0.55, 0.29],
    [-0.48, 0],
    [-0.55, -0.29],
  ]
  plane.moveTo(...outline[0])
  for (const [x, y] of outline.slice(1)) plane.lineTo(x, y)
  plane.closePath()
  const jets = new T.InstancedMesh(
    new T.ShapeGeometry(plane).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, fog: false }),
    1000,
  )
  const transform = new T.Matrix4(),
    size = new T.Vector3(),
    color = new T.Color()
  for (const m of [jets, pool]) {
    scene.add(m)
    m.count = 0
    m.frustumCulled = false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  function symbol(m, x, y, z, length, w, angle, tint) {
    if (m.count >= m.instanceMatrix.count) return
    transform
      .makeRotationY(-angle)
      .scale(size.set(length, w * 0.68, w))
      .setPosition(x, y, z)
    m.setMatrixAt(m.count, transform)
    if (tint) m.setColorAt(m.count, color.setHex(tint))
    m.count++
  }
  return (view, targets) => {
    pool.count = jets.count = 0
    if (state.enlarge && view.d > 1000) {
      const u = (view.d / Math.max(540, innerHeight)) * Math.max(0.23, Math.min(1, 14000 / view.d))
      for (const p of targets.values()) {
        if (
          !['train', 'bus', 'flight'].includes(p.kind) ||
          Math.hypot(view.x - p.x, view.z - p.z) > view.d * 2.7
        )
          continue
        const train = p.kind === 'train',
          flight = p.kind === 'flight'
        const w = u * state.factor * (train ? 2.45 : 1.75)
        if (w < 3.6 && view.d < 5600 && !flight) continue
        const h = Math.max(9, u * 9) + (flight ? p.y : 0)
        if (flight) {
          const l = w * 5.2
          if (l > 28) symbol(jets, p.x, h + 2 * w, p.z, l, l, p.angle)
          continue
        }
        const l = w * (train ? 3.7 : 2.5)
        symbol(pool, p.x, h, p.z, l, w * 1.35, p.angle, 0x203846)
        symbol(
          pool,
          p.x,
          h + w * 0.47,
          p.z,
          l * 0.88,
          w * 0.84,
          p.angle,
          train ? 0xffcc30 : p.mode === 'metro' ? 0x71a4ff : p.mode === 'tram' ? 0xf36c66 : 0x5ffadb,
        )
      }
    }
    for (const m of [pool, jets]) {
      if (!m.count) continue
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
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
        v.set(p.x, (p.y || 0) + 5, p.z).project(camera)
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
