import reserve from '../data/speelruimte.json' with { type: 'json' }
import { ballpark, pitchOrigin } from './honkbal.js'
import { climateUniforms } from './weer.js'
import { skatePark } from './skate.js'
import * as T from 'three'
import { Batch, TAU } from './geometry.js'
import { elevationAt } from './relief.js'
import { local } from './figures.js'
import { match } from './matches.js'

// Manufactured green surfaces keep their colour even during blossom.
// Snow still settles on the playing surface and the boules hall roof.
export const syntheticSurface = new T.MeshLambertMaterial()
syntheticSurface.onBeforeCompile = (shader) => {
  shader.uniforms.airState = climateUniforms.airState
  shader.fragmentShader =
    'uniform vec4 airState;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.88,.95),.945*airState.x);',
    )
}

// Uniform turf. Avoid the tree shader that gives grass pink blossom or mottled autumn foliage.
export const turf = new T.MeshLambertMaterial()
turf.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, climateUniforms)
  shader.fragmentShader =
    'uniform vec4 jaar,airState;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
 #include <color_fragment>
 diffuseColor.rgb=mix(vec3(.067,.325,.075),vec3(.155,.46,.085),jaar.y);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.142,.313,.066),jaar.w);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.88,.95),.945*airState.x);
 `,
    )
}
// Pitch, markings and goalposts share one level even on a sloping terrain tile.
const masks = new Map()
export function keepClear(x, z) {
  const key = Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
  if (!reserve[key]) return false
  if (!masks.has(key)) {
    const rows = reserve[key]
    const pitches = pitchMask(rows.filter((r) => r[3] > 0).map((r) => [null, ...r]))
    const play = rows.filter((r) => !r[3])
    masks.set(
      key,
      (u, v) => pitches(u, v, 4) || play.some(([a, b, d]) => (u - a) ** 2 + (v - b) ** 2 < (d / 2 + 6) ** 2),
    )
  }
  return masks.get(key)(x, z)
}
export function playground(x, z, areas) {
  return areas.some(
    ([, u, v, , r]) =>
      Math.abs(x - u) < 32 &&
      Math.abs(z - v) < 32 &&
      Math.hypot(u - x, v - z) < Math.max(7.5, Math.min(17, r || 5) + 8.8),
  )
}
export function pitchMask(fields) {
  const boxes = fields.map(([, x, z, l, w, a]) => [x, z, l / 2 + 2, w / 2 + 2, Math.cos(a), Math.sin(a)])
  return (x, z, margin = 0) =>
    boxes.some(
      ([u, v, l, w, c, s]) =>
        Math.abs(x - u) < l + w + margin &&
        Math.abs(z - v) < l + w + margin &&
        Math.abs((x - u) * c + (z - v) * s) < l + margin &&
        Math.abs((z - v) * c - (x - u) * s) < w + margin,
    )
}
export function finishPitch(batch, scene, x, z) {
  const group = new T.Group()
  batch.finish(group, false)
  group.position.y = elevationAt(x, z)
  for (const mesh of group.children) mesh.userData.raised = true
  scene.add(group)
}
export function specialField(field, part, wildlife) {
  const [k, x, z, L, W, a, active] = field
  const b = new Batch(),
    f = local(b, x, 0.21, z, a),
    white = 0xfffae6,
    clay = 0xc97248
  const line = (u, v, U, V, width = 0.19, col = white, y = 0.048) =>
    f(
      col,
      (u + U) / 2,
      y,
      (v + V) / 2,
      Math.hypot(U - u, V - v) + width * 0.25,
      0.023,
      width,
      Math.atan2(V - v, U - u),
    )
  const base = (col) =>
    col === 0x589853 ? b.box(col, x, 0.146, z, L, 0.108, W, a, turf) : f(col, 0, -0.064, 0, L, 0.108, W)
  if (k === 'baseball' || k === 'softball') {
    ballpark(b, f, line, field, turf)
  } else if (k === 'athletics') {
    for (let i = 0; i < 80; i++) {
      const p = (j, r) => [(L / 2 - r) * Math.cos((TAU * j) / 80), (W / 2 - r) * Math.sin((TAU * j) / 80)]
      line(...p(i, 3.8), ...p(i + 1, 3.8), 7.6, clay, -0.016)
      for (let j = 0; j <= 6; j++) line(...p(i, j * 1.24), ...p(i + 1, j * 1.24), 0.135)
    }
  } else if (k === 'cricket') {
    const d = Math.min(L * 0.21, 10.06)
    f(0xdfc587, 0, -0.04, 0, 2 * d + 2, 0.093, 3.45)
    for (const sign of [-1, 1]) {
      for (const v of [-0.114, 0, 0.114]) f(0xe4c690, sign * d, 0.39, v, 0.067, 0.78, 0.062)
      f(white, sign * d, 0.8, 0, 0.07, 0.07, 0.34)
      for (const dx of [0, 1.22]) line(sign * (d - dx), -1.6, sign * (d - dx), 1.6, 0.083)
    }
  } else if (k === 'table_tennis') {
    f(0x266186, 0, 0.73, 0, 2.74, 0.092, 1.525)
    for (const h of [-1, 1]) f(0x45535d, h, 0.34, 0, 0.13, 0.68, 1.35)
    f(white, 0, 0.86, 0, 0.044, 0.16, 1.56)
    f(white, 0, 0.782, 0, 2.74, 0.017, 0.024)
  } else if (k === 'boules') {
    base(0xddc995)
    for (const h of [-1, 1]) {
      f(0x8c643c, 0, 0.044, h * W * 0.49, L, 0.15, 0.13)
      f(0x8c643c, h * L * 0.493, 0.044, 0, 0.13, 0.15, W)
    }
    for (let i = 0; i < 5; i++)
      f(
        i ? 0x72808b : 0xf31c22,
        L * 0.27 + Math.sin(i) * 0.45,
        0.08,
        Math.cos(i * 4) * 0.35,
        0.17,
        0.17,
        0.17,
        0,
        0,
        'ball',
      )
  } else if (k === 'skateboard') {
    base(0xb7bdbe)
    skatePark(f, L, W)
  } else {
    const hand = k === 'handball'
    base(hand ? 0x418fa2 : 0x589853)
    const l = L * 0.47,
      w = W * 0.46
    line(0, -w, 0, w)
    for (const h of [-1, 1]) {
      line(-l, h * w, l, h * w)
      line(h * l, -w, h * l, w)
      if (hand) handGoal(f, h, l, w)
      else rugbyGoal(f, h, l, w, k === 'american_football')
    }
  }
  // Both infields share a level playing surface, even on a sloping terrain cell.
  const [baseX, baseZ] = pitchOrigin(field)
  finishPitch(b, part(x, z).group, baseX, baseZ)
  if (active) wildlife.push(match(field))
}
export function rugbyGoal(f, h, l, w, american = false) {
  for (const sign of [-1, 1]) f(0xfffaf3, h * l * 0.87, 4, sign * 2.8, 0.15, 8, 0.15)
  f(0xfffaf3, h * l * 0.87, 3, 0, 0.15, 0.15, 5.75)
  for (const m of american ? Array.from({ length: 10 }, (_, i) => (i + 1) * 0.087) : [0.18, 0.49, 0.87])
    f(0xfffaf3, h * l * m, 0.024, 0, 0.2, 0.03, w * 2)
}
export function goalNet(f, sign, l, half, height, depth, hockey = false) {
  const count = Math.ceil((half * 2) / 0.245),
    steps = Math.ceil(height / 0.22),
    threads = Math.ceil(depth / 0.22)
  const col = hockey ? 0x344c50 : 0xf0f6ee
  const mesh = (u, y, v, w, h, d) => f(col, sign * (l + u), y, v, w, h, d)
  for (let i = 0; i <= count; i++) {
    const v = half * ((2 * i) / count - 1)
    mesh(depth, height / 2, v, 0.024, height, 0.024)
    mesh(depth / 2, height, v, depth, 0.024, 0.024)
  }
  for (let i = 0; i <= steps; i++) {
    const y = (height * i) / steps
    mesh(depth, y, 0, 0.024, 0.024, half * 2)
    for (const s of [-1, 1]) mesh(depth / 2, y, s * half, depth, 0.024, 0.024)
  }
  for (let i = 1; i <= threads; i++) {
    const u = (depth * i) / threads
    mesh(u, height, 0, 0.024, 0.024, half * 2)
    for (const s of [-1, 1]) mesh(u, height / 2, s * half, 0.024, height, 0.024)
  }
  if (hockey) {
    mesh(depth, 0.23, 0, 0.095, 0.46, half * 2)
    for (const s of [-1, 1]) mesh(depth / 2, 0.23, s * half, depth, 0.46, 0.095)
  }
}
export function handGoal(f, h, l, w) {
  goalNet(f, h, l, 1.5, 2, 1.04)
  const scale = Math.min(1, l / 18, w / 9)
  const paint = (i) => (i % 2 ? 0xe43721 : 0xfffbee)
  for (let i = 0; i < 15; i++) f(paint(i), h * l, 2, (i - 7) * 0.2, 0.12, 0.12, 0.202)
  for (const sign of [-1, 1])
    for (let i = 0; i < 10; i++) f(paint(i), h * l, 0.1 + i * 0.2, sign * 1.5, 0.12, 0.2, 0.12)
  for (const r of [6, 9]) {
    for (let i = -24; i <= 24; i += r === 6 ? 1 : 2) {
      const a = (i * Math.asin(Math.min(1, w / (r * scale)))) / 24
      f(
        0xfffce9,
        h * (l - r * scale * Math.cos(a)),
        0.03,
        r * scale * Math.sin(a),
        0.134,
        0.028,
        r * scale * 0.069,
        -h * a,
      )
    }
  }
  f(0xffffff, h * (l - 7 * scale), 0.026, 0, 0.113, 0.025, 1)
}
