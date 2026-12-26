import { sunflowerField } from './fields.js'
import { bulb } from './kerst.js'
import { waterwaysAt } from './flotilla.js'
import { colors, local } from './figures.js'
const tau = 2 * Math.PI
const red = 0xbe273b,
  cream = 0xffefcf,
  blue = 0x275487,
  orange = 0xff7615,
  timber = 0x995329
function flag(o, x, z) {
  const { pole, f, c, t } = o
  pole(0xfaf5e9, x, 3, z, 0.093, 6)
  for (let i = 0; i < 10; i++) {
    const w = Math.sin(t * (3 + c.wind.length() * 4) - i * 0.78) * 0.034 * i
    for (const [j, col] of [red, cream, blue].entries())
      f(col, x + 0.11 + i * 0.201, 5.75 - j * 0.4, z + w, 0.235, 0.405, 0.04)
  }
}
function stall(o, x, z, i, christmas) {
  const { actor, f, shape, ball, b, xyz } = o
  const cloth = [red, 0x327668, orange, blue][i % 4]
  f(timber, x, 0.54, z, 3.54, 1.05, 1.96)
  for (const s of [-1, 1]) f(timber, x + s * 1.67, 1.69, z, 0.13, 1.95, 1.89)
  f(timber, x, 1.58, z - 0.87, 3.46, 1.39, 0.14)
  f(0xe3aa6b, x, 1.06, z + 0.86, 3.72, 0.13, 0.61)
  for (let j = -4; j <= 4; j++) {
    shape(
      'roof',
      christmas ? 0xf9fcf6 : j % 2 ? cloth : cream,
      x + j * 0.42,
      2.4,
      z,
      2.61,
      0.75,
      0.43,
      Math.PI / 2,
    )
    f(christmas ? 0x205444 : cloth, x + j * 0.42, 2.35, z + 1.26, 0.43, 0.16, 0.12)
    if (christmas) bulb(b, ...xyz(x + j * 0.42, 2.24, z + 1.3), 0xffcf70, 0.119)
    if (Math.abs(j) < 4) ball(colors[(j + 4 + i) % 8], x + j * 0.39, 1.24, z + 0.93, 0.29)
  }
  actor(x, 0.09, z, i, Math.PI / 2)
  actor(x + 0.52, 0, z + 2.25, i + 3, -Math.PI / 2)
}
function festiveTree(o) {
  const { b, xyz, pole, shape, ball } = o
  pole(timber, 0, 1.3, 1, 0.46, 2.6)
  for (let h = 0; h < 5; h++) {
    const rad = 2.86 - h * 0.46,
      y = 1 + h * 1.27
    shape('pine', h % 2 ? 0x174c3d : 0x206249, 0, y + 1.65, 1, rad * 2, 3.3, rad * 2)
    for (let i = 0; i < 26; i++) {
      const a = (tau * i) / 26,
        d = rad * (1.09 - 0.13 * Math.sin(3 * a) ** 2)
      const x = d * Math.cos(a),
        z = 1 + d * Math.sin(a),
        v = y + 0.05 + 0.33 * Math.sin(3 * a) ** 2
      bulb(b, ...xyz(x, v, z), i % 4 ? 0xffdc87 : 0xff8167, 0.17)
      if (i % 3 === 0) ball(i % 2 ? red : 0xffb620, x, v - 0.21, z, 0.28)
    }
  }
  for (let i = 0; i < 10; i++)
    bulb(
      b,
      ...xyz(
        Math.cos((i * tau) / 10) * (i % 2 ? 0.28 : 0.65),
        9.84 + Math.sin((i * tau) / 10) * (i % 2 ? 0.28 : 0.65),
        1,
      ),
      0xffcb49,
      0.32,
    )
}
function stage(o, radius) {
  const { t, f, pole, actor, b, xyz, r } = o
  const z = 2 - radius
  o.c.listen?.('festival', ...xyz(0, 2, z))
  f(0x293345, 0, 0.49, z, 8.34, 0.97, 3.4)
  f(0x182439, 0, 2.5, z - 1.6, 8.3, 3.6, 0.15)
  f(0x323d53, 0, 4.43, z, 8.6, 0.29, 3.91)
  for (const s of [-1, 1]) {
    f(0x151d27, s * 3.47, 1.82, z + 0.94, 1.02, 1.71, 0.89)
    pole(0x687781, s * 3.98, 2.5, z + 1.54, 0.12, 4)
    for (let i = 0; i < 2; i++)
      pole(0x47535f, s * 3.47, 1.45 + i * 0.79, z + 1.4, 0.62, 0.053, 0.62, 1.57, 1.57)
  }
  for (let j = -4; j <= 4; j++)
    bulb(b, ...xyz(j * 0.79, 4.16, z + 1.74), colors[(j + 4 + Math.floor(t * 2)) % 8], 0.32)
  for (let j = -1; j <= 1; j++) {
    actor(j * 1.91, 1 + 0.12 * Math.sin(5 * t + j), z, j + 3, Math.PI / 2, false, 1, j === 0)
    if (j) f(0xe38038, j * 1.91, 2.1, z + 0.3, 1.02, 0.37, 0.14, 0, 0.42 * j)
  }
  for (let i = 0; i < Math.min(49, radius * 4); i++) {
    const q = t * (3 + r()) + i
    actor(
      ((i % 7) - 3) * 1.24 + 0.19 * Math.cos(q) + r() * 0.66,
      Math.abs(Math.sin(q)) * 0.26,
      z + 3.4 + Math.floor(i / 7) * 1.31 + r() * 0.78,
      i,
      -1.57,
      false,
      0.82 + r() * 0.3,
      i % 3 !== 0,
    )
  }
}
export function feestplein(o) {
  const { c, p, actor, f, shape, ball, r, pole, t } = o
  const R = Math.max(5, Math.min(12, p.w - 0.6)),
    day = c.event
  if (day === 'Bloemencorso' || day === 'Jaarwisseling') return
  if (day === 'Koningsdag' || day === 'Bevrijdingsdag' || day === 'Zomerfestival') {
    flag(o, -R * 0.67, 0)
    flag(o, R * 0.67, 0)
  }
  if (day === 'Koningsdag') {
    for (let i = -12; i <= 12; i++) {
      const x = i * R * 0.055,
        y = 5.56 - 1.05 * (1 - (i / 12) ** 2)
      f(0x86552e, x, y, 0, R * 0.06, 0.035, 0.035, 0, i * 0.022)
      shape(
        'cap',
        i % 3 ? orange : [red, cream, blue][((i + 12) / 3) % 3],
        x,
        y - 0.27,
        0.06 * Math.sin(t * 5 + i),
        0.43,
        0.56,
        0.05,
        0,
        Math.PI,
      )
    }
    for (const s of [-1, 1])
      for (let i = -1; i <= 1; i++) {
        const x = i * R * 0.51,
          z = R * 0.36 * s
        f(i === 0 ? red : orange, x, 0.042, z, 2.8, 0.048, 1.77)
        for (let j = 0; j < 13; j++)
          f(colors[j % 8], x + r() * 2.2 - 1.1, 0.146, z + r() * 1.35 - 0.68, 0.29, 0.17, 0.22, r() * 6)
        actor(x, 0.48, z + 1.11 * s, i + 2, -s * 1.57, true, 0.78)
        actor(x + 0.8, 0, z - 1.71 * s, i + 4, s * 1.57)
      }
  } else if (day === 'Kerstmarkt') {
    festiveTree(o)
    if (R > 7) for (let i = -1; i <= 1; i++) stall(o, i * 4.18, -R * 0.67, i + 1, true)
    else stall(o, 0, -3.35, 1, true)
    if (R >= 10) for (const s of [-1, 1]) stall(o, 6.6 * s, 2, s + 3, true)
  } else if (day === 'Sinterklaas') {
    pole(red, 0, 0.77, 0, 0.98, 1.42)
    f(cream, 0, 1.44, 0.36, 0.53, 1.1, 0.22)
    ball(0xf1ad78, 0, 1.89, 0, 0.54)
    ball(0xfffaf1, 0, 1.68, 0.22, 0.46, 0.58, 0.31)
    shape('cap', red, 0, 2.45, 0, 0.79, 0.92, 0.62)
    f(0xffd24b, 0, 2.26, 0.32, 0.053, 0.48, 0.067)
    f(0xffd24b, 0, 2.28, 0.32, 0.32, 0.059, 0.067)
    pole(0xf3b932, 0.76, 1.29, 0, 0.058, 2.58)
    for (let j = 0; j < 13; j++)
      ball(0xffc333, 0.55 + Math.cos(j * 0.41) * 0.21, 2.58 + Math.sin(j * 0.41) * 0.21, 0, 0.102)
    for (let i = 0; i < 11; i++) {
      const a = (3.14 * i) / 10
      actor(Math.cos(a) * 3.54, 0, Math.sin(a) * 3.54, i, a + Math.PI, false, i % 3 ? 0.63 : 1)
      f(colors[i % 8], Math.cos(a) * 1.87, 0.17, Math.sin(a) * 1.87, 0.46, 0.34, 0.45)
      f(cream, Math.cos(a) * 1.87, 0.18, Math.sin(a) * 1.87, 0.085, 0.38, 0.48)
    }
  } else {
    stage(o, R)
    if (R >= 9) for (let i = -1; i <= 1; i++) stall(o, i * 4, R * 0.55, i + 1, false)
  }
}
export function iceCart(o) {
  const { f, pole, shape, actor, ball } = o
  f(0x20b2b2, 0, 0.69, 0, 1.77, 0.89, 1.05)
  f(cream, 0, 1.17, 0, 1.89, 0.12, 1.14)
  pole(0xae7447, 0, 1.76, 0, 0.071, 1.83)
  shape('pine', red, 0, 2.56, 0, 3.27, 0.68, 3.27)
  for (let i = 0; i < 10; i++)
    ball(
      i % 2 ? cream : red,
      1.32 * Math.cos((i * tau) / 10),
      2.22,
      1.32 * Math.sin((i * tau) / 10),
      0.88,
      0.18,
      0.84,
    )
  for (const s of [-1, 1]) pole(0x263645, 0, 0.34, s * 0.55, 0.66, 0.16, 0.66, Math.PI / 2, Math.PI / 2)
  for (let i = -2; i <= 2; i++)
    ball([0xd17955, cream, 0xf58d93, 0x8bcf8d, 0xf9a128][i + 2], i * 0.31, 1.26, 0.25, 0.28)
  actor(0.27, 0, -1, 1, 1.57)
  actor(-0.68, 0, 1.08, 4, -1.57, false, 0.74)
  actor(0.16, 0, 1.78, 3, -1.57)
}
export function waterleven(o) {
  const { c, p, t, actor, ball, pole, f, shape } = o
  const d = Math.min(9, p.w * 0.55),
    q = t * 0.32 + p.id
  if (c.spring) {
    for (let i = 0; i < 6; i++) {
      const a = q - (i * 0.66) / d,
        u = d * Math.cos(a),
        w = d * Math.sin(a),
        s = i ? 0.48 : 1
      ball(i ? 0xffd358 : 0x926b41, u, 0.12 * s, w, 0.6 * s, 0.34 * s, 0.6 * s)
      ball(
        i ? 0xffe379 : 0x1d6653,
        u - 0.27 * s * Math.sin(a),
        0.34 * s,
        w + 0.27 * s * Math.cos(a),
        0.32 * s,
      )
      ball(orange, u - 0.42 * s * Math.sin(a), 0.32 * s, w + 0.42 * s * Math.cos(a), 0.176 * s)
    }
  } else if (c.summer && c.people && p.w >= 6) {
    const u = (p.w - 2) * 0.7 * Math.sin(q * 0.44),
      sign = Math.cos(q * 0.44) > 0 ? 1 : -1
    const navigable = waterwaysAt(Math.floor(p.x / 1000) + ',' + Math.floor(p.z / 1000))?.find(
      ([x, z, len]) => Math.hypot(x - p.x, z - p.z) < len + 35,
    )
    if (p.w > 11 && p.id % 3 === 0 && navigable && !navigable[4]) {
      ball(cream, u, 0.29, 0, 4.46, 0.78, 1.54)
      pole(0x8d8982, u, 3.11, 0, 0.087, 5.86)
      for (let i = 0; i < 20; i++) {
        const w = 2 - i * 0.095
        f(i < 3 ? blue : cream, u - sign * w * 0.51, 1.02 + i * 0.23, 0, w, 0.235, 0.07)
      }
      actor(u - 0.9 * sign, 0.68, 0.39, 3, sign < 0 ? Math.PI : 0, true)
    } else if (p.id % 2 && navigable) {
      ball(0x11acb4, u, 0.067, 0, 3.53, 0.217, 0.85)
      actor(u, 0.18, 0, 5, sign < 0 ? Math.PI : 0)
      const a = Math.sin(q * 5) * 0.49
      f(0x272d43, u, 0.93, 0.58, 2.54, 0.065, 0.066, 0, 1.57 + a)
      f(orange, u + Math.sin(a), 0.03, 0.58, 0.32, 0.52, 0.08, 0, a)
    } else {
      ball(0xb8754f, u, 0.105, 0, 0.46, 0.49, 0.43)
      ball(blue, u, 0.26, 0, 0.46, 0.24, 0.46)
      for (const s of [-1, 1]) {
        const a = t * 3.41 + s * 1.57
        f(0xeabb89, u + Math.cos(a) * 0.3, 0.19 * Math.sin(a), s * 0.32, 0.75, 0.141, 0.15, 0, a)
        ball(0xd0f2f6, u - sign * 0.81, 0.095, s * 0.23, 0.45, 0.11, 0.21)
      }
    }
  }
}
export function ballon({ b, p, xyz, t, actor }) {
  const u = ((p.id + t * 2) % 280) - 140,
    v = 65 + (p.id % 34) + 5 * Math.sin(t * 0.1)
  const f = local(b, ...xyz(u, v, 0), p.a)
  f(timber, 0, 0, 0, 2.4, 1.36, 2)
  actor(u, v + 0.53, 0, 2)
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16
    f(i % 2 ? cream : colors[p.id % 8], 4.6 * Math.cos(a), 14, 4.6 * Math.sin(a), 6, 17, 3.26, a, 0, 'ball')
    if (i % 4 === 0) f(0x564f42, Math.cos(a), 4, Math.sin(a), 0.062, 8, 0.066)
  }
  f(orange, 0, 5, 0, 2, 3, 2, 0, 0, 'pine')
}
export function akker(o) {
  const { p, f, ball, c, r, pole, t, b, xyz } = o
  if (c.winter || !p.kind || p.kind === 6) return
  if (c.summer && sunflowerField(p.kind, p.x, p.z)) return
  if (c.summer && p.id % 3 === 1 && p.kind !== 2) {
    pole(0x576a75, 0, 1.31, 0, 0.12, 2.6)
    for (let i = 0; i < 52; i++) {
      const q = i / 52,
        a = t * 1.45 - q * 2,
        d = q * p.w * 0.76
      ball(0xb9e8ff, d * Math.cos(a), 2.67 + q * (6 - 8.6 * q), d * Math.sin(a), 0.187)
    }
    return
  }
  if (c.summer && p.kind === 2) {
    for (let i = 0; i < 7; i++)
      pole(0xeaca6d, (r() - 0.5) * p.w, 1, 4 + r() * 2, 1.84, 2, 1.84, 0, Math.PI / 2)
  }
  if (c.autumn && p.kind !== 4 && p.id % 3 === 0) {
    for (let i = 0; i < 21; i++) {
      const u = (i % 7) - 3,
        w = Math.floor(i / 7),
        s = 0.37 + r() * 0.51
      ball(i % 3 ? orange : 0xed9b28, u, s * 0.36, w, s, s * 0.8, s)
      pole(0x44682d, u, s * 0.81, w, 0.082, 0.17)
    }
    return
  }
  const harvest = c.summer || (c.autumn && p.kind !== 4)
  const q = (t * 0.059 + p.id) % tau,
    sign = Math.cos(q) > 0 ? 1 : -1,
    x = Math.min(p.w - 7, 20) * Math.sin(q)
  const tool = local(b, ...xyz(x, 0, 0), p.a + (sign < 0 ? Math.PI : 0))
  const col = harvest ? 0xe9a122 : p.id % 2 ? 0xbf3528 : 0x2d844c
  tool(col, 0, 1, 0, 4, 1.34, 2)
  tool(0x3a5761, harvest ? 1 : -0.59, 2.26, 0, 1.69, 1.52, 1.89)
  tool(0xf4eee3, harvest ? 1 : -0.59, 3.1, 0, 1.91, 0.177, 2.21)
  tool(orange, -0.04, 3.34, 0.6, 0.23, 0.33, 0.23)
  tool(0x242f31, 0.46, 2.38, -0.75, 0.12, 1.63, 0.127)
  for (const s of [-1, 1]) {
    tool(cream, 2.03, 1.29, s * 0.69, 0.096, 0.21, 0.33)
    tool(col, harvest ? 0.24 : -1.35, 2.31, s * 0.94, 0.104, 1.53, 0.1)
    tool(col, harvest ? 1.77 : 0.18, 2.31, s * 0.94, 0.104, 1.53, 0.1)
  }
  for (const s of [-1, 1]) {
    for (const u of [-1.21, 1.21]) {
      const size = u < 0 ? 1.82 : 1.32
      tool(0x253339, u, size / 2, s * 1.09, size, 0.49, size, 1.57, 1.57, 'pillar')
      tool(0xf5c03a, u, size / 2, s * 1.32, size * 0.48, 0.12, size * 0.48, 1.57, 1.57, 'pillar')
    }
  }
  if (harvest) {
    tool(col, -1.4, 2.03, 0, 2.37, 1.86, 2.6)
    tool(0x414742, 2.9, 0.71, 0, 1.27, 5.88, 1.27, 1.57, 1.57, 'pillar')
    for (let i = 0; i < 6; i++)
      tool(col, 2.9 + Math.cos(t * 3 + i) * 0.64, 0.71 + Math.sin(t * 3 + i) * 0.64, 0, 0.08, 0.08, 5.98)
  } else if (c.autumn) {
    tool(0x346f37, -4.41, 1.27, 0, 4.65, 1.55, 2.54)
    for (let i = 0; i < 34; i++)
      tool(0x9d6943, -6.25 + r() * 3.82, 2.14, r() * 1.91 - 0.95, 0.64, 0.59, 0.54, 0, 0, 'ball')
    for (const s of [-1, 1]) tool(0x282e2e, -4.56, 0.54, s * 1.27, 1.11, 0.25, 1.11, 1.57, 1.57, 'pillar')
  } else {
    const potato = p.kind === 3
    tool(red, -2.62, 0.68, 0, 1.31, 0.29, 4.56)
    if (potato || p.id % 2) tool(0xe29220, -2.82, 1.32, 0, 1.28, 1.18, 3.07)
    for (let i = -3; i <= 3; i++) {
      tool(0x57595a, -3, 0.39, i * 0.67, 0.85, 0.67, 0.12, 0.43)
      if (potato) tool(0xa1744b, -4.8, 0.08, i * 0.67, 3.16, 0.22, 0.37)
    }
  }
}
