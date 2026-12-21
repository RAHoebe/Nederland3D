import clubs from '../data/clubkleuren.json' with { type: 'json' }
import { nearby } from './leisureSites.js'
import { generator, clamp } from './geometry.js'

const shirts = [
  0x903761, 0x2698d7, 0xea482c, 0x483a99, 0xfbc321, 0xff721d, 0x132e54, 0xeff4ee, 0x079583, 0xa9d420,
]
const bySport = new Map()
for (const row of clubs) {
  const key = row[0]
  if (!bySport.has(key)) bySport.set(key, [])
  bySport.get(key).push(row)
}
export function homeClub(sport, x, z) {
  let best = 280,
    found
  for (const row of bySport.get(sport.startsWith('rugby') ? 'rugby' : sport) || []) {
    const d = Math.hypot(x - row[1], z - row[2])
    if (d < best) {
      best = d
      found = row
    }
  }
  return found
}
export function kits([sport, x, z]) {
  const club = nearby(x, z)
    .filter(
      ([k, u, v, name, , type]) =>
        k === 'club' && (!type || type.split(';').includes(sport)) && Math.hypot(u - x, v - z) < 345,
    )
    .sort((a, b) => Math.hypot(a[1] - x, a[2] - z) - Math.hypot(b[1] - x, b[2] - z))[0]
  const id = club?.[3] || [Math.round(x / 380), Math.round(z / 380), sport].join('/')
  const seed = Array.from(id).reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261)
  const rng = generator(Math.imul(Math.round(x * 10), 5519) ^ Math.round(z * 10))
  const known = homeClub(sport, x, z)
  const home =
    sport === 'korfball' && Math.hypot(x - 1782, z - 2563) < 47
      ? 0xcd2733
      : sport === 'handball' && Math.hypot(x - 1842, z - 2556) < 10
        ? 0x1965b7
        : sport === 'soccer' && (/Buiningpark|Quick 1890/i.test(id) || Math.hypot(x - 1763, z - 2889) < 330)
          ? 0xdf242c
          : sport === 'field_hockey' && /Leusden|Schammer/i.test(id)
            ? 0xff7416
            : (known?.[3] ?? shirts[Math.abs(seed) % shirts.length])
  const contrast = shirts.filter(
    (c) =>
      c !== known?.[6] && Math.hypot(...[0, 8, 16].map((k) => ((home >> k) & 255) - ((c >> k) & 255))) > 165,
  )
  const away = contrast[Math.floor(rng() * contrast.length)] ?? (home === 0xffffff ? 0x132e54 : 0xffffff)
  return [
    home,
    away,
    home === 0xdf242c ? 0x101419 : (known?.[4] ?? (home === 0xffffff ? 0x162237 : 0xfdf6e3)),
    away === 0x132e54 ? 0xffffff : 0x172039,
    known?.[6],
  ]
}
export const teamGame = (s) =>
  /^(soccer|basketball|field_hockey|korfball|handball|rugby.*|volleyball|beachvolleyball|baseball|softball|cricket|multi|futsal|american_football)$/.test(
    s,
  )
export function referee(p, L, W) {
  const [x, , z] = p.ball
  return {
    side: 0,
    u: clamp(x * 0.61, -L * 0.38, L * 0.38),
    v: clamp(z * 0.41 + W * 0.19, -W * 0.4, W * 0.4),
    signal: p.event === 'foul' || p.event === 'throw',
  }
}
// Rally targets depend on the court and stroke. Players recover towards their
// own baseline independently, then arrive in time to make contact.
export function rally(x, z, L, W, clock) {
  const seed = Math.round(x * 59 + z * 131)
  const tick = clock / (1.02 + 0.18 * Math.sin(seed)) + Math.abs(seed % 27)
  const beat = Math.floor(tick),
    f = tick - beat
  const target = (j) => {
    const rand = generator(Math.imul(j + 71, 73856093) ^ seed)
    return [(j % 2 ? 1 : -1) * L * (0.28 + rand() * 0.134), W * (rand() - 0.5) * 0.64]
  }
  const players = [0, 1].map((i) => {
    const j = beat % 2 === i ? beat : beat - 1
    const a = target(j),
      b = target(j + 2)
    const t = (tick - j) / 2,
      k = t * t * (3 - 2 * t)
    return {
      side: i ? 1 : -1,
      u: a[0] + (b[0] - a[0]) * k,
      v: a[1] + (b[1] - a[1]) * k - 0.11 * W * Math.sin(Math.PI * t) * Math.sign(a[1]),
    }
  })
  const a = target(beat),
    b = target(beat + 1)
  const h = f < 0.76 ? 1.05 * (1 - f / 0.76) + 6 * f * (0.76 - f) : (1.05 * (f - 0.76)) / 0.24
  return { players, racquet: true, ball: [a[0] + (b[0] - a[0]) * f, 0.07 + h, a[1] + (b[1] - a[1]) * f] }
}
export function attack(sport, x, z, L, W, t, n) {
  const hockey = sport === 'field_hockey',
    basket = sport === 'basketball',
    hand = sport === 'handball'
  const time = t + (Math.abs(x * 31 + z * 73) % 50)
  const duration = L > 70 ? 26 : 18,
    turn = Math.floor(time / duration),
    dir = turn % 2 ? -1 : 1
  const phase = ((time % duration) / duration) * 12
  const out = turn % 3 === 0,
    foul = turn % 3 === 1
  const goalkeepers = hand || hockey || sport === 'soccer'
  const saved = turn % 3 === 2 && goalkeepers
  const event =
    phase >= 10
      ? saved
        ? 'save'
        : 'goal'
      : out && phase >= 3.8 && phase < 4.2
        ? 'out'
        : phase >= 4 && phase < 5.4
          ? out
            ? 'throw'
            : foul
              ? 'foul'
              : 'pass'
          : 'pass'
  const possession = clamp(phase / 10, 0, 1)
  const advance = Math.sin(Math.PI * possession * 0.64) * 0.23 * clamp((12 - phase) / 2, 0, 1)
  const players = []
  for (const side of [-1, 1])
    for (let i = 0; i < n; i++) {
      const keeper = i === 0 && goalkeepers ? sport : null
      const u = keeper
        ? -side * 0.425
        : side * ((i % 3) - 1) * 0.177 + dir * advance + Math.sin(t * 0.73 + i) * 0.032
      const v = keeper
        ? Math.sin(t * 0.67) * 0.045
        : (((i * 5) % 7) - 3) * 0.106 + Math.cos(t * 0.56 + i + side) * 0.04
      players.push({ side, keeper, u: clamp(u, -0.438, 0.438) * L, v: v * W })
    }
  const holder = (j) => players[(dir === 1 ? n : 0) + 1 + ((j * (n === 7 ? 5 : 3) + turn) % (n - 1))]
  const thrower = holder(4)
  const move = clamp(1 - Math.max(0, Math.abs(phase - 4.7) - 0.7) / 2, 0, 1)
  if (out || foul) {
    thrower.u += (dir * L * 0.12 - thrower.u) * move
    thrower.v += ((out ? W * 0.453 : W * 0.13) - thrower.v) * move
  }
  if (out || foul) {
    const rival = players[(dir === 1 ? 0 : n) + 1]
    rival.u += (thrower.u + dir * (foul ? 0.62 : 1.35) - rival.u) * move
    rival.v += (thrower.v - (foul ? 0.62 : 1.6) - rival.v) * move
    thrower.carrying = event === 'throw' || event === 'foul'
    thrower.signal = phase >= 4.2 && phase < 5.4 && out && !hockey
  }
  const contact = (j) => {
    if (j === 0 || j >= 11) return { u: 0, v: 0 }
    if (j === 10)
      return saved
        ? players[dir === 1 ? 0 : n]
        : { u: dir * (basket ? L * 0.47 - 0.34 : L * 0.473), v: 0, goal: true }
    if (j === 4 && out) return { u: thrower.u, v: W * 0.493 }
    if (j === 5 && (out || foul)) return thrower
    return holder(j)
  }
  const j = Math.floor(phase),
    a = contact(j),
    b = contact(j + 1),
    f = phase - j
  for (const p of players)
    if (p.keeper) {
      p.v =
        clamp((a.v + (b.v - a.v) * f) * 0.18, -1, 1) * (hand ? 1.12 : hockey ? 1.45 : Math.min(3, W * 0.052))
      p.yaw = p.side === 1 ? 0 : Math.PI
      p.signal = hand || event === 'save'
    }
  const height = (p) => (p.goal ? (basket ? 3.03 : 1) : p.signal ? 1.96 : basket || hand ? 1.34 : 0.14)
  const y =
    height(a) * (1 - f) +
    height(b) * f +
    4 * f * (1 - f) * (a === b || hockey ? 0 : b.goal ? 1.65 : a.signal ? 1.3 : 0.36)
  return {
    players,
    hockey,
    basket,
    event,
    noBall: !saved && phase > 10.23 && phase < 11,
    ball: [a.u + (b.u - a.u) * f, y, a.v + (b.v - a.v) * f],
  }
}
