import { Group } from 'three'
import { clamp, generator, Batch } from './geometry.js'
import { local } from './figures.js'
import { elevationAt } from './relief.js'
import { animated } from './nature.js'

// Both the concrete tiers and the seats use this cross section.
export function stadiumShape(L, W) {
  const a = Math.max(61, L / 2),
    b = Math.max(40, W / 2)
  const height = clamp((b - 35) * 0.5, 9, 29)
  function profile(k, i) {
    const theta = (i * Math.PI) / 32,
      u = Math.cos(theta),
      v = Math.sin(theta)
    return [
      (57 + (a - 57) * k) * Math.sign(u) * Math.abs(u) ** 0.65,
      (37 + (b - 37) * k) * Math.sign(v) * Math.abs(v) ** 0.65,
    ]
  }
  function section(i, k) {
    const [x, z] = profile(k, i),
      [u, v] = profile(k, i + 1)
    const angle = Math.atan2(v - z, u - x)
    const [dx, dz] = profile(1, i + 0.5),
      [ix, iz] = profile(0, i + 0.5)
    const depth = Math.abs((dx - ix) * Math.sin(angle) - (dz - iz) * Math.cos(angle)) / 7
    return [(u + x) / 2, (v + z) / 2, Math.hypot(u - x, v - z), angle, depth]
  }
  return { a, b, height, section }
}

export const tierCount = (w) => clamp(Math.floor(w / 0.94), 2, 11)

const shirts = [0x193e6a, 0xffc545, 0xf6ebdc, 0xc03935, 0x327584, 0xda8058, 0x333944, 0x6bb18f]
const faces = [0x9e5e3d, 0xf5c49b, 0xe6a476, 0xffd5ab, 0x714734]

// Seated spectators face local -Z. Batch a whole section, including raised scarves.
export function spectator(f, rand, team, standing = false) {
  const shirt = team && rand() < 0.44 ? team : shirts[Math.floor(rand() * shirts.length)]
  const skin = faces[Math.floor(rand() * faces.length)]
  const h = standing ? 0.72 : 0.09
  const hat = rand() < 0.25
  const cheer = rand() < 0.16
  f(
    0x243650,
    0,
    standing ? 0.39 : 0.13,
    standing ? 0 : -0.12,
    0.36,
    standing ? 0.74 : 0.22,
    standing ? 0.29 : 0.56,
  )
  f(shirt, 0, h + 0.39, 0, 0.49, 0.63, 0.36)
  f(skin, 0, h + 0.84, -0.03, 0.34, 0.35, 0.35, 0, 0, 'octagon')
  f(
    hat ? shirt : rand() < 0.6 ? 0x493127 : 0xa37751,
    0,
    h + 0.99,
    0,
    0.37,
    0.15,
    hat ? 0.45 : 0.36,
    0,
    0,
    'octagon',
  )
  if (cheer) {
    for (const s of [-1, 1]) f(skin, s * 0.33, h + 0.89, 0, 0.12, 0.59, 0.13, 0, -s * 0.34)
    if (team) f(shirt, 0, h + 1.23, 0, 1.05, 0.17, 0.1)
  }
}

function audience(x, z, sport, range, rows, team) {
  const sources = []
  const model = animated(
    x,
    z,
    (group) => {
      const rand = generator(Math.round(31 * x + 47 * z))
      const groups = [new Group(), new Group(), new Group()]
      const batches = groups.map(() => new Batch())
      rows((u, y, v, length, angle, density, voice) => {
        const base = y + elevationAt(u, v)
        let count = 0
        for (let d = -length / 2 + 0.63; d < length / 2 - 0.4; d += 1.04) {
          if (rand() > density || Math.abs(d % 19) < 0.68) continue
          const batch = batches[Math.floor(rand() * 3)]
          const f = local(
            batch,
            u + d * Math.cos(angle),
            base,
            v + d * Math.sin(angle),
            angle,
            0.86 + rand() * 0.16,
          )
          spectator(f, rand, team)
          count++
        }
        if (count && voice) {
          const n = Math.ceil(length / 18)
          for (let i = 0; i < n; i++) {
            const d = length * ((i + 0.5) / n - 0.5)
            sources.push([
              'tribune',
              u + d * Math.cos(angle),
              base + 0.8,
              v + d * Math.sin(angle),
              Math.min(1, (count * 0.09) / n),
            ])
          }
        }
      })
      for (const [i, b] of batches.entries()) {
        b.finish(groups[i], false)
        group.add(groups[i])
      }
      return (t) => {
        for (const [i, block] of groups.entries())
          block.position.y =
            0.018 * Math.sin(t * 3 + i) + 0.13 * Math.max(0, Math.sin(0.73 * t + i * 0.4)) ** 12
      }
    },
    550,
    range,
  )
  model.sources = sources
  model.sport = sport
  return model
}

export function crowds(obj, wildlife) {
  for (const [x, z, L, W, a, n] of obj.arena || []) {
    const { section, height } = stadiumShape(L, W)
    const team = /Philips|Cruijff|Galgenwaard|Twente|Sparta|AZ |AFAS|Adelaar/i.test(n) ? 0xd32d37 : 0x2373b5
    wildlife.push(
      audience(
        x,
        z,
        'soccer',
        Math.hypot(L, W) / 2 + 38,
        (row) => {
          for (let i = 0; i < 64; i++) {
            if (i % 8 === 0) continue
            for (let j = 0; j < 7; j++) {
              const k = (j + 0.5) / 7
              const [u, v, len, theta, depth] = section(i, k)
              if (depth < 0.56 || (j === 6 && depth < 2.9)) continue
              // Keep the seat centre clear of the vertical riser of the next tier.
              const lines = clamp(Math.floor(depth / 1.35), 1, 3)
              for (let m = 0; m < lines; m++) {
                const offset = ((m + 0.5) / lines - 0.5) * depth
                row(
                  x + u * Math.cos(a) - v * Math.sin(a) + Math.sin(a + theta) * offset,
                  1 + height * k,
                  z + u * Math.sin(a) + v * Math.cos(a) - Math.cos(a + theta) * offset,
                  len,
                  a + theta + Math.PI,
                  0.78,
                  m === 0 && j % 3 === 0,
                )
              }
            }
          }
        },
        team,
      ),
    )
  }
  for (const [x, z, , fronts, , sport = 'racing'] of obj.grandstand || []) {
    const range = Math.max(...fronts.map(([u, v, L, W]) => Math.hypot(u - x, v - z) + L / 2 + W))
    const model = audience(
      x,
      z,
      sport,
      range + 55,
      (row) => {
        for (const [u, v, L, W, a] of fronts) {
          const tiers = tierCount(W),
            step = W / tiers
          for (let i = 0; i < tiers; i++) {
            const offset = (i + 0.5) * step
            row(
              u - Math.sin(a) * offset,
              1 + i * step * 0.53,
              v + Math.cos(a) * offset,
              L,
              a,
              0.68,
              i % 3 === 0,
            )
          }
        }
      },
      sport === 'racing' ? 0xef8029 : 0x1d6b98,
    )
    wildlife.push(model)
  }
}
