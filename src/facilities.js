import { excursions, boardInfo } from './ontdekken.js'
import { objectsAt } from './objectData.js'
import { Path } from './geometry.js'
import { local } from './figures.js'
import { neighbourhood, siteLabels } from './neighbourhood.js'
import { outsideData } from './countryside.js'
import { inside } from './grounds.js'
import { gunzipSync, strFromU8 } from 'fflate'
import { Vector3 } from 'three'
import { elevationAt } from './relief.js'
const cache = new Map()
export function extraData(key) {
  const bin = globalThis.nlLeven?.[key]
  if (!bin) return key === 'names' ? [] : {}
  if (cache.has(key)) return cache.get(key)
  const v = JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob(bin), (c) => c.charCodeAt(0)))))
  if (key !== 'names') {
    if (cache.size >= 80) cache.delete(cache.keys().next().value)
    cache.set(key, v)
  }
  return v
}
export const titles = [
  'Bankje',
  'Drinkwater',
  'Schuilplek',
  'Uitzichtpunt',
  'Picknickplek',
  'Bibliotheek',
  'Museum',
  'Erfgoed',
  'Molen',
  'Informatiepunt',
  'Kinderboerderij',
  'Park of tuin',
  'Bijzondere boom',
  'Barbecue',
  'Waterrecreatie',
  'Restaurant',
  'Café of bar',
  'Winkel',
  'Hotel',
  'School',
  'Energiecentrale',
  'Waterzuivering',
  'Golfbaan',
  'Zwemplek',
  'Speeltuin',
]
const cam = (i, x, z, r) => [x, z, Math.max(i < 5 ? 22 : 48, r * 3.1), -0.56, 0.61, i === 10 ? 1 : 2]
const mappedKind = {
  arena: 'Stadion',
  art: 'Buitenkunst',
  trees: 'Bomentuin',
  legakker: 'Legakkers',
  pin: 'Pinetum',
  medical: 'Ziekenhuis',
  linie: 'Dijk',
  boat: 'Fietsboten',
  fort: 'Fort',
  garage: 'Parkeergarage',
  mosque: 'Moskee',
  temple: 'Tempel',
  bunker: 'Bunker',
}
export function directory(index, normal) {
  if (globalThis.nlObjecten?.names)
    for (const [k, n, x, z, L] of objectsAt('names')) {
      const title =
        (k === 'pin' || k === 'legakker') && n.toLowerCase().includes(mappedKind[k].toLowerCase())
          ? n
          : n + ' · ' + mappedKind[k]
      index.push([normal(title), [title, [x, z, Math.max(k === 'art' ? 25 : 82, L * 1.52), -0.46, 0.61, 4]]])
    }
  for (const [k, name, x, z, L] of globalThis.nlBuurt?.names ? neighbourhood('names') : []) {
    const title = name + ' · ' + siteLabels[k]
    index.push([normal(title), [title, [x, z, Math.max(95, L * 1.52), -0.46, 0.61, 4]]])
  }
  for (const [i, name, x, z, r] of extraData('names'))
    index.push([normal(name + ' ' + titles[i]), [name + ' · ' + titles[i], cam(i, x, z, r)]])
}
// The furniture layer rounds coordinates to metres. The detailed, clickable
// board may therefore be stored just across a tile boundary.
function detailedBoard(x, z) {
  for (let i = Math.floor((x - 0.6) / 1000); i <= Math.floor((x + 0.6) / 1000); i++)
    for (let j = Math.floor((z - 0.6) / 1000); j <= Math.floor((z + 0.6) / 1000); j++)
      if (
        excursions(i + ',' + j).some(
          ([k, u, v]) => k === 'bord' && Math.abs(u - x) <= 0.6 && Math.abs(v - z) <= 0.6,
        )
      )
        return true
  return false
}
// Objects are built once with their neighbourhood. No DOM labels or layers.
export function furniture(sites, part, features) {
  const paths = features.filter(([k]) => k >= 30 && k <= 38).map(([, p]) => new Path(p))
  for (const [type, x, z] of sites || []) {
    if (![0, 1, 2, 4, 9, 13, 14, 23].includes(type)) continue
    if (type === 9 && detailedBoard(x, z)) continue
    let angle = 0,
      best = 8
    for (const path of paths) {
      const q = path.project(x, z)
      if (q.error < best) {
        best = q.error
        angle = path.at(q.distance).angle
      }
    }
    const f = local(part(x, z).basic, x, 0.15, z, angle)
    const wood = 0xb47c48,
      iron = 0x304c4a
    if (type === 0 || type === 2 || type === 4) {
      const picnic = type === 4
      for (const side of picnic ? [-1, 1] : [1]) {
        const v = picnic ? side * 0.68 : 0
        for (const s of [-1, 1]) {
          f(iron, 0.71 * s, 0.23, v, 0.09, 0.49, 0.42)
          if (!picnic) f(iron, 0.71 * s, 0.65, v - 0.2, 0.09, 0.65, 0.075)
        }
        for (let j = -1; j < 2; j++) f(wood, 0, 0.485, v + 0.15 * j, 2, 0.065, 0.132)
        if (!picnic) for (let j = 0; j < 2; j++) f(wood, 0, 0.72 + j * 0.16, v - 0.21, 2, 0.12, 0.08)
      }
      if (picnic) {
        f(wood, 0, 0.8, 0, 2.1, 0.1, 0.76)
        for (const s of [-1, 1]) f(iron, s * 0.73, 0.38, 0, 0.15, 0.8, 0.42)
      }
      if (type === 2) {
        for (const i of [-1, 1]) for (const j of [-1, 1]) f(iron, i * 1.35, 1.2, j * 0.84, 0.14, 2.4, 0.14)
        f(0x415b59, 0, 2.36, 0, 2.3, 0.76, 3.2, Math.PI / 2, 0, 'roof')
      }
    } else if (type === 1) {
      f(0x257777, 0, 0.53, 0, 0.32, 1.1, 0.32, 0, 0, 'pillar')
      f(0xeeeecc, 0, 1.1, 0.09, 0.32, 0.11, 0.5)
      f(0x42c8ee, 0, 0.43, 0.27, 0.12, 0.81, 0.11)
    } else if (type === 9) {
      for (const s of [-1, 1]) f(wood, s * 0.75, 0.95, 0, 0.12, 1.91, 0.12)
      f(0x16645c, 0, 1.37, 0, 1.48, 0.95, 0.1)
      f(0xf7eed4, 0, 1.34, 0.058, 1.23, 0.68, 0.02)
      f(wood, 0, 1.95, 0, 1.89, 0.12, 0.54)
    } else if (type === 13) {
      f(iron, 0, 0.44, 0, 0.17, 0.85, 0.17)
      f(0x574339, 0, 0.91, 0, 0.79, 0.25, 0.5)
      for (let i = -3; i <= 3; i++) f(iron, i * 0.1, 1.06, 0, 0.04, 0.05, 0.52)
    } else {
      f(iron, 0, 1.12, 0, 0.1, 2.23, 0.1)
      f(0xfdf6e3, 0, 1.7, 0, 1.05, 1.1, 0.13)
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6
        f(
          i % 3 ? 0xe45128 : 0xfdf1db,
          0.365 * Math.cos(a),
          1.7 + 0.365 * Math.sin(a),
          0.12,
          0.16,
          0.2,
          0.16,
          0,
          a,
        )
      }
    }
  }
}
export function identify(x, y, camera, view) {
  if (view.d > 2150) return
  const origin = camera.position
  const ray = new Vector3((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight, 0.5)
    .unproject(camera)
    .sub(origin)
    .normalize()
  if (ray.y >= -0.025) return
  let h = elevationAt(view.x, view.z),
    px,
    pz
  for (let i = 0; i < 4; i++) {
    const d = (h - origin.y) / ray.y
    px = origin.x + d * ray.x
    pz = origin.z + d * ray.z
    h = elevationAt(px, pz)
  }
  const tol = Math.min(14, Math.max(1.05, (view.d * 14) / innerHeight))
  let hit,
    best = Infinity
  function test(label, name, u, v, r, height = 0, ring, description) {
    const dx = px - u,
      dz = pz - v
    const a = clampedProjection(dx, dz, ray, height)
    const gap = Math.hypot(dx - ray.x * a, dz - ray.z * a)
    const inShape = ring?.length && inside(px, pz, ring)
    const score = gap / (tol + r) + Math.min(0.6, r / 55)
    if ((inShape || gap < r + tol) && score < best) {
      best = score
      hit = { name: name || label, label, x: u, z: v, description }
    }
  }
  for (let i = Math.floor((px - 125) / 1000); i <= Math.floor((px + 125) / 1000); i++)
    for (let j = Math.floor((pz - 125) / 1000); j <= Math.floor((pz + 125) / 1000); j++) {
      const key = i + ',' + j
      for (const row of excursions(key)) {
        if (row[0] !== 'bord') continue
        const info = boardInfo(row)
        const before = hit
        test(info.label, info.name, info.x, info.z, 1, 2.2, null, info.description)
        if (before !== hit) {
          hit = info
          best *= 0.18
        }
      }
      const map = objectsAt(key)
      for (const [n, u, v, ring] of map.medical || []) test('Ziekenhuis', n, u, v, 12, 14, ring)
      for (const [n, pin, ring] of map.gardens || []) {
        if (n && inside(px, pz, ring)) test(pin ? 'Pinetum' : 'Bomentuin', n, px, pz, 6, 3, ring)
      }
      for (const [u, v, , n, h] of map.art || []) test(mappedKind.art, n, u, v, 1.3, h || 3.8)
      for (const [k, n, u, v, , W, , r, h] of map.sites || [])
        test(mappedKind[k], n, u, v, Math.min(20, W / 2 || 3), h || 8, r)
      for (const [u, v, , w, , n] of map.arena || []) test('Stadion', n, u, v, w * 0.45, 21)
      for (const [u, v, , w, , , n] of map.zoo || []) test('Dierenverblijf', n, u, v, w * 0.46, 2)
      for (const [k, u, v, n, r] of extraData(key).p || []) {
        if (k === 9 && detailedBoard(u, v)) continue
        const building = [5, 6, 7, 8, 15, 16, 17, 18, 19, 20, 21].includes(k)
        test(
          titles[k],
          n,
          u,
          v,
          Math.min(building ? 22 : 14, Math.max(building ? 5 : 1, r || 1)),
          k === 12 ? 10 : building ? 10 : 1.6,
        )
      }
      for (const [k, n, u, v, L, W, , ring, h] of neighbourhood(key).sites || []) {
        const details = []
        if (L && W) details.push('Omvang ca. ' + Math.round(L) + ' × ' + Math.round(W) + ' m')
        if (h) details.push('Hoogte ' + h + ' m')
        test(
          siteLabels[k],
          n,
          u,
          v,
          Math.min(18, W / 2 || 4),
          k === 'church' ? 25 : 7,
          ring,
          details.join(' · '),
        )
      }
      for (const [, u, v, n, r] of outsideData(key).rides || [])
        if (n) test('Attractie', n, u, v, Math.max(4, r || 0), 12)
      if (key === '80,-53') {
        test('Uitkijktoren', 'Sky Tower', 80569, -52121, 6, 75)
        test('Vrijevaltoren', 'Free Fall', 80620, -52015, 5, 40)
        test('Carrousel', 'Gallopers', 80594, -52101, 6, 5)
      }
    }
  return hit
}
function clampedProjection(x, z, ray, h) {
  const t = (x * ray.x + z * ray.z) / Math.max(0.0001, 1 - ray.y * ray.y)
  return Math.max(0, Math.min(t, h / -ray.y))
}
