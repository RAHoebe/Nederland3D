import * as T from 'three'
import { gunzipSync, strFromU8 } from 'fflate'
import { Batch, Path, generator } from './geometry.js'
import { town, detail } from './world.js'
import { platforms } from './platforms.js'
import { cityBlocks } from './district.js'
import { buildPlaces } from './architecture.js'
import { attractions } from './attractions.js'

export const inCore = (x, z) => x > -2180 && x < 5320 && z > -3840 && z < 1670
export const inRegion = (x, z) => x * x + z * z < 50100 ** 2
const terrain = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
const shades = [
  0, 0x378ca0, 0x5d9c50, 0xa18b92, 0xeccd8f, 0x71a879, 0x99c25a, 0x94bd54, 0xc0c866, 0x74af54, 0xd4c19e,
  0xb7b5a8, 0x61aa58,
]
const roadWidths = [10.8, 5.5, 9, 5.5, 8, 5.5, 7.8, 5, 6.6, 4.7, 5.8, 4, 5.5, 6, 6, 2.4]
const inner = (v) => Uint8Array.from(atob(v), (c) => c.charCodeAt(0))
export function unpackCell(encoded) {
  const raw = gunzipSync(inner(encoded))
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength)
  const length = view.getUint32(0, true)
  const blocks = []
  for (let i = 4; i < length + 4; i += 8) {
    const height = raw[i + 7]
    blocks.push([
      view.getUint16(i, true) * 0.5,
      view.getUint16(i + 2, true) * 0.5,
      raw[i + 4],
      raw[i + 5],
      (raw[i + 6] * Math.PI) / 255,
      height & 127,
      height >> 7,
    ])
  }
  const [features, outlines] = JSON.parse(strFromU8(raw.subarray(length + 4)))
  return { blocks, features, outlines }
}
function groundMesh(features, group, seed, trees, tx, tz) {
  const positions = [],
    colors = [],
    indices = [],
    tone = new T.Color()
  function vertex(x, y, z) {
    positions.push(x, y, z)
    colors.push(tone.r, tone.g, tone.b)
  }
  function strip(pts, w, h, col, offset = 0) {
    tone.setHex(col)
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i],
        a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(pts.length - 1, i + 1)]
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
      const index = positions.length / 3
      if (i) indices.push(index - 2, index - 1, index, index, index - 1, index + 1)
      for (const side of [-0.5, 0.5]) {
        const d = offset + side * w
        vertex(x - Math.sin(angle) * d, h, z + Math.cos(angle) * d)
      }
    }
  }
  const moving = [],
    corridors = []
  // A tile owns its own streets and houses. Only visible tiles reach the GPU.
  for (const [k, pts] of features) {
    if (k === 20 || k === 40) {
      const px = pts.map((p) => p[0]),
        pz = pts.map((p) => p[1])
      corridors.push({
        path: new Path(pts),
        margin: k === 20 ? 6 : 1.9,
        left: Math.min(...px),
        right: Math.max(...px),
        top: Math.min(...pz),
        bottom: Math.max(...pz),
      })
    }
    if (k < 20) {
      if (pts.length < 4) continue
      const ring = pts.slice(0, -1).map(([x, z]) => new T.Vector2(x, z))
      const h = k === 1 ? 0.085 : k === 10 || k === 11 ? 0.005 : 0.012 + 0.004 * k
      const first = positions.length / 3
      tone.setHex(shades[k])
      if (k === 8 || k === 7) tone.multiplyScalar(0.84 + 0.25 * seed())
      for (const { x, y } of ring) vertex(x, h, y)
      for (const tri of T.ShapeUtils.triangulateShape(ring, [])) {
        for (const v of tri) indices.push(first + v)
        if (k !== 2 && k !== 9) continue
        const [a, b, c] = tri.map((i) => ring[i])
        const n = Math.min(
          48,
          Math.floor(
            Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / (k === 2 ? 430 : 1300) + seed(),
          ),
        )
        for (let i = 0; i < n; i++) {
          const u = Math.sqrt(seed()),
            v = seed()
          trees.push([
            a.x * (1 - u) + b.x * u * (1 - v) + c.x * u * v,
            a.y * (1 - u) + b.y * u * (1 - v) + c.y * u * v,
          ])
        }
      }
    } else if (k >= 41) strip(pts, k === 41 ? 65 : k === 42 ? 14 : 3, 0.09, 0x358e9d)
    else if (k === 40) {
      strip(pts, 4, 0.205, 0x847970)
      for (const sign of [-1, 1]) strip(pts, 0.24, 0.28, 0x363f50, 0.86 * sign)
    } else {
      const w = roadWidths[k - 20]
      strip(pts, w + 1.6, 0.102, 0xe4d2b2)
      strip(
        pts,
        w,
        0.112 + 0.001 * (37 - k),
        k === 35 ? 0xc5795b : k === 33 ? 0xd4b191 : k < 27 ? 0x606d7a : 0x858681,
      )
      if (k < 27) strip(pts, 0.15, 0.149, 0xffeed3)
      if (k === 20) for (const side of [-1, 1]) strip(pts, 0.22, 0.151, 0xfff0cc, side * 4.74)
      if (k !== 34) {
        const path = new Path(pts)
        if (path.length > 35) moving.push({ path, kind: k, seed: seed() })
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, terrain)
  mesh.receiveShadow = true
  group.add(mesh)
  const obstructs = (x, z, r = 0) =>
    corridors.some((c) => {
      const limit = r + c.margin
      if (x < c.left - limit || x > c.right + limit || z < c.top - limit || z > c.bottom + limit) return false
      return c.path.project(x, z).error < limit
    })
  return { mesh, moving, obstructs }
}
function release(tile) {
  tile.group.removeFromParent()
  tile.group.traverse((o) => {
    if (o.isInstancedMesh) o.dispose()
    else if (o.isMesh) {
      o.geometry.dispose()
      if (o.material !== terrain) o.material.dispose()
    }
  })
}
export function localMap(scene, encoded) {
  const updatePlatforms = platforms(scene)
  const cache = new Map()
  const sights = buildPlaces(scene, { places: attractions })
  const cells = JSON.parse(encoded)
  const visible = []
  function load(tx, tz, key) {
    const { blocks, features, outlines } = unpackCell(cells[key])
    const seed = generator(7531 + tx * 1777 + tz * 523)
    const group = new T.Group(),
      trees = []
    scene.add(group)
    const { mesh, moving, obstructs } = groundMesh(features, group, seed, trees, tx, tz)
    const parts = new Map()
    const part = (x, z) => {
      const u = Math.floor(x / 250),
        v = Math.floor(z / 250),
        key = u * 10000 + v
      if (!parts.has(key)) {
        const t = {
          x: u * 250 + 125,
          z: v * 250 + 125,
          basic: new Batch(),
          simple: new Batch(),
          far: new Batch(),
          medium: new T.Group(),
          group: new T.Group(),
          gardens: [],
          groves: [],
          buildings: [],
        }
        group.add(t.group)
        parts.set(key, t)
      }
      return parts.get(key)
    }
    const skip = new Set()
    for (const [id, b] of blocks.entries()) {
      const x = (b[0] += tx * 1000),
        z = (b[1] += tz * 1000)
      const platform =
        Math.abs((x + 18970) * 0.866 - (z - 7188) * 0.5) < 121 &&
        Math.abs((x + 18970) * 0.5 + (z - 7188) * 0.866) < 215
      if (
        (platform && b[2] * b[3] < 375) ||
        sights.occupied(x, z) ||
        inCore(x, z) ||
        obstructs(x, z, Math.min(b[2], b[3]) * 0.47)
      )
        skip.add(id)
    }
    const footprints = outlines.filter(([id]) => !skip.has(id)).map(([id, ring]) => [id, ring, '', null])
    const shaped = cityBlocks(group, { blocks, footprints }, part)
    for (const [id, b] of blocks.entries()) {
      if (skip.has(id) || shaped.has(id)) continue
      const [x, z] = b
      const t = part(x, z)
      town(t, b, null, [0, 0, 0], seed)
      if (b[6] && seed() < 0.36) {
        const side = seed() < 0.5 ? 1 : -1
        trees.push([
          x - Math.sin(b[4]) * (b[3] * 0.5 + 2.6) * side,
          z + Math.cos(b[4]) * (b[3] * 0.5 + 2.6) * side,
        ])
      }
    }
    for (const [x, z] of trees) {
      if (inCore(x, z) || sights.occupied(x, z) || obstructs(x, z, 1.5)) continue
      const t = part(x, z),
        h = 5 + seed() * 7,
        w = h * 0.61,
        style = Math.floor(seed() * 3)
      t.groves.push([x, z, w, h, style, seed() * 6.28])
      t.simple.box(0x875b37, x, h * 0.26, z, 0.52, h * 0.5, 0.52)
      t.simple.add(
        style === 1 ? 'pine' : 'ball',
        [0x66ac49, 0x41865a, 0x98b748][style],
        x,
        h * 0.67,
        z,
        w,
        h * 0.7,
        w,
      )
    }
    for (const t of parts.values()) {
      t.basic.finish(t.group)
      t.simple.finish(t.medium)
      t.group.add(t.medium)
      t.far.items.clear()
    }
    return { tx, tz, group, mesh, moving, parts }
  }
  let frame = 0
  function update(x, z, d, travelling) {
    frame++
    sights.update(x, z, Math.min(d, 2600))
    visible.length = 0
    const radius = Math.min(2900, Math.max(1080, d * 1.35))
    updatePlatforms(x, z, radius)
    const wanted = []
    if (d < 8400 && !travelling && Math.hypot(x, z) < 53000) {
      for (let u = Math.floor((x - radius) / 1000); u <= Math.floor((x + radius) / 1000); u++)
        for (let v = Math.floor((z - radius) / 1000); v <= Math.floor((z + radius) / 1000); v++) {
          const key = u + ',' + v
          if (!cells[key]) continue
          const r = Math.hypot(u * 1000 + 500 - x, v * 1000 + 500 - z)
          if (r < radius + 710) wanted.push({ u, v, key, r })
        }
    }
    let budget = 2
    for (const { u, v, key, r } of wanted.sort((a, b) => a.r - b.r)) {
      let t = cache.get(key)
      if (!t) {
        if (!budget) break
        cache.set(key, (t = load(u, v, key)))
        budget--
      }
      t.seen = frame
      t.group.visible = true
      if (r < 1850) visible.push(t)
      for (const s of t.parts.values()) {
        const dist = Math.hypot(x - s.x, z - s.z)
        const close = dist < 360 && d < 740
        if (close && !s.detail) detail(s)
        s.medium.visible = !close
        if (s.detail) s.detail.visible = close
        s.group.visible = dist < radius + 170
      }
    }
    for (const [key, t] of cache)
      if (t.seen !== frame) {
        t.group.visible = false
        if (frame - t.seen > 65 || cache.size > 55) {
          release(t)
          cache.delete(key)
        }
      }
  }
  function traffic(draw, view, state, clock, targets) {
    if (view.d > 1800) return
    const buses = [...targets.values()].filter(
      (p) => p.kind === 'bus' && Math.hypot(view.x - p.x, view.z - p.z) < 1200,
    )
    const occupied = new Map()
    for (const t of visible)
      for (const { path, kind, seed } of t.moving) {
        const walk = kind === 33,
          cycle = kind === 35,
          highway = kind === 20
        if (walk || cycle ? !state.people : !state.car) continue
        const n = Math.floor(path.length / (walk ? 8 : highway ? 41 : cycle ? 94 : 153) + seed)
        for (let i = 0; i < n; i++) {
          const d =
            (clock * (walk ? 1.27 : cycle ? 4 : highway ? 26 : 7) + path.length * (seed + i / n)) %
            path.length
          const p = path.at(d, highway ? ((i % 3) - 1) * 3.1 : walk ? 0.55 : cycle ? 0.41 : 1.26)
          if (inCore(p.x, p.z) || Math.hypot(view.x - p.x, view.z - p.z) > 1050) continue
          if (
            buses.some(
              (q) =>
                Math.abs(p.x - q.x) < 11 &&
                Math.abs(p.z - q.z) < 11 &&
                Math.hypot(q.x - p.x, q.z - p.z) < 9.2,
            )
          )
            continue
          const r = walk ? 0.5 : cycle ? 1.18 : 2.6
          const key = Math.floor(p.x / 6) * 100000 + Math.floor(p.z / 6)
          let conflict = false
          for (let u = -1; u <= 1; u++)
            for (let v = -1; v <= 1; v++) {
              const cell = occupied.get(key + u * 100000 + v)
              if (cell?.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r + r)) conflict = true
            }
          if (conflict) continue
          if (!occupied.has(key)) occupied.set(key, [])
          p.r = r
          occupied.get(key).push(p)
          p.y = 0.17
          p.scale = Math.min(1, d / 4, (path.length - d) / 4)
          if (p.scale < 0.02) continue
          const model = walk
            ? 'wandelaar' + (i % 4)
            : cycle
              ? 'fiets' + (i % 2)
              : 'car' + ((i + Math.floor(seed * 8)) % 8)
          draw.place(model, p, p.angle, clock * 5 + seed * 3 + i)
        }
      }
  }
  return { update, traffic }
}
