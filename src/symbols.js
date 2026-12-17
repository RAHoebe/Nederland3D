import * as T from 'three'

// Small, shaded overhead models. Paint once at high resolution, then reuse one
// instanced quad per vehicle. The texture's long axis points along the actual route.
function miniature(mode) {
  const c = document.createElement('canvas'),
    air = mode === 'flight'
  c.width = 384
  c.height = air ? 384 : 144
  const g = c.getContext('2d')
  g.scale(3, 3)
  g.lineJoin = g.lineCap = 'round'
  function paint(fill, line, width) {
    g.fillStyle = fill
    g.fill()
    if (line) {
      g.lineWidth = width
      g.strokeStyle = line
      g.stroke()
    }
  }
  function box(x, y, w, h, r, ...args) {
    g.beginPath()
    g.roundRect(x, y, w, h, r)
    paint(...args)
  }
  function poly(points, ...args) {
    g.beginPath()
    for (const [x, y] of points) g.lineTo(x, y)
    g.closePath()
    paint(...args)
  }
  function grad(y, h, colors) {
    const fill = g.createLinearGradient(0, y, 0, y + h)
    colors.forEach((v, i) => fill.addColorStop(i / (colors.length - 1), v))
    return fill
  }
  const dark = '#142d42',
    glass = '#235069'
  g.shadowColor = '#17233199'
  g.shadowBlur = 9
  g.shadowOffsetY = 7
  if (air) {
    const outline = [
      [8, 34],
      [15, 34],
      [31, 55],
      [49, 55],
      [76, 5],
      [84, 5],
      [71, 55],
      [105, 55],
      [117, 59],
      [123, 64],
      [117, 69],
      [105, 73],
      [71, 73],
      [84, 123],
      [76, 123],
      [49, 73],
      [31, 73],
      [15, 94],
      [8, 94],
      [15, 64],
    ]
    poly(outline, grad(5, 118, ['#98bac7', '#fff', '#dde5ed', '#81a5c1']), dark, 3.8)
    g.shadowColor = 'transparent'
    for (const dir of [-1, 1]) {
      g.save()
      g.translate(0, 64)
      g.scale(1, dir)
      box(61, 26, 19, 9, 4, grad(26, 9, ['#147cc7', '#46bdea', '#134b83']), dark, 2)
      poly(
        [
          [8, 30],
          [15, 30],
          [31, 8],
          [16, 8],
        ],
        '#0376c7',
      )
      poly(
        [
          [76, 58],
          [84, 58],
          [82, 51],
          [72, 51],
        ],
        '#088bce',
      )
      g.restore()
    }
    box(15, 55, 106, 18, 9, grad(55, 18, ['#b1d1dc', 'white', '#e8f4f4', '#7b9db9']))
    poly(
      [
        [8, 64],
        [26, 58],
        [47, 64],
        [26, 70],
      ],
      '#0878b5',
    )
    poly(
      [
        [104, 57],
        [113, 59],
        [116, 64],
        [113, 69],
        [104, 71],
        [108, 64],
      ],
      dark,
    )
  } else {
    const train = mode === 'train',
      bus = mode === 'bus'
    const [top, side, band] = {
      train: ['#ffda39', '#ee9e09', '#1b5098'],
      bus: ['#59f3cd', '#039786', '#007466'],
      metro: ['#8ad6ff', '#368ed6', '#214792'],
      tram: ['#ff8b67', '#dc463d', '#ab363d'],
    }[mode]
    const n = bus ? 1 : train ? 2 : 3,
      width = 118 / n
    box(4, 6, 120, 36, 13, dark, '#fffae5', 2.4)
    g.shadowColor = 'transparent'
    for (let i = 0; i < n; i++) {
      const left = 5 + width * i
      box(left, 7, width - 1.6, 33, 10, grad(7, 33, [top, side, band, side]))
      box(left + 1, 10, width - 3.6, 24, 7, grad(10, 24, [glass, dark, glass, dark]))
      for (let x = left + 12; x < left + width - 7; x += 11) box(x, 10, 2.1, 24, 1, band)
      box(left + 7, 12, width - 16, 15, 4, grad(12, 15, ['#fff9cf', top, top, side]))
      if (!train) {
        box(left + width * 0.29, 14, width * 0.27, 10, 2, '#b3c9cc', '#56798c', 1.4)
        for (let q = 0; q < 3; q++) box(left + width * 0.31 + q * width * 0.078, 15, 2, 7, 0.75, glass)
      }
      box(left + 4, 35, width - 10, 2.5, 1, top)
    }
    box(111, 11, 8, 21, 4, glass, dark, 2)
    box(114, 12, 3, 11, 1, '#8dc6df')
    for (const y of [10, 30]) box(116, y, 4.6, 4.5, 2, '#fffada')
    if (bus) box(15, 13, 16, 13, 3, '#ecfff7')
  }
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}
export function symbols(scene, state) {
  const pools = new Map(),
    transform = new T.Matrix4(),
    size = new T.Vector3()
  function pool(mode) {
    if (!pools.has(mode)) {
      const mat = new T.MeshBasicMaterial({
        map: miniature(mode),
        fog: false,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      })
      const mesh = new T.InstancedMesh(
        new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        mat,
        mode === 'bus' ? 6500 : 1200,
      )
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
    if (!state.enlarge || view.d <= 1000) return
    const unit = view.d / Math.max(520, innerHeight)
    const density = Math.max(0.38, Math.min(1, (18000 / view.d) ** 0.45))
    const occupied = new Set()
    for (const p of targets.values()) {
      if (
        !['train', 'bus', 'flight'].includes(p.kind) ||
        Math.hypot(view.x - p.x, view.z - p.z) > view.d * 2.7
      )
        continue
      const air = p.kind === 'flight',
        train = p.kind === 'train'
      const mode = p.kind === 'bus' ? p.mode || 'bus' : p.kind
      const length =
        unit *
        state.factor *
        Math.max(0.61, density) *
        (air ? 13.5 : train ? 14 : mode === 'bus' ? 8.55 : 11.2)
      if ((!air && length < (train ? 76 : 17)) || (air && length < 33)) continue
      const angle = Number.isFinite(p.angle) ? p.angle : 0
      if (view.d > 4700) {
        const cell = unit * density * (air ? 28 : train ? 24 : 23) * Math.max(1, (view.d / 32000) ** 0.55)
        const id = mode + ':' + Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell)
        if (occupied.has(id)) continue
        occupied.add(id)
      }
      const m = pool(mode)
      if (m.count >= m.instanceMatrix.count) continue
      transform
        .makeRotationY(-angle)
        .scale(size.set(length, 1, air ? length : length * (mode === 'bus' ? 0.51 : 0.38)))
        .setPosition(p.x, air ? p.y || 0 : 5, p.z)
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
