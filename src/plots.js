import * as T from 'three'
import { unzlibSync } from 'fflate'
import { waterWidth } from './water.js'
import { generator, Path } from './geometry.js'
import { inside } from './grounds.js'

// Packs are local scripts so opening the repository via file:// also works.
const requested = new Set(),
  cache = new Map(),
  loaded = new Set()
export function available(tx, tz) {
  const k =
    Math.floor(tx / (globalThis.nlAssetRoot ? 5 : 40)) +
    '_' +
    Math.floor(tz / (globalThis.nlAssetRoot ? 5 : 40))
  if (!globalThis.nlPerceelIndex?.[k]) return true
  if (globalThis.nlPercelen[k]) {
    if (loaded.delete(k)) loaded.add(k)
    return true
  }
  if (typeof __SIM_ONLY__ !== 'undefined' && __SIM_ONLY__ && !globalThis.nlAssetRoot) return true
  if (!requested.has(k)) {
    requested.add(k)
    const s = document.createElement('script')
    s.src = (globalThis.nlAssetRoot || './kaart/') + 'tuin/' + k + '.js'
    s.onload = () => {
      s.remove()
      loaded.add(k)
      if (loaded.size > 24) {
        const oldest = loaded.values().next().value
        loaded.delete(oldest)
        requested.delete(oldest)
        delete globalThis.nlPercelen[oldest]
      }
    }
    s.onerror = () => {
      globalThis.nlPercelen[k] = {}
      s.remove()
    }
    document.head.append(s)
  }
  return false
}
export function decodePlots(text, tx, tz) {
  const index = new Map()
  if (!text) return index
  const buf = unzlibSync(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)))
  const d = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  for (let i = 0; i < buf.length;) {
    const n = buf[i++],
      ring = []
    let x1 = 1e9,
      z1 = x1,
      x2 = -1e9,
      z2 = x2
    for (let j = 0; j < n; j++, i += 4) {
      const x = tx * 1000 + d.getInt16(i, true) / 8,
        z = tz * 1000 + d.getInt16(i + 2, true) / 8
      ring.push([x, z])
      x1 = Math.min(x, x1)
      z1 = Math.min(z, z1)
      x2 = Math.max(x, x2)
      z2 = Math.max(z, z2)
    }
    for (let u = Math.floor(x1 / 20); u <= Math.floor(x2 / 20); u++)
      for (let v = Math.floor(z1 / 20); v <= Math.floor(z2 / 20); v++) {
        const key = u * 100000 + v
        if (!index.has(key)) index.set(key, [])
        index.get(key).push(ring)
      }
  }
  return index
}
export function plotAt(x, z) {
  const tx = Math.floor(x / 1000),
    tz = Math.floor(z / 1000),
    k = tx + ',' + tz
  let index = cache.get(k)
  if (!index) {
    const text =
      globalThis.nlPercelen?.[
        Math.floor(tx / (globalThis.nlAssetRoot ? 5 : 40)) +
          '_' +
          Math.floor(tz / (globalThis.nlAssetRoot ? 5 : 40))
      ]?.[k]
    if (!text) return
    index = decodePlots(text, tx, tz)
    if (cache.size >= 64) cache.delete(cache.keys().next().value)
    cache.set(k, index)
  }
  return index.get(Math.floor(x / 20) * 100000 + Math.floor(z / 20))?.find((p) => inside(x, z, p))
}
export function waterVillage(x, z) {
  return (
    (Math.abs(x - 48133 + (z + 63050) * 0.059) < 252 && z > -65070 && z < -61260) ||
    Math.hypot(x - 46744, z + 63420) < 450 ||
    Math.hypot(x - 48130, z + 63090) < 470
  )
}
import {schoolGround} from './schoolplein.js'
import {yardChoice} from './tuinspel.js'
import { decorated, gardenTree } from './kerst.js'
import { bird } from './birds.js'
import { landscapeMaterial } from './seasons.js'
const lawn = landscapeMaterial(
  new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, depthWrite: false }),
  false,
  'ground',
)
const inHouse = ([u, v, w, d, a], x, z, r = 0) =>
  Math.abs((x - u) * Math.cos(a) + (z - v) * Math.sin(a)) < w / 2 + r &&
  Math.abs((z - v) * Math.cos(a) - (x - u) * Math.sin(a)) < d / 2 + r
// Only plots with an actual home get a lawn. Shared parcels are landscaped once.
// Footprints, existing paths and water still have priority over planting.
export function gardenPlans(blocks, rings = [], features = [], widths = []) {
  // Index the obstacles once. A parcel can include the ditch, path or bank.
  const blocked = new Map()
  const add = (left, top, right, bottom, test) => {
    for (let i = Math.floor(left / 32); i <= Math.floor(right / 32); i++)
      for (let j = Math.floor(top / 32); j <= Math.floor(bottom / 32); j++) {
        const k = i * 100000 + j
        if (!blocked.has(k)) blocked.set(k, new Set())
        blocked.get(k).add(test)
      }
  }
  for (const [outer, ...holes] of rings) {
    if (!outer.length) continue
    const x = outer.map((p) => p[0]),
      z = outer.map((p) => p[1])
    add(
      Math.min(...x),
      Math.min(...z),
      Math.max(...x),
      Math.max(...z),
      (u, v) => inside(u, v, outer) && !holes.some((p) => inside(u, v, p)),
    )
  }
  for (const [k, pts, w] of features) {
    if (k < 20 || pts.length < 2) continue
    const line = new Path(pts)
    const test = (u, v, r) =>
      line.project(u, v).error <
      r * 0.61 +
        (k >= 41 ? Math.min(11, waterWidth(k, u, v)) : (typeof w === 'number' ? w : widths[k - 20]) || 4) *
          0.5
    for (let d = 0; d < line.length; d += 30) {
      const { x, z } = line.at(d + 15)
      add(x - 24, z - 24, x + 24, z + 24, test)
    }
  }
  const covered = new Set(),
    used = new Set(),
    near = new Map()
  for (const b of blocks) {
    const [x, z, w, d] = b
    const radius = Math.min(80, Math.hypot(w, d) * 0.5 + 3)
    for (let i = Math.floor((x - radius) / 32); i <= Math.floor((x + radius) / 32); i++)
      for (let j = Math.floor((z - radius) / 32); j <= Math.floor((z + radius) / 32); j++) {
        const key = i * 100000 + j
        if (!near.has(key)) near.set(key, [])
        near.get(key).push(b)
      }
  }
  return (tile, b, id) => {
    const [x, z, w, d] = b
    if (covered.has(id)) return true
    const ring = plotAt(x, z)
    if (!ring || w * d < 24 || w * d > 740) return false
    const village = waterVillage(x, z)
    const points = ring.map(([u, v]) => new T.Vector2(u, v))
    const area = Math.abs(T.ShapeUtils.area(points))
    if (area < w * d * 0.82 || area > (village ? 4350 : Math.min(2900, w * d * 14 + 150))) return false
    const uid = ring[0].join('/') + '-' + ring[1].join('/')
    covered.add(id)
    if (used.has(uid)) return true
    used.add(uid)
    const seed = generator(Math.round(7231 * x + 9697 * z)),
      key = Math.floor(seed() * 500)
    const fill = [0x88b95c, 0x90ba63, 0x80b656, 0x82ad51, 0x97be70, 0x82b763][key % 6]
    const patch = (tile.lawn ??= { pos: [], color: [], faces: [] })
    const start = patch.pos.length / 3,
      colour = new T.Color(fill)
    for (const f of T.ShapeUtils.triangulateShape(points, [])) for (const i of f) patch.faces.push(i + start)
    for (const p of points) {
      patch.pos.push(p.x, 0.079, p.y)
      patch.color.push(colour.r, colour.g, colour.b)
    }
    const clear = (u, v, r) => {
      const cell = Math.floor(u / 32) * 100000 + Math.floor(v / 32)
      if (near.get(cell)?.some((h) => inHouse(h, u, v, r))) return false
      for (const hit of blocked.get(cell) || []) if (hit(u, v, r)) return false
      return true
    }
    const christmas = decorated(x, z)
    const game=(!christmas&&area-w*d>45&&w*d>=35)?yardChoice(x,z):0
    let playSpace
    if (christmas || game||Math.abs(x * 3 + z * 13) % 5 < 1) {
      const boundary=game?new Path(ring.concat([ring[0]])):null
      const sample = generator(Math.round(5447 * x - 3863 * z))
      const left = Math.min(...ring.map((p) => p[0])),
        right = Math.max(...ring.map((p) => p[0]))
      const top = Math.min(...ring.map((p) => p[1])),
        bottom = Math.max(...ring.map((p) => p[1]))
      for (let j = 0; j < 28; j++) {
        const X = left + sample() * (right - left),
          Z = top + sample() * (bottom - top)
        if (
          clear(X, Z, game?1.98:.91) &&
          (!game||boundary.project(X,Z).error>2.25)&&
          inside(X, Z, ring) &&
          inside(X + 0.61, Z + 0.61, ring) &&
          inside(X - 0.61, Z - 0.61, ring)
        ) {
          if(game){
            playSpace=[X,Z,b[4],game]
            ;(tile.playGardens??=[]).push(playSpace)
          }else if (christmas) gardenTree(tile, X, Z)
          else (tile.seasonGardens ??= []).push([X, Z])
          break
        }
      }
    }
    const border = [0x427348, 0x5e8c43, 0x608343, 0x567d3e, 0x987558][key % 5]
    const shrubs = tile.basic
    for (let i = 0; i < ring.length; i++) {
      const [u, v] = ring[i],
        [m, n] = ring[(i + 1) % ring.length]
      const L = Math.hypot(m - u, n - v)
      if (L < 1.46) continue
      const angle = Math.atan2(n - v, m - u),
        sign = inside((u + m) / 2 - 0.2 * Math.sin(angle), (v + n) / 2 + 0.2 * Math.cos(angle), ring) ? 1 : -1
      const steps = Math.ceil(L / (village ? 3.13 : 5.2))
      const h = 0.36 + seed() * 0.67
      for (let j = 0; j < steps; j++) {
        const a = u + ((m - u) * (j + 0.5)) / steps,
          b = v + ((n - v) * (j + 0.5)) / steps
        const X = a - 0.28 * Math.sin(angle) * sign,
          Z = b + 0.28 * Math.cos(angle) * sign
        if (!clear(X, Z, 0.61) || !inside(X, Z, ring)||schoolGround(X,Z)) continue
        if (seed() < 0.63 && Math.hypot(X - x, Z - z) > w * 0.31 + 2)
          shrubs.box(border, X, 0.1 + h / 2, Z, (L / steps) * 0.967, h, 0.34, angle)
        if (seed() < (village ? 0.48 : 0.18)) {
          const xx = X - 0.65 * sign * Math.sin(angle),
            zz = Z + 0.65 * sign * Math.cos(angle)
          if (clear(xx, zz, 0.79) && inside(xx, zz, ring)) {
            shrubs.add('ball', seed() < 0.42 ? 0x659947 : 0x407541, xx, 0.48, zz, 1.52, 1.12, 1, angle)
            if ((Math.floor(xx * 31 + zz * 13) & 31) === 0)
              bird(
                () => tile,
                xx,
                zz,
                1.07,
                ['merel', 'roodborst', 'mus', 'koolmees'][Math.abs(Math.floor(xx * 13)) % 4],
                angle,
              )
            if (seed() < (village ? 0.63 : 0.28))
              shrubs.add(
                'ball',
                [0xffafad, 0xe587b2, 0xffd25b, 0xb6a4ef][Math.floor(seed() * 4)],
                xx,
                0.87,
                zz,
                1.04,
                0.59,
                0.78,
                angle,
              )
          }
        }
      }
    }
    const xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1])
    for (let i = 0; i < (village ? 22 : 5); i++) {
      const u = Math.min(...xs) + seed() * (Math.max(...xs) - Math.min(...xs)),
        v = Math.min(...zs) + seed() * (Math.max(...zs) - Math.min(...zs))
      if (
        schoolGround(u,v)||(playSpace&&Math.hypot(u-playSpace[0],v-playSpace[1])<3.35)||
        !clear(u, v, 1.4) ||
        !inside(u, v, ring) ||
        !inside(u + 1, v + 1, ring) ||
        !inside(u - 1, v - 1, ring)
      )
        continue
      if (village && seed() < 0.41) {
        const color = [0xe47985, 0xf6e6c6, 0xc58ed1, 0xdea0cd, 0xfaac59][key % 5]
        for (let j = 0; j < 7; j++) {
          const X = u + 0.71 * Math.cos(j * 2.4),
            Z = v + 0.67 * Math.sin(j * 2.4)
          shrubs.add('ball', 0x397144, X, 0.32, Z, 0.97, 0.56, 0.87)
          shrubs.add('ball', color, X, 0.54 + seed() * 0.23, Z, 0.69, 0.49, 0.59)
        }
        continue
      }
      const h = 2.3 + seed() * 2.9
      shrubs.box(0x805a46, u, h * 0.31, v, 0.17, h * 0.62, 0.17)
      shrubs.add(
        'crown',
        [0x518a43, 0x6d9e36, 0x58893d, 0xf7a8a6, 0x799d37][Math.floor(seed() * 5)],
        u,
        h * 0.73,
        v,
        2.4,
        h * 0.72,
        2.29,
      )
      if (!village || i >= 9) break
    }
    return true
  }
}
export function finishGardens(t) {
  const g = t.lawn
  if (!g) return
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(g.pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(g.color, 3))
  geo.setIndex(g.faces)
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, lawn)
  mesh.renderOrder = -53
  mesh.receiveShadow = true
  mesh.userData.sharedMaterial = true
  t.group.add(mesh)
  delete t.lawn
}
