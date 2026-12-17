import * as T from 'three'
import { Path, clamp } from './geometry.js'
import { inCore, inRegion } from './region.js'
import { attractions } from './attractions.js'

export const distance = (x, z, a, b) => Math.hypot(x - a, z - b)
export function nearest(entries, x, z) {
  let best,
    score = Infinity
  for (const item of entries) {
    const r = (x - item[2]) ** 2 + (z - item[3]) ** 2
    if (r < score) {
      score = r
      best = item
    }
  }
  return best
}
export function catalog(data) {
  const towns = data.places.filter((p) => p[0] === 'city' || p[0] === 'town')
  const stations = data.places.filter((p) => p[0] === 'station' || p[0] === 'halt')
  const regional = towns.filter((p) => inRegion(p[2], p[3]))
  const roads = []
  for (const [k, name, pts] of data.routes)
    if (k === 20 && name) {
      const p = new Path(pts)
      if (p.length > 50) {
        const { x, z, angle } = p.at(p.length * 0.5)
        roads.push(['road', name, x, z, angle])
      }
    }
  const villages = data.places.filter((p) => p[0] === 'village' && inRegion(p[2], p[3]))
  return { towns, stations, regional, roads, villages, settlements: [...towns, ...villages] }
}
// Keep a landmark associated with its city even just outside the urban core.
export function settlementAt(places, x, z) {
  const landmark = attractions.find((p) => Math.hypot(p.x - x, p.z - z) < Math.max(200, p.length))
  const city = landmark && places.regional.find((p) => p[1] === landmark.city)
  return city || nearest(places.settlements, x, z)
}
export const cameraFor = ([kind, name, x, z]) => {
  const site = attractions.find((p) => p.city === name && (kind === 'city' || kind === 'town'))
  if (site) return site.camera
  return [
    x,
    z,
    inRegion(x, z) ? (kind === 'station' ? 450 : 680) : 18500,
    -0.12,
    inRegion(x, z) ? 0.75 : 1.39,
  ]
}
// The overview is painted locally from the same OSM network as the 3D scene.
function overview(data) {
  const c = document.createElement('canvas')
  c.width = 3328
  c.height = 4096
  const ctx = c.getContext('2d')
  ctx.scale(c.width / 286000, c.height / 354000)
  ctx.translate(151000, 174000)
  ctx.fillStyle = '#77b8c2'
  ctx.fillRect(-151000, -174000, 286000, 354000)
  function line(pts) {
    ctx.moveTo(...pts[0])
    for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i])
  }
  function fill(rings, col) {
    ctx.fillStyle = col
    ctx.beginPath()
    for (const pts of rings) {
      line(pts)
      ctx.closePath()
    }
    ctx.fill('evenodd')
  }
  for (const p of data.coast) fill(p, '#b4cf88')
  if (data.lake) fill(data.lake, '#77b8c2')
  const woods = [
    '',
    '#77b8c2',
    '#78af70',
    '#adab8d',
    '#ecd7a8',
    '#80b699',
    '#a1cc79',
    '#aed581',
    '#c6d88c',
    '#80bd73',
    '#e0ccb1',
    '#c4bab0',
    '#87bc7b',
  ]
  for (const [k, pts] of data.summary) if (k < 20 && k !== 1) fill([pts], woods[k])
  for (const [k, pts] of data.summary) if (k === 1) fill([pts], woods[1])
  for (const [kind, , x, z] of data.places)
    if ((kind === 'city' || kind === 'town') && !inRegion(x, z)) {
      ctx.beginPath()
      ctx.fillStyle = '#e3d0af'
      ctx.ellipse(x, z, kind === 'city' ? 3700 : 1350, kind === 'city' ? 2500 : 1020, 0.14, 0, Math.PI * 2)
      ctx.fill()
    }
  ctx.lineJoin = ctx.lineCap = 'round'
  for (const [type, color, width] of [
    [41, '#77b8c2', 165],
    [20, '#fff6d8', 735],
    [20, '#d26028', 423],
    [40, '#192e48', 293],
    [40, '#fff7e2', 95],
  ]) {
    ctx.beginPath()
    ctx.strokeStyle = color
    ctx.lineWidth = width
    if (type === 40 && width === 95) ctx.setLineDash([290, 300])
    for (const [k, , pts] of data.routes) if (k === type) line(pts)
    ctx.stroke()
  }
  for (const [k, , x, z] of data.places)
    if (k === 'station') {
      ctx.fillStyle = '#2d5264'
      ctx.beginPath()
      ctx.arc(x, z, 325, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'white'
      ctx.beginPath()
      ctx.arc(x, z, 172, 0, Math.PI * 2)
      ctx.fill()
    }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const mesh = new T.Mesh(new T.PlaneGeometry(286000, 354000), new T.MeshBasicMaterial({ map, fog: false }))
  mesh.rotation.x = -Math.PI * 0.5
  mesh.position.set(-8000, -0.8, 3000)
  return mesh
}
function gridKey(x, z) {
  return Math.floor(x / 2000) * 1000 + Math.floor(z / 2000)
}
export function indexNetwork(routes) {
  const grid = new Map()
  const items = []
  for (const [kind, name, pts] of routes) {
    if (kind === 41) continue
    const path = new Path(pts)
    if (path.length < 1) continue
    const item = { kind, name, path, seed: items.length }
    items.push(item)
    const cells = new Set()
    for (let d = 0; d < path.length + 240; d += 240) {
      const p = path.at(d)
      for (const dx of [-130, 130]) for (const dz of [-130, 130]) cells.add(gridKey(p.x + dx, p.z + dz))
    }
    for (const key of cells) {
      if (!grid.has(key)) grid.set(key, [])
      grid.get(key).push(item)
    }
  }
  return { grid, items }
}
// OSM splits a continuous track at bridges, platforms and points. Walk forward
// along the best aligned shared endpoint, never jump to a nearby parallel track.
export function connectedRoute(grid, match, reach) {
  const used = new Set([match.path])
  const extend = (sign, available) => {
    let path = match.path
    const points = []
    while (available < reach && used.size < 60) {
      const end = path.at(sign > 0 ? path.length : 0)
      const heading = end.angle + (sign < 0 ? Math.PI : 0)
      let best
      for (const item of grid.get(gridKey(end.x, end.z)) || []) {
        const other = item.path
        if (used.has(other) || item.kind !== 40) continue
        for (const direction of [1, -1]) {
          const start = other.at(direction > 0 ? 0 : other.length)
          if (Math.hypot(start.x - end.x, start.z - end.z) > 0.1) continue
          const alignment = direction * Math.cos(start.angle - heading)
          if (alignment > 0.83 && (!best || alignment > best.alignment))
            best = { other, direction, alignment }
        }
      }
      if (!best) break
      sign = best.direction
      path = best.other
      used.add(path)
      available += path.length
      if (sign > 0) points.push(...path.points.slice(1))
      else points.push(...path.points.slice(0, -1).reverse())
    }
    return points
  }
  const front = extend(1, match.path.length - match.d)
  const back = extend(-1, match.d).reverse()
  if (!front.length && !back.length) return match
  const path = new Path([...back, ...match.path.points, ...front])
  return { ...match, path, d: match.d + path.distances[back.length] }
}
export function matchRail(grid, row) {
  const x = (row.lng - 5.387) * 68430,
    z = (52.154 - row.lat) * 111270
  const heading = ((row.richting - 90) * Math.PI) / 180
  let best
  for (const { kind, path } of grid.get(gridKey(x, z)) || []) {
    if (kind !== 40) continue
    const m = path.project(x, z)
    const dot = Math.cos(heading - path.at(m.distance).angle) || 1
    const score = m.error + (1 - Math.abs(dot)) * 20
    if (!best || best.score > score) best = { score, path, d: m.distance, sign: dot < 0 ? -1 : 1 }
  }
  return best?.score < 90 ? best : null
}
function nationwideRoads(items) {
  const pos = [],
    colors = []
  const ink = new T.Color()
  for (const { kind, path } of items) {
    for (let i = 1; i < path.points.length; i++) {
      const [x, z] = path.points[i - 1],
        [u, v] = path.points[i]
      if (inRegion(x, z) && inRegion(u, v)) continue
      const len = Math.hypot(u - x, v - z)
      if (!len) continue
      const add = (width, height, color, offset) => {
        const dx = (v - z) / len,
          dz = (x - u) / len
        ink.setHex(color)
        for (const [a, b, t] of [
          [x, z, -1],
          [u, v, -1],
          [u, v, 1],
          [x, z, -1],
          [u, v, 1],
          [x, z, 1],
        ]) {
          const d = offset + width * t * 0.5
          pos.push(a + d * dx, height, b + d * dz)
          colors.push(ink.r, ink.g, ink.b)
        }
      }
      if (kind === 40) {
        add(4.2, 0.17, 0x806f60, 0)
        for (const s of [-1, 1]) add(0.28, 0.25, 0x273849, s * 0.9)
      } else {
        add(11.9, 0.12, 0x606d7a, 0)
        for (const s of [-1, 1]) add(0.22, 0.15, 0xffefc6, s * 5.1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
}

export function national(scene, data, places, state, onLocation) {
  const { grid, items } = indexNetwork(data.routes)
  const base = new T.Mesh(new T.PlaneGeometry(450000, 450000), new T.MeshLambertMaterial({ color: 0x9eca66 }))
  base.rotation.x = -Math.PI * 0.5
  base.position.y = -0.12
  base.receiveShadow = true
  scene.add(base)
  const outside = nationwideRoads(items)
  scene.add(outside)
  const daylight = new T.Color()
  const ocean = new T.Mesh(
    new T.PlaneGeometry(6000000, 6000000),
    new T.MeshBasicMaterial({ color: 0x77b8c2, fog: false }),
  )
  ocean.position.y = -400
  ocean.rotation.x = -Math.PI * 0.5
  scene.add(ocean)
  const dots = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial({ color: 0xffce36, fog: false }),
    1000,
  )
  dots.frustumCulled = false
  dots.count = 0
  scene.add(dots)
  const matrix = new T.Matrix4()
  const keyCities = [
    'Amsterdam',
    'Rotterdam',
    'Utrecht',
    'Amersfoort',
    'Den Haag',
    "'s-Gravenhage",
    'Groningen',
    'Maastricht',
    'Eindhoven',
    'Arnhem',
    'Zwolle',
    'Leeuwarden',
    'Middelburg',
    'Enschede',
    'Breda',
    'Almere',
    'Apeldoorn',
    'Nijmegen',
  ]
  const order = ([kind, name]) =>
    keyCities.includes(name) ? keyCities.indexOf(name) : kind === 'city' ? 50 : 100
  const labels = [...places.towns].sort((a, b) => order(a) - order(b)).map((place) => ({ place }))
  const project = new T.Vector3()
  let atlas,
    prior,
    live = [],
    sampleTime = 0
  function update(view, camera, night) {
    const { x, z, d } = view
    const far = d >= 6100
    if (far && !atlas) {
      atlas = overview(data)
      scene.add(atlas)
    }
    if (atlas) {
      atlas.visible = far
      atlas.material.color.setHex(night ? 0x6982a1 : 0xffffff)
    }
    outside.visible = !far && Math.hypot(x, z) + d * 2.7 > 49000
    ocean.visible = far
    ocean.material.color.setHex(0x77b8c2).multiply(atlas?.material.color || daylight)
    base.visible = !far
    const used = []
    for (const item of labels) {
      const [, name, px, pz] = item.place
      let show = false
      if (
        d > 3200 &&
        used.length < 28 &&
        (d < 210000 || order(item.place) < 50) &&
        distance(px, pz, x, z) < d * 1.35
      ) {
        project.set(px, 0, pz).project(camera)
        const left = (project.x + 1) * innerWidth * 0.5,
          top = (1 - project.y) * innerHeight * 0.5 + (name === 'Amersfoort' && d > 210000 ? -28 : 0)
        const w = name.length * 3.6 + 10
        if (
          !(top > innerHeight - 245 && (left < 185 || left > innerWidth - 98)) &&
          Math.abs(project.z) < 1 &&
          left > w &&
          left < innerWidth - w &&
          top > 88 &&
          top < innerHeight - 97 &&
          !used.some(([u, v, r]) => Math.abs(u - left) < r + w + 5 && Math.abs(v - top) < 31)
        ) {
          if (!item.btn) {
            const btn = (item.btn = document.createElement('button'))
            btn.className = 'mapLabel'
            btn.textContent = name
            btn.onclick = () => onLocation(item.place)
            document.getElementById('labels').append(btn)
          }
          item.btn.style.transform =
            'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px) translate(-50%,-50%)'
          used.push([left, top, w])
          show = true
        }
      }
      if (item.btn) item.btn.hidden = !show
    }
    return far
  }
  function traffic(draw, view, clock, targets) {
    if (prior !== state.trains) {
      prior = state.trains
      sampleTime = clock
      live = []
      for (const row of prior || []) {
        const match = matchRail(grid, row)
        if (match)
          live.push({
            ...connectedRoute(grid, match, 100 + Math.max(0, +row.snelheid || 0) * 6),
            id: 'ns' + row.treinNummer,
            title: 'NS · ' + row.treinNummer,
            speed: Math.max(0, +row.snelheid || 0) / 3.6,
            type: row.type === 'SPR' ? 'spr' : 'ic',
          })
      }
    }
    const far = view.d >= 6100
    dots.count = 0
    function train(path, id, title, d, sign, type) {
      const p = path.at(d)
      if (far) {
        if (dots.count >= dots.instanceMatrix.count) return
        const r = view.d * 0.0026
        matrix.makeScale(r, r, r).setPosition(p.x, r, p.z)
        dots.setMatrixAt(dots.count++, matrix)
        return
      }
      if (inCore(p.x, p.z) || distance(p.x, p.z, view.x, view.z) > view.d * 2 + 1250) return
      const coaches = []
      for (let i = -1; i <= 1; i++) {
        const s = d + i * 20.25
        if (s < 0 || s > path.length) continue
        const car = path.at(s)
        draw.place(type + (i ? 'Front' : ''), car, car.angle + (i < 0 ? Math.PI : 0))
        coaches.push(car)
      }
      targets.set(id, {
        ...p,
        kind: 'train',
        title,
        source: prior ? 'NS · spoor geschat' : 'Simulatie',
        coaches,
      })
    }
    if (state.train && prior)
      for (const t of live) {
        train(
          t.path,
          t.id,
          t.title,
          t.d + t.sign * t.speed * clamp(clock - sampleTime, 0, 20),
          t.sign,
          t.type,
        )
      }
    if (far) {
      dots.instanceMatrix.needsUpdate = true
      return
    }
    if (distance(view.x, view.z, 0, 0) < 1000 && view.d < 450) return
    const local = new Set()
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++) {
        for (const t of grid.get(gridKey(view.x + a * 2000, view.z + b * 2000)) || []) local.add(t)
      }
    for (const { kind, path, seed } of local) {
      if (kind === 40 && !prior && state.train && path.length > 370 && seed % 3 === 0) {
        train(path, 'region' + seed, 'Intercity', (seed * 37 + clock * 20) % path.length, 1, 'ic')
      } else if (kind === 20 && state.car && Math.hypot(view.x, view.z) > 48000) {
        for (let i = (clock * 27 + seed * 3) % 48; i < path.length; i += 48) {
          const p = path.at(i, ((Math.floor(i / 48) % 3) - 1) * 3.2)
          if (inRegion(p.x, p.z)) continue
          p.y = 0.18
          draw.place('car' + ((seed + Math.floor(i / 48)) % 8), p, p.angle)
        }
      }
    }
  }
  return { update, traffic }
}
