import { shopAt } from './etalage.js'
import { local } from './figures.js'
import { inside } from './grounds.js'
import { facadeLevels } from './facades.js'
import { objectsAt } from './objectData.js'
import * as T from 'three'
import { gunzipSync, strFromU8 } from 'fflate'
import { officeMaterial, historicMaterial } from './facades.js'
import { painted, windowGlass } from './geometry.js'

import { landscapeMaterial } from './seasons.js'
export function roofData(key) {
  const bin = globalThis.nlBouw?.[key]
  const rows = bin
    ? JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob(bin), (c) => c.charCodeAt(0)))))
    : []
  const clinics = objectsAt(key).clinics
  if (!clinics) return rows
  return [...rows.filter(([i]) => !clinics.some(([id]) => id === i)), ...clinics]
}
function contour(coords, x, z) {
  const ring = []
  for (let i = 0; i < coords.length; i += 2) {
    const p = new T.Vector2(x + coords[i] / 4, z + coords[i + 1] / 4)
    if (!ring.at(-1)?.equals(p)) ring.push(p)
  }
  if (ring[0]?.equals(ring.at(-1))) ring.pop()
  return ring
}
// Use the taller side of a common wall only. Quarter-metre integer coordinates
// make edge keys stable even at the edges of a 1 km cell.
export function sections(x, z, rows) {
  const edges = new Map(),
    tops = []
  for (const [h, outer, ...holes] of rows) {
    const ring = contour(outer, x, z)
    if (ring.length < 3) continue
    const inner = holes.map((r) => contour(r, x, z)).filter((r) => r.length >= 3)
    const tri = T.ShapeUtils.triangulateShape(ring, inner)
    if (!tri.length) continue
    const points = inner.length ? [ring, ...inner].flat() : ring
    tops.push({ h, tri, points })
    for (const side of [ring, ...inner]) {
      const reverse = T.ShapeUtils.isClockWise(side) === (side === ring)
      for (let i = 0; i < side.length; i++) {
        let a = side[i],
          b = side[(i + 1) % side.length]
        if (reverse) [a, b] = [b, a]
        const u = a.x + ',' + a.y,
          v = b.x + ',' + b.y
        const key = u < v ? u + ';' + v : v + ';' + u
        const prev = edges.get(key)
        if (!prev || h > prev.h) edges.set(key, { a, b, h, base: prev?.h || 0, outer: side === ring })
        else prev.base = h
      }
    }
  }
  return { tops, edges }
}
const ivory = 0xefe3cb,
  glass = 0x315367,
  steel = 0x394857
const accents = [0x597881, 0xe99a36, 0x378785, 0x395b78, 0x2ba6ba, 0x647787, 0xb05d43, 0x418299, 0xb04e35]
const tones = [0xd3c4b1, 0xb46e49, 0xd4bf99, 0xc0ad90, 0xe4ded2, 0xa4a8a2, 0xbc8065, 0xd6d2be, 0x99624e]
function facade(b, edge, kind, tint, industrial, old, levels, style) {
  const { a, c, h, base, l, angle } = edge
  const tall = h - base
  const box = (col, y, w, d, hgt, mat) => b.box(col, a, y, c, w, hgt, d, angle, mat)
  if (['outlet', 'retail', 'company'].includes(style) && !base && tall >= 3.3) {
    const f = local(b, a, 0, c, angle),
      outlet = style === 'outlet',
      office = style === 'company'
    const n = Math.max(1, Math.round(l / (outlet ? 7 : 12))),
      pitch = l / n
    box(office ? 0x3e6479 : tint, tall / 2, l + 0.09, 0.22, tall)
    box(0xe4e1d3, h - 0.21, l + 0.21, 0.65, 0.42)
    if (office) {
      for (let y = 3.8; y < h - 0.5; y += 3.8) box(0xa6c0c6, y, l + 0.15, 0.48, 0.42)
      for (let u = -l / 2; u < l / 2; u += 3.6) f(0xd3dad8, u, h / 2, 0, 0.17, h, 0.67)
    } else if (l > 2) {
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) * pitch - l / 2
        if (outlet)
          f(
            [0xb85d45, 0xf1d6a0, 0x80999a, 0xcba078, 0x948175][(i + Math.abs(Math.floor(a))) % 5],
            u,
            h / 2,
            0,
            pitch,
            h,
            0.32,
          )
        f(0x244458, u, 1.58, 0, pitch * 0.89, 2.77, 0.48)
        for (const v of [-0.43, -0.14, 0.14, 0.43]) f(0xeee9d9, u + pitch * v, 1.58, 0, 0.12, 2.84, 0.56)
        f(outlet && i % 2 ? 0xa73a30 : 0xf0e4c9, u, 3.07, 0, pitch * 0.93, 0.24, 1.65)
        if (h > 5.8) f(0x365564, u, 4.84, 0, pitch * 0.66, 1.3, 0.42)
        if (outlet) f(0xffefd7, u, h - 0.04, 0, pitch * 0.96, 0.56, 0.81)
      }
    }
    return
  }
  if (['cinema', 'arena', 'eemcinema'].includes(style)) {
    const arena = style === 'arena',
      eem = style === 'eemcinema'
    const panels = arena ? 0xb6bfc3 : eem ? 0x9a4935 : 0x414a58
    box(panels, base + tall * 0.5, l + 0.09, 0.22, tall)
    box(0x303b43, h - 0.23, l + 0.15, 0.34, 0.46)
    if (l > 3 && tall > 6) {
      box(0x345368, base + (arena ? tall * 0.54 : 2.55), l + 0.1, 0.33, arena ? 1.18 : 3.74)
      box(
        arena ? 0xe5e2dc : eem ? 0xc27b57 : 0xffba39,
        base + (arena ? tall * 0.54 + 0.73 : 4.65),
        l + 0.15,
        0.42,
        0.25,
      )
      for (let u = -l / 2 + 1; u < l / 2; u += arena ? 2.3 : 3.7)
        b.box(
          arena ? 0x838e96 : eem ? 0xb56343 : 0x566272,
          a + u * Math.cos(angle),
          base + tall * 0.5,
          c + u * Math.sin(angle),
          0.13,
          tall,
          0.29,
          angle,
        )
    }
    return
  }
  if (style === 'university' || style === 'hospital') {
    const clinic = style === 'hospital',
      panel = clinic ? 0xe4e5dc : [0xbb8562, 0xd1c4af, 0x718996][Math.round(h) % 3]
    const floors = Math.max(1, Math.round(tall / (clinic ? 4.05 : 3.85)))
    box(panel, base + tall * 0.5, l + 0.06, 0.22, tall)
    if (l > 1.3 && tall > 2.6) {
      for (let i = 0; i < floors; i++)
        box(
          clinic ? 0x567d8c : 0x365568,
          base + (tall * (i + 0.54)) / floors,
          l - 0.22,
          0.28,
          Math.min(2.4, (tall / floors) * 0.59),
        )
      for (let u = -l / 2 + 0.24; u < l / 2; u += clinic ? 4.4 : 3.65)
        b.box(
          panel,
          a + u * Math.cos(angle),
          base + tall * 0.5,
          c + u * Math.sin(angle),
          clinic ? 0.3 : 0.44,
          tall,
          0.38,
          angle,
        )
    }
    box(0x89969b, h - 0.14, l + 0.1, 0.35, 0.3)
    return
  }
  if (style) {
    const expo = style === 'expo',
      hotel = style === 'hotel' || style === 'okura',
      bank = style === 'rabo'
    const metal = bank ? 0xb7d2d3 : hotel ? 0xe3ded3 : 0x9eb7c0
    const glass = bank ? 0x75a8b5 : hotel ? 0x344c61 : [0x436a80, 0x457786, 0x576a7a][Math.round(h) % 3]
    box(expo ? 0xbec5c3 : glass, base + tall * 0.5, l + 0.08, 0.23, tall)
    box(expo ? 0xaa3e38 : bank && h >= 95 ? 0x364052 : metal, h - 0.41, l + 0.13, 0.34, 0.82)
    if (expo) {
      if (l > 5) box(0x406474, base + tall * 0.35, l - 0.38, 0.35, Math.min(4, tall * 0.38))
    } else {
      const floors = style === 'okura' && h >= 75 ? 22 : Math.round(tall / (hotel ? 3.45 : 3.85))
      for (let j = 1; j < floors; j++)
        box(metal, base + (tall * j) / floors, l + 0.12, 0.34, hotel ? 1.13 : bank ? 0.44 : 0.29)
      if (l > 5) {
        const ribs = Math.ceil(l / (hotel ? 5 : 7))
        for (let i = 0; i < ribs; i++) {
          const u = l * (i / ribs - 0.5)
          b.box(
            metal,
            a + Math.cos(angle) * u,
            base + tall / 2,
            c + Math.sin(angle) * u,
            hotel ? 0.53 : 0.17,
            tall,
            0.39,
            angle,
          )
        }
      }
    }
    return
  }
  const simple = industrial || kind === 5 || kind === 4
  const glazed = kind === 2
  const wall = simple || glazed || kind === 7 || l < 2.6 ? undefined : old ? historicMaterial : officeMaterial
  box(tint, base + tall / 2, l + 0.05, 0.17, tall, facadeLevels(wall, levels))
  if (l > 2) box(old ? ivory : steel, h + 0.06, l + 0.07, 0.25, 0.18)
  if (kind === 7 && l > 2.8 && tall >= 3) {
    // Hospital wings have long ribbon windows, also above the lower roofs.
    const count = Math.max(1, Math.round(tall / 3.95))
    for (let i = 0; i < count; i++) {
      const y = base + ((i + 0.53) * tall) / count
      box(
        i === 0 && !base ? 0x417383 : 0x48677a,
        y,
        l - 0.62,
        0.225,
        Math.min(2.1, (tall / count) * 0.52),
        windowGlass,
      )
      box(ivory, y - 1.08, l - 0.52, 0.31, 0.18)
    }
    for (let i = 3.45; i < l - 1; i += 3.45) {
      const off = i - l / 2
      b.box(
        0xc9c5b8,
        a + off * Math.cos(angle),
        base + tall * 0.5,
        c + off * Math.sin(angle),
        0.23,
        tall,
        0.29,
        angle,
      )
    }
    if (!base && l > 12) box(0x367787, h - 0.51, l, 0.32, 0.36)
    return
  }
  if (l < 6 || tall < 3 || base > 0) return
  if (kind === 5) {
    box(steel, h * 0.21, l, 0.21, 0.23)
    for (let i = 3; i < l; i += 5)
      b.box(
        steel,
        a + (i - l / 2) * Math.cos(angle),
        h * 0.5,
        c + (i - l / 2) * Math.sin(angle),
        0.14,
        h,
        0.26,
        angle,
      )
    return
  }
  if (simple) {
    box(
      kind === 4 ? 0x569eaa : glass,
      h * 0.73,
      l - 0.84,
      0.23,
      Math.min(h * 0.34, kind === 4 ? 4 : 1.75),
      windowGlass,
    )
    box(accents[kind], h * 0.5, l - 0.31, 0.29, 0.26)
  } else if (glazed) {
    box(glass, h * 0.48, l - 0.35, 0.25, h * 0.88, windowGlass)
    for (let j = 3.6; j < h - 0.6; j += 3.8) box(ivory, j, l, 0.39, 0.33)
  } else if (kind === 1 || kind === 7) {
    box(accents[kind], h - 0.55, l, 0.32, 0.45)
    box(steel, 0.35, l, 0.31, 0.64)
  }
  if (kind && l >= 9 && (kind === 2 || kind === 3 || kind === 4 || kind === 1)) {
    const n = Math.min(32, Math.round(l / (kind === 2 ? 2.95 : 5.7)))
    for (let i = 1; i < n; i++) {
      const off = l * (i / n - 0.5)
      b.box(
        kind === 2 ? 0xb77748 : ivory,
        a + off * Math.cos(angle),
        h * 0.5,
        c + off * Math.sin(angle),
        kind === 3 ? 0.64 : 0.29,
        h - 0.36,
        0.58,
        angle,
      )
    }
  }
}
function opening(b, wall, kind) {
  const { a, c, h, angle } = wall
  const tint = accents[kind]
  const put = (color, u, y, v, w, t, d) =>
    b.box(
      color,
      a + u * Math.cos(angle) + v * Math.sin(angle),
      y,
      c + u * Math.sin(angle) - v * Math.cos(angle),
      w,
      t,
      d,
      angle,
    )
  if (!kind) {
    b.add('entree', 0xffffff, a, 0.08, c, 1.14, 1, 1.14, angle + Math.PI, painted)
    return
  }
  const y = Math.min(h - 0.42, 3.8)
  put(steel, 0, y * 0.5, 0.21, 5.6, y, 0.47)
  for (const side of [-1, 1]) {
    put(0x87b8c2, side * 0.88, y * 0.41, 0.5, 1.58, y * 0.79, 0.12)
    put(ivory, side * 2.35, y * 0.5, 1.84, 0.22, y, 0.22)
  }
  put(tint, 0, y, 1, 6.7, 0.49, 2.4)
  put(0xbda993, 0, 0.115, 1.47, 6.9, 0.18, 2.87)
  if (kind === 7) {
    put(0x126b77, 0, y + 0.04, 2.1, 11.1, 0.65, 4.6)
    put(0x136b78, 0, y + 1.91, 0.4, 3.8, 3.25, 0.25)
    for (const side of [-1, 1]) put(ivory, side * 0.73, y + 1.92, 0.59, 0.33, 1.97, 0.16)
    put(ivory, 0, y + 1.92, 0.59, 1.7, 0.35, 0.16)
  }
  if (kind === 3) {
    put(0xa6a7a5, 3.8, 4, 1, 0.11, 8, 0.11)
    for (let i = -1; i <= 1; i++)
      put([0x29508e, 0xfffcf4, 0xb33533][i + 1], 4.69, 7.23 + i * 0.37, 1, 1.77, 0.37, 0.09)
  }
  if (kind === 1)
    for (let i = 0; i < 3; i++)
      put([0x248b90, tint, 0xba5344][i], -2 + i * 2, y - 0.51, 0.55, 1.86, 0.46, 0.17)
  if (kind === 4 || kind === 2)
    for (let i = -2; i <= 2; i++) put(ivory, i * 0.71, y + 0.08 * Math.sin(i * 1.6), 2.21, 0.59, 0.13, 0.12)
}
// Keep one roof buffer per city tile. Existing landmark models take precedence.
export function civicBuildings(rows, getTile, blocks, skip, traits = [], home = false) {
  const used = new Set(),
    meshes = new Map()
  for (const [i, x, z, tag, parts] of rows) {
    if (skip.has(i) || !blocks[i]) continue
    const info = traits[i] || {}
    if (tag !== 7 && (info.home || [8, 13, 15, 17].includes(info.kind))) continue
    const { tops, edges } = sections(x, z, parts)
    if (!tops.length) continue
    const kind = tag || { 5: 7, 6: 1, 7: 5, 9: 6 }[info.kind] || 0
    const industrial = !kind && (info.kind === 1 || info.kind === 12)
    const old = info.historic || info.old
    const tint = old
      ? [0x934e3d, 0xc27a54, 0x8e5c4d][i % 3]
      : kind
        ? tones[kind]
        : industrial
          ? 0x929e9f
          : [0xae7056, 0xc39265, 0xd0bda5, 0xb8896a, 0xa7836d, 0xb09e88][i % 6]
    const t = getTile(x, z),
      b = t.basic
    used.add(i)
    if (!meshes.has(t)) meshes.set(t, { xyz: [], col: [] })
    const { xyz, col } = meshes.get(t)
    const topHeight = Math.max(...parts.map((p) => p[0]))
    let main, sky
    for (const { a, b: end, h, base, outer } of edges.values()) {
      const l = a.distanceTo(end)
      if (l < 0.12 || h <= base) continue
      const w = {
        a: (a.x + end.x) / 2,
        c: (a.y + end.y) / 2,
        h,
        base,
        l,
        angle: Math.atan2(end.y - a.y, end.x - a.x),
      }
      facade(b, w, kind, tint, industrial, old, !base && h === topHeight ? info.levels : 0, info.style)
      if (!base && outer && l > 7 && h >= 3.3 && (!main || l > main.l)) main = w
      if (home) t.far.box(tint, w.a, h / 2, w.c, l, h, 0.3, w.angle)
    }
    for (const { h, tri, points } of tops) {
      const color = new T.Color(
        info.style === 'expo'
          ? 0xbcc4c3
          : old
            ? 0x555362
            : industrial
              ? 0x9ca5a3
              : kind === 4
                ? 0x6a8e9b
                : 0x68737c,
      ).multiplyScalar(0.84 + 0.04 * (h % 7))
      for (const f of tri) {
        for (const j of [f[2], f[1], f[0]]) {
          const p = points[j]
          xyz.push(p.x, h + 0.05, p.y)
          col.push(color.r, color.g, color.b)
        }
        const [u, v, w] = f.map((n) => points[n])
        const a = v.distanceTo(w),
          d = w.distanceTo(u),
          c = u.distanceTo(v),
          sum = a + d + c
        const radius = Math.abs((v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x)) / sum
        if (radius > 3.1 && (!sky || radius > sky.radius))
          sky = { x: (a * u.x + d * v.x + c * w.x) / sum, z: (a * u.y + d * v.y + c * w.y) / sum, radius, h }
      }
    }
    if (main && ['cinema', 'arena', 'eemcinema', 'hospital', 'university'].includes(info.style)) {
      const { a, c, angle, l, h } = main
      const length = Math.min(19, l * 0.78)
      const clinic = info.style === 'hospital',
        campus = info.style === 'university'
      const accent = clinic ? 0x218d9b : campus ? 0x416998 : 0xf8b530
      const at = (color, u, y, w, h, d) =>
        b.box(color, a + Math.cos(angle) * u, y, c + Math.sin(angle) * u, w, h, d, angle)
      at(0x365064, 0, 2, length, 4, 0.65)
      at(accent, 0, 4.18, length + 0.6, 0.43, 4.9)
      for (let j = -2; j <= 2; j++) at(0xa6cfce, j * length * 0.18, 1.58, length * 0.155, 3.15, 0.82)
      if (clinic && h > 8) {
        at(0xffffff, 0, 6.6, 3.1, 3.1, 0.54)
        at(accent, 0, 6.6, 2.4, 0.74, 0.62)
        at(accent, 0, 6.6, 0.74, 2.4, 0.62)
      } else if (!campus && h > 7) {
        for (let j = -3; j <= 3; j++) at(0xffdf8e, j * length * 0.14, 4.22, 0.33, 0.2, 5.01)
        for (let j = -1; j <= 1; j++)
          at([0xb43b32, 0xd69537, 0x48839c][j + 1], j * 3.1, 6.35, 2.08, 3.1, 0.63)
      }
    } else if (main && industrial) {
      const { a, c, angle, l, h } = main
      const n = Math.min(9, Math.ceil(l / 14)),
        height = Math.min(4.5, h * 0.64)
      for (let k = 0; k < n; k++) {
        const t = ((k - (n - 1) / 2) * l) / n
        b.box(steel, a + t * Math.cos(angle), height / 2, c + t * Math.sin(angle), 4.3, height, 0.38, angle)
        b.box(
          0x6d7f89,
          a + t * Math.cos(angle),
          height / 2,
          c + t * Math.sin(angle),
          3.88,
          height - 0.38,
          0.45,
          angle,
        )
      }
    } else if (main && !shopAt(getTile(main.a, main.c), main.a, main.c)) opening(b, main, kind)
    if (sky) {
      const { x: u, z: v, radius: r, h } = sky,
        angle = main?.angle || 0
      const span = Math.min(17, r * 1.36)
      if (info.style === 'expo') {
        // Separate shallow hall roofs inside the surveyed outline.
        const ring = contour(parts[0][1], x, z).map((q) => [q.x, q.y])
        const point = (a, b) => [
          x + a * Math.cos(angle) - b * Math.sin(angle),
          z + a * Math.sin(angle) + b * Math.cos(angle),
        ]
        for (let i = -5; i <= 5; i++)
          for (let j = -4; j <= 4; j++) {
            const dx = i * 46,
              dz = j * 80
            if (![-23, 0, 23].every((a) => [-40, 0, 40].every((v) => inside(...point(dx + a, dz + v), ring))))
              continue
            const [cx, cz] = point(dx, dz)
            b.box(0x959fa5, cx, h + 0.48, cz, 44, 1, 77, angle)
            for (const k of [-12, 0, 12]) {
              const [px, pz] = point(dx + k, dz)
              b.box(0x688899, px, h + 1.23, pz, 3.8, 0.56, 56, angle)
            }
          }

        if (r < 30)
          for (let j = -3; j <= 3; j++) {
            const offset = j * r * 0.19
            b.box(
              0x7797a7,
              u - Math.sin(angle) * offset,
              h + 0.4,
              v + Math.cos(angle) * offset,
              r * 1.35,
              0.8,
              r * 0.076,
              angle,
            )
          }
      } else if (kind === 2 || kind === 4 || kind === 5) {
        b.box(steel, u, h + 0.26, v, span + 0.4, 0.36, span * 0.64, angle)
        b.add('roof', 0x86b9c9, u, h + 0.92, v, span, 1.5, span * 0.62, angle)
      } else if (kind === 1) {
        b.box(0x264456, u, h + 0.33, v, span, 0.36, span * 0.8, angle)
        for (let j = -2; j <= 2; j++)
          b.box(
            0x597e96,
            u + j * span * 0.19 * Math.cos(angle),
            h + 0.55,
            v + j * span * 0.19 * Math.sin(angle),
            span * 0.17,
            0.09,
            span * 0.73,
            angle,
          )
      } else {
        b.box(0xa8aba5, u, h + 0.67, v, Math.min(5, r), 1.25, Math.min(4, r * 0.75), angle)
        b.box(0xd2d3cc, u, h + 1.34, v, Math.min(5, r) + 0.13, 0.14, Math.min(4, r * 0.75) + 0.13, angle)
      }
    }
  }
  for (const [tile, { xyz, col }] of meshes) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
    geo.computeVertexNormals()
    const roof = new T.Mesh(
      geo,
      landscapeMaterial(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), false, 'roof'),
    )
    roof.receiveShadow = true
    roof.castShadow = true
    tile.group.add(roof)
    if (home) tile.low.add(roof.clone())
  }
  return used
}
