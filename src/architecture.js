import { castleModel } from './kastelen.js'
import { surveyPlace, burcht, manor } from './monuments.js'
import { inside } from './grounds.js'
import { amc, bijenkorf, amcContains } from './amsterdam.js'
import { elevationAt } from './relief.js'
import * as T from 'three'
import { squareSurface } from './sneeuwpad.js'
import { Batch, painted, windowGlass, light, clamp } from './geometry.js'
import { board } from './landmarks.js'
import { officeMaterial } from './facades.js'

const coal = 0x20323d,
  brick = 0xab5a3c,
  sandstone = 0xeecf9e,
  slate = 0x465269,
  glass = 0x365568
const quarter = Math.PI / 2

// Parts use site-local metres. Only the place inventory knows the city and coordinates.
export function buildPlaces(scene, inventory) {
  const sites = []
  const replaced = new Set()
  for (const site of inventory.places) {
    const place = surveyPlace(site, inventory.extra || inventory.lookup?.(site))
    for (const i of place.replace || []) replaced.add(i)
    const { x, z, angle, length: L, width: W, type } = place
    const group = new T.Group()
    group.position.set(x, inventory.global ? elevationAt(x, z) : 0, z)
    group.rotation.y = -angle
    group.name = place.name
    scene.add(group)
    const batch = new Batch()
    const block = (...args) => batch.box(...args)
    const part = (name, x, z, l, h, w, a = 0, y = 0, tint = 0xffffff) =>
      batch.add(name, tint, x, y, z, l, h, w, a, painted)
    function nave(x, z, l, h, w, a = 0) {
      const bays = Math.max(1, Math.round(l / 25))
      for (let j = 0; j < bays; j++) {
        const u = ((j + 0.5 - bays * 0.5) * l) / bays
        part('kerkschip', x + u * Math.cos(a), z + u * Math.sin(a), l / bays, h, w, a)
      }
    }
    function spire(x, z, w, h, y = 0) {
      part('klokkentoren', x, z, w, h, w, 0, y)
    }
    function wing(x, z, l, h, w, a = 0) {
      const n = Math.max(1, Math.round(l / 26))
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5 - n * 0.5) * l) / n
        part('kloostervleugel', x + u * Math.cos(a), z + u * Math.sin(a), l / n, h, w, a)
      }
    }
    function tree(u, v, h = 7) {
      part('boom1', u, v, h * 0.72, h, h * 0.72, u)
    }
    function cross(x, y, z, h = 4) {
      block(sandstone, x, y, z, 0.27, h, 0.27)
      block(sandstone, x, y + h * 0.17, z, h * 0.67, 0.26, 0.26)
    }
    function hall(x, z, l, h, w, wall = brick) {
      block(wall, x, h * 0.5, z, l, h, w, 0, officeMaterial)
      block(slate, x, h + 0.13, z, l + 0.4, 0.36, w + 0.4)
      block(sandstone, x, h - 0.18, z, l + 0.52, 0.23, w + 0.52)
    }
    if (type === 'waterburcht') castleModel(batch, place.model)
    else if (type === 'burcht') burcht(group, batch)
    else if (place.outline) manor(group, batch, place)
    else if (type === 'amc') amc(batch, group)
    else if (place.city === 'Zaltbommel' && place.name.includes('Maartenskerk')) {
      nave(-6, 0, 66, 29, 14)
      nave(-10, 0, 39, 26, 12, quarter)
      for (const sign of [-1, 1]) {
        nave(-2, sign * 11.1, 49, 21.5, 9.3)
        for (let i = 0; i < 7; i++) block(0xaa7353, 21 - i * 7.7, 7.3, sign * 16, 0.95, 14.6, 1.8)
      }
      // Three recessed stages and a pierced parapet, deliberately no spire.
      const x = 32
      block(0x9b5137, x, 29.8, 0, 14.65, 59.6, 14.65)
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          block(0xb56343, x + 7 * i, 27.7, 7 * j, 2.4, 55.4, 2.4)
          block(0xd3ad84, x + 7 * i, 58.4, 7 * j, 1.58, 6, 1.58)
          batch.add('cap', slate, x + 7 * i, 62, 7 * j, 1.5, 2, 1.5)
        }
      for (const y of [2, 18, 34, 55, 59]) block(0xd5b18a, x, y, 0, 15.95, 0.67, 15.95)
      for (let j = 0; j < 4; j++) {
        const a = quarter * j,
          c = Math.cos(a),
          s = Math.sin(a)
        const face = (color, y, u, w, h, d = 0.3) =>
          block(color, x + 7.4 * c - u * s, y, 7.4 * s + u * c, d, h, w, a)
        for (const y of [10, 27, 46])
          for (let i = -1; i <= 1; i++) {
            face(y === 46 ? coal : 0x713e30, y, 3.55 * i, 2.55, 11.3)
            face(0xcca57b, y, 3.55 * i, 0.22, 11.5, 0.45)
            for (const k of [-1, 1]) face(0xd4b088, y + 6.05, 3.55 * i + k * 0.54, 0.86, 0.92)
          }
        for (let i = -6; i <= 6; i++) face(sandstone, 57.3, 1.08 * i, 0.37, 3.4)
        for (let i = 0; i < 12; i++) {
          const t = (i * Math.PI) / 6
          face(coal, 37 + 1.93 * Math.sin(t), 1.93 * Math.cos(t), 1.65, 1.65, 0.85)
          face(sandstone, 37 + 1.99 * Math.sin(t), 1.99 * Math.cos(t), 0.27, 0.28, 1)
        }
        face(coal, 37, 0, 3.15, 3.15, 0.88)
        face(sandstone, 37.66, 0, 0.2, 1.7, 1)
        face(sandstone, 37, 0.58, 1.29, 0.21, 1)
      }
      block(slate, x, 59.7, 0, 14, 0.26, 14)
    } else if (type === 'bijenkorf') bijenkorf(batch, group)
    else if (type === 'dam') {
      const wall = 0xcab493,
        trim = 0xefe2c8,
        copper = 0x62887b
      block(wall, 0, 12, 0, 80, 24, 65)
      block(0xcabba6, -2, 0.052, -68, 97, 0.092, 73, 0, squareSurface)
      block(0xdbcdbb, 4, 0.049, -127, 78, 0.092, 48, 0, squareSurface)
      block(0xcabba6, 30, 0.05, -166, 87, 0.089, 66, 0.04, squareSurface)
      for (let j = 0; j < 4; j++)
        batch.add('pillar', trim, 32, 0.21 + j * 0.2, -165, 23 - j * 3, 0.25, 23 - j * 3)
      batch.add('pillar', 0xeee7d3, 32, 11.64, -165, 3.12, 21.8, 3.12)
      batch.add('pillar', 0xe8dbc4, 32, 2, -165, 6, 2.72, 6)
      for (let j = -4; j <= 4; j++)
        batch.add(
          'pillar',
          trim,
          32 + Math.sin(j * 0.29) * 10,
          1.6,
          -165 - Math.cos(j * 0.29) * 10,
          3.1,
          3.2,
          3.1,
        )
      for (const s of [-1, 1]) {
        const front = s * 32.5
        for (let i = -9; i <= 9; i++) {
          const u = i * 4.06
          for (const y of [2.4, 8.5, 13.2, 18.3, 22.2]) {
            const tall = y === 8.5 || y === 18.3
            block(trim, u, y, front, 2.24, tall ? 4.6 : 2.68, 0.74)
            block(glass, u, y, front + s * 0.3, 1.81, tall ? 4.13 : 2.16, 0.52)
            block(trim, u, y, front + s * 0.6, 0.13, tall ? 4.15 : 2.18, 0.14)
          }
          for (const y of [9.6, 19.5]) block(trim, u + 1.93, y, front, 0.54, 9.5, 1.1)
        }
        for (const y of [5, 14.4, 24]) block(trim, 0, y, front, 81, 0.57, 1.56)
        for (let i = -3; i <= 3; i++) block(0x282e39, i * 4.06, 2.2, s * 33.1, 2.15, 4.24, 0.81)
        block(trim, 0, 24.76, front, 31, 0.64, 2.5)
        batch.add('roof', trim, 0, 25.08, front, 31, 5.2, 3.56)
        batch.add('roof', wall, 0, 25.33, front + s * 0.36, 26, 4.2, 3.66)
        batch.add('roof', slate, 0, 24.2, s * 21.7, 22, 6.1, 80, quarter)
        for (const j of [-1, 1]) {
          const u = s * 33,
            v = j * 25
          batch.add('cap', slate, u, 28, v, 14, 7.9, 15)
          batch.add('pillar', sandstone, u, 32.85, v, 0.91, 2.45, 0.91)
          batch.add('ball', 0xe8be58, u, 34.27, v, 1.52, 1.52, 1.52)
        }
        hall(s * 32, 0, 15, 24.1, 38, wall)
        batch.add('roof', slate, s * 32, 24.29, 0, 15, 6, 40)
        for (let i = -6; i <= 6; i++)
          for (const y of [3, 9, 16, 21]) block(glass, s * 40, y, i * 4.6, 0.59, 3.16, 1.98)
      }
      batch.add('roof', slate, 0, 24.3, 0, 28, 8, 56)
      batch.add('pillar', trim, 0, 33, 0, 13, 6, 13)
      batch.add('pillar', glass, 0, 37.5, 0, 9, 6.6, 9)
      for (let i = 0; i < 10; i++)
        batch.add(
          'pillar',
          trim,
          5.32 * Math.cos(i * 0.628),
          37.7,
          5.32 * Math.sin(i * 0.628),
          0.95,
          6.56,
          0.95,
        )
      batch.add('pillar', copper, 0, 41, 0, 13, 1.29, 13)
      batch.add('ball', copper, 0, 42, 0, 12.4, 11.36, 12.4)
      batch.add('pillar', sandstone, 0, 48, 0, 2.1, 3.62, 2.1)
      batch.add('ball', 0xfac755, 0, 50.2, 0, 1.9, 1.9, 1.9)
      block(0xfac755, 0, 52.1, 0, 0.26, 4, 0.26)
      block(0xfac755, 0.65, 53, 0, 2.6, 0.78, 0.28)
    } else if (type === 'beurs') {
      const red = 0xad5032
      block(red, 0, 7.2, 0, L - 1, 14.4, W - 3)
      for (let i = -1; i <= 1; i++) {
        const u = i * 47
        block(red, u, 15, 0, 44, 2.2, 50)
        batch.add('roof', 0x78969b, u, 16, 0, 31, 5.6, 42, quarter)
        for (let k = -5; k <= 5; k++) batch.add('roof', slate, u + k * 3.79, 16, 0, 31.4, 5.79, 0.32, quarter)
      }
      for (const s of [-1, 1]) {
        const v = (W / 2 - 1.42) * s
        for (let i = -13; i <= 13; i++) {
          for (const y of [3.4, 9.8]) block(glass, i * 5.12, y, v, 2.31, y > 5 ? 5.4 : 3.3, 0.51)
          block(sandstone, i * 5.12, 12.76, v, 2.73, 0.45, 0.72)
          block(red, i * 5.12 + 2.49, 7.9, v, 0.94, 15.8, 1.1)
        }
        block(red, 73, 9, s * 10, 3.2, 18, 24)
        for (let i = -2; i <= 2; i++) block(glass, 74.77, 10.6, s * 11 + i * 3.57, 0.54, 6, 2.18)
      }
      block(red, 66, 17.2, 19, 12, 34.4, 12)
      for (const y of [23, 32.7, 34.5]) block(sandstone, 66, y, 19, 12.7, 0.45, 12.7)
      for (let i = -1; i <= 1; i++) block(glass, 72.12, 20, 19 + i * 2.7, 0.41, 4.3, 1.26)
      for (const side of [-1, 1]) {
        block(0xf6e0a9, 66 + side * 6.14, 28, 19, 0.25, 6.32, 6.32)
        block(0x273b4a, 66 + side * 6.31, 29.3, 19, 0.18, 2.84, 0.49)
        block(0x273b4a, 66 + side * 6.31, 28, 20, 0.18, 0.49, 2.42)
      }
      block(slate, 66, 35, 19, 11, 1.4, 11)
    } else if (type === 'newChurch') {
      nave(0, 0, L, 31, 26)
      nave(-3, 0, W, 30, 21, quarter)
      for (const s of [-1, 1]) nave(0, s * 18, 78, 19, 13)
      spire(-3, 0, 6.4, 17, 28)
    } else if (type === 'fortGate') {
      const h = L > 20 ? 7 : 4.7
      for (const s of [-1, 1]) {
        block(brick, s * (L + 4) * 0.25, h * 0.5, 0, (L - 4) / 2, h, W)
        block(0x759942, s * (L + 4) * 0.25, h + 0.11, 0, (L - 4) / 2, 0.4, W)
        block(sandstone, s * 2.5, h * 0.4, 0, 0.8, h * 0.8, W + 0.45)
      }
      block(sandstone, 0, h * 0.87, 0, 5, h * 0.27, W + 0.94)
      batch.add('roof', slate, 0, h, 0, 7, 2, W + 0.43)
    } else if (type === 'mill') {
      const d = clamp(Math.min(L, W), 5, 12)
      batch.add('pillar', sandstone, 0, 3.8, 0, d, 7.6, d)
      batch.add('pillar', 0x52473a, 0, 10.2, 0, d * 0.83, 6, d * 0.83)
      batch.add('ball', coal, 0, 13, 0, d * 0.98, 5, d * 0.98)
      batch.add('pillar', 0x734732, 0, 6.6, 0, d * 1.65, 0.45, d * 1.65)
      for (let j = 0; j < 20; j++) {
        const a = (j * Math.PI) / 10,
          u = Math.cos(a) * d * 0.78,
          v = Math.sin(a) * d * 0.78
        block(0xfaf3d9, u, 7.2, v, 0.13, 1.3, 0.13)
        block(0xfaf3d9, u, 7.83, v, d * 0.26, 0.13, 0.13, a + quarter)
      }
      const sails = new T.Group()
      sails.position.set(0, 12.4, d * 0.58)
      group.add(sails)
      for (let j = 0; j < 4; j++) {
        const arm = new T.Group()
        arm.rotation.z = j * quarter + 0.38
        sails.add(arm)
        const b = new Batch()
        b.box(coal, 0, 5.9, 0, 0.37, 11.8, 0.26)
        b.box(0xf9e7c7, 0.99, 7.14, 0, 1.75, 9.12, 0.15)
        for (let k = 0; k < 11; k++) b.box(0x825c40, 0.92, 3.1 + k * 0.82, 0.1, 1.86, 0.11, 0.08)
        b.box(brick, 1.83, 7.14, 0.12, 0.17, 9.22, 0.1)
        b.finish(arm)
      }
      batch.add('ball', brick, 0, 12.4, d * 0.58, 1.6, 1.6, 1.6)
    } else if (type === 'waterTower' || type === 'euromast') {
      const mast = type === 'euromast',
        h = mast ? 100 : 32,
        r = mast ? 9 : clamp(W * 0.68, 4, 10)
      batch.add('pillar', mast ? 0xd4cabb : brick, 0, h * 0.45, 0, r, h * 0.9, r)
      for (let i = 0; i < 5; i++) {
        batch.add(
          'pillar',
          i % 2 ? glass : sandstone,
          0,
          h * (0.83 + i * 0.044),
          0,
          r * 1.85,
          h * 0.046,
          r * 1.85,
        )
      }
      if (mast) {
        batch.add('pillar', 0xedece4, 0, 140, 0, 2.1, 90, 2.1)
        for (let i = 0; i < 5; i++)
          batch.add('pillar', i % 2 ? 0xe74f36 : 0xfcf1db, 0, 170 + i * 3, 0, 2.43, 3, 2.43)
        batch.add('pillar', slate, 0, 158, 0, 8, 3, 8)
        block(0xd2c7af, 3, 32, 1, 25, 4, 12)
      } else batch.add('cap', slate, 0, h + 3, 0, r * 1.98, 5, r * 1.98)
    } else if (type === 'martini') {
      for (const [w, h, y] of [
        [16, 31, 0],
        [13, 20, 31],
        [10, 14, 51],
      ]) {
        hall(0, 0, w, h + y, w, 0xa37e60)
        for (const s of [-1, 1])
          for (const v of [-1, 1])
            block(sandstone, w * 0.46 * s, y + h * 0.5, w * 0.46 * v, 1.35, h + 0.9, 1.35)
      }
      for (const y of [65, 75, 84]) {
        const w = (100 - y) * 0.25
        batch.add('pillar', 0x466557, 0, y + 3.1, 0, w, 7, w)
        batch.add('cap', 0x527a69, 0, y + 6.6, 0, w * 1.18, 5, w * 1.18)
      }
      batch.add('pine', 0x48715d, 0, 91, 0, 3, 12, 3)
      cross(0, 96, 0, 2)
    } else if (type === 'castle') {
      const w = clamp(W * 0.22, 3, 12),
        h = clamp(L * 0.29, 8, 19)
      block(0x964934, 0, h * 0.5, -W * 0.21, L * 0.84, h, W * 0.42)
      block(0xc9bd93, 0, 0.14, 0, L * 0.86, 0.34, W * 0.81)
      for (const side of [-1, 1])
        for (let i = -3; i <= 3; i++) {
          const u = i * L * 0.097,
            v = -W * 0.21 + side * W * 0.212
          for (let j = 0; j < 3; j++) {
            const y = h * (0.23 + 0.3 * j)
            block(sandstone, u, y, v, L * 0.049, h * 0.195, 0.24)
            block(0x344453, u, y, v + side * 0.12, L * 0.04, h * 0.16, 0.18)
            block(sandstone, u, y, v + side * 0.23, 0.11, h * 0.16, 0.12)
            block(sandstone, u, y, v + side * 0.23, L * 0.04, 0.12, 0.12)
          }
        }
      batch.add('roof', slate, 0, h, -W * 0.21, L * 0.86, h * 0.43, W * 0.45)
      for (const side of [-1, 1]) {
        block(brick, side * L * 0.38, h * 0.3, 0, L * 0.15, h * 0.6, W * 0.72)
        for (const z of [-1, 1]) {
          const u = side * L * 0.39,
            v = z * W * 0.38,
            top = h * (z > 0 ? 1.14 : 1.35)
          batch.add('pillar', 0xa5513e, u, top * 0.5, v, w, top, w)
          for (let i = 1; i < 4; i++)
            batch.add('pillar', sandstone, u, i * top * 0.27, v, w * 1.05, 0.38, w * 1.05)
          batch.add('pine', slate, u, top + w * 0.68, v, w * 1.21, w * 1.55, w * 1.21)
          block(sandstone, u, top + 1.57 * w, v, 0.14, 3, 0.14)
          block(0xcb453e, u + 0.86, top + 1.68 * w, v, 1.8, 0.88, 0.13)
        }
        block(brick, side * L * 0.265, h * 0.26, W * 0.4, L * 0.29, h * 0.52, W * 0.12)
        for (let i = -2; i <= 2; i++)
          block(brick, side * L * 0.265 + i * L * 0.06, h * 0.55, W * 0.4, L * 0.03, h * 0.08, W * 0.12)
      }
      part('entree', 0, W * 0.35, 1.28, 1.6, 1.31)
      for (let i = -2; i <= 2; i++) block(0xd9c298, L * i * 0.036, 0.28, W * 0.58, L * 0.033, 0.45, W * 0.29)
    } else if (type === 'barracks' || type === 'estate' || type === 'gallery') {
      const military = type === 'barracks',
        museum = type === 'gallery'
      const h = clamp(0.24 * L, 7.2, 13.7)
      const depth = Math.min(W * 0.75, 18)
      const wall = military ? 0x9b4838 : museum ? 0xbe7653 : 0xf7eccb
      hall(0, -W * 0.1, L, h, depth, wall)
      batch.add('roof', military ? 0x704237 : slate, 0, h, -W * 0.1, L + 0.65, h * 0.33, depth + 0.78)
      for (const side of [-1, 1]) {
        hall(side * L * 0.411, 0, L * 0.18, h * 1.12, W, wall)
        batch.add('roof', slate, side * L * 0.411, h * 1.12, 0, W + 0.34, h * 0.36, L * 0.19, quarter)
      }
      const front = depth * 0.51 - W * 0.1
      const gate = clamp(L * 0.17, 4.1, 14.7)
      hall(0, front - 0.8, gate, h * 1.14, 4, wall)
      batch.add('roof', wall, 0, h * 1.14, front - 0.8, 4.3, h * 0.36, gate + 0.65, quarter)
      for (let k = 0; k < 5; k++)
        block(sandstone, -gate * 0.43 + gate * 0.215 * k, h * 0.35, front + 1.47, 0.35, h * 0.7, 0.46)
      block(sandstone, 0, h * 0.7, front + 1.47, gate, 0.42, 1.22)
      block(coal, 0, 1.8, front + 1.25, 2.38, 3.6, 0.24)
      block(0xe4c993, 0, 0.14, front + 2.42, gate * 1.19, 0.28, 2.8)
      for (let x = -L * 0.3; x < L * 0.32; x += 4.4) {
        if (Math.abs(x) < gate * 0.56) continue
        block(0xf4d9ac, x, h / 2, front, 0.4, h, 0.44)
        block(slate, x, h + 0.95, front - 1, 1.78, 1.8, 2.54)
        block(sandstone, x, h + 1.88, front - 1, 2.02, 0.16, 2.78)
      }
      if (military) {
        batch.add('pillar', slate, 0, h * 1.53, front - 1.6, 2.35, 2.7, 2.35)
        batch.add('cap', 0x557c70, 0, h * 1.53 + 2.3, front - 1.6, 3, 2.1, 3)
        for (const u of [-0.25, 0.25]) block(0x834c38, L * u, h * 1.26, -W * 0.13, 1.5, h * 0.42, 1.45)
      }
    } else if (type === 'dom' || type === 'eusebius') {
      const dom = type === 'dom'
      const tx = dom ? 0 : -L * 0.4
      if (!dom) {
        nave(5, 0, L - 11, 34, 21)
        for (const s of [-1, 1]) nave(4, 15 * s, L - 20, 21, 10)
        nave(9, 0, W, 32, 14, quarter)
      }
      const stone = dom ? 0xa38b75 : 0xccb28f
      for (const [bottom, height, width] of [
        [0, 39, 18],
        [39, 31, 14],
      ]) {
        block(stone, tx, bottom + height / 2, 0, width, height, width)
        for (const side of [-1, 1]) {
          for (let j = -1; j <= 1; j++) {
            const mid = bottom + height * 0.56
            for (const flip of [false, true]) {
              const u = j * width * 0.245,
                v = side * width * 0.506
              block(
                coal,
                tx + (flip ? v : u),
                mid,
                flip ? u : v,
                flip ? 0.25 : width * 0.15,
                height * 0.56,
                flip ? width * 0.15 : 0.25,
              )
              block(
                sandstone,
                tx + (flip ? v * 1.03 : u),
                mid,
                flip ? u : v * 1.03,
                flip ? 0.28 : 0.28,
                height * 0.6,
                0.28,
              )
            }
          }
          for (const s of [-1, 1]) {
            block(
              0x887568,
              tx + side * width * 0.47,
              bottom + height / 2,
              s * width * 0.47,
              1.83,
              height + 3,
              1.83,
            )
            batch.add(
              'cap',
              slate,
              tx + side * width * 0.47,
              bottom + height + 3.1,
              s * width * 0.47,
              2,
              4,
              2,
            )
          }
        }
        for (const y of [bottom + height - 0.6, bottom + height - 2.1])
          block(sandstone, tx, y, 0, width + 1.6, 0.64, width + 1.6)
      }
      for (const side of [-1, 1]) {
        for (let j = 0; j < 12; j++) {
          const a = (j * Math.PI) / 6
          block(0xf4cd66, tx + 2.18 * Math.cos(a), 65.8 + 2.18 * Math.sin(a), side * 7.31, 0.38, 0.38, 0.22)
        }
        block(coal, tx, 65.8, side * 7.11, 5.3, 5.3, 0.22)
        block(0xf4cd66, tx, 66.55, side * 7.34, 0.16, 1.63, 0.18)
        block(0xf4cd66, tx + 0.56, 65.8, side * 7.34, 1.23, 0.16, 0.18)
      }
      if (dom) {
        batch.add('pillar', coal, 0, 84, 0, 11.6, 28, 11.6)
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4
          for (const j of [-0.135, 0.135])
            block(stone, 6 * Math.cos(a + j), 84.4, 6 * Math.sin(a + j), 0.87, 29, 0.87, a)
          batch.add('cap', slate, 6 * Math.cos(a), 99, 6 * Math.sin(a), 1.2, 5, 1.2)
        }
        for (const y of [71, 75, 92, 98]) batch.add('pillar', sandstone, 0, y, 0, 14.4, 1, 14.4)
        batch.add('pine', slate, 0, 103.6, 0, 13, 10.3, 13)
        batch.add('pillar', 0xffce68, 0, 110, 0, 0.4, 4.64, 0.4)
      } else {
        block(0xc8b59f, tx, 80, 0, 12, 20, 12)
        for (const s of [-1, 1]) {
          block(glass, tx + s * 7, 74, 0, 5, 3.8, 4, 0, windowGlass)
          for (let i = -3; i <= 3; i++) block(coal, tx + i * 1.48, 80, s * 6.1, 0.64, 17, 0.4)
        }
        batch.add('cap', slate, tx, 91.4, 0, 12.4, 3.2, 12.4)
      }
    } else if (type === 'wave' || type === 'central') {
      const wave = type === 'wave'
      // The glass concourse is above the platforms so trains can pass beneath.
      if (wave) {
        block(0x6a8a91, 0, 10, 0, L, 1.4, W)
        for (let i = -60; i <= 60; i++) {
          const x = (i * L) / 121,
            y = 22.8 + 3.1 * Math.cos(i * 0.15)
          const next = 22.8 + 3.1 * Math.cos((i + 1) * 0.15)
          const a = Math.atan2(next - y, L / 121)
          const strip = new T.Mesh(
            new T.BoxGeometry(L / 121 + 0.18, 1.4, W + 4),
            new T.MeshLambertMaterial({ color: i % 11 === 0 ? 0xc1ebed : 0xeee9d9 }),
          )
          strip.position.set(x, y, 0)
          strip.rotation.z = a
          strip.castShadow = true
          group.add(strip)
          for (const s of [-1, 1]) {
            block(0x6499ab, x, (10 + y) / 2, s * W * 0.5, L / 121 + 0.01, y - 10, 0.6, 0, windowGlass)
            block(coal, x, (10 + y) / 2, s * (W * 0.5 + 0.35), 0.15, y - 10, 0.26)
          }
        }
      } else {
        for (const j of [-1, 0, 1])
          for (let i = -14; i <= 14; i++) {
            const a = i * 0.091
            block(
              i % 4 ? 0x729ba2 : 0xbcced0,
              0,
              9 + 19 * Math.cos(a),
              j * 47 - 14 + 22 * Math.sin(a),
              L,
              1.55,
              2.4,
            )
          }
        // IJ side: the landing and the separate arched bus canopy.
        block(0xc2b8a8, -4, 0.04, -105, 280, 0.08, 43)
        block(0x677785, -5, 6.6, -109, 242, 1.05, 27)
        for (let i = -1; i <= 1; i++) block(0xe4dbce, -5, 7.19, -109 + i * 9, 240, 0.15, 2.4)
        for (let i = -12; i <= 12; i++)
          for (const side of [-1, 1]) {
            block(0xd0d5d2, i * 9.5 - 5, 6.6, -109 + side * 12, 0.79, 13.2, 0.79)
          }
        for (let i = -12; i <= 12; i++) {
          const a = i * 0.102
          block(
            i % 4 ? 0x91b3be : 0xd9e4e6,
            -5,
            11 + 9 * Math.cos(a),
            -109 + 16 * Math.sin(a),
            242,
            0.56,
            1.85,
          )
        }
        const sign = board(group, 'A M S T E R D A M', -5, 20.56, -109, 132, 11, '#98b7bf', '#bf3434')
        sign.rotation.x = -Math.PI / 2
        sign.rotation.z = Math.PI
        wing(0, 72, 256, 26, 21)
        for (const s of [-1, 1]) spire(s * 28, 77, 13, 44)
      }
    } else if (type === 'dudok') {
      const ochre = 0xd5a965
      for (const [x, z, l, h, w] of [
        [0, 0, 56, 13, 32],
        [17, 17, 24, 17, 20],
        [-17, -18, 26, 9, 23],
        [0, 20, 62, 7, 9],
        [-12, 12, 10, 47, 10],
      ]) {
        hall(x, z, l, h, w, ochre)
        block(0x413b32, x, h + 0.19, z, l + 2.6, 0.57, w + 2.6)
        for (const side of [-1, 1])
          for (let y = 4; y < Math.min(h, 17); y += 4)
            block(glass, x, y, z + side * w * 0.505, l * 0.91, 1.45, 0.32, 0, windowGlass)
      }
      for (let i = 0; i < 4; i++) block(coal, -15 + 2 * i, 39, 17.1, 0.82, 8, 0.35)
      block(0x458995, 5, 0.12, 33, 45, 0.13, 11)
    } else if (type === 'kunstlinie') {
      hall(0, 0, L, 7, W, 0xd7e2de)
      for (const [x, z, l, h, w] of [
        [-21, -18, 41, 26, 37],
        [17, 19, 29, 17, 25],
        [27, -16, 16, 13, 22],
      ])
        hall(x, z, l, h, w, 0xb7ccc9)
      for (let i = -25; i <= 25; i++)
        block(glass, i * 2, 3.4, W * 0.5 + 0.15, 1.85, 5.9, 0.13, 0, windowGlass)
    } else if (type === 'agora') {
      block(glass, 0, 4, 0, 52, 8, 56)
      const geo = new T.IcosahedronGeometry(1, 0)
      const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0xff781d, flatShading: true }))
      mesh.scale.set(39, 16, 41)
      mesh.rotation.y = 0.54
      mesh.position.y = 15
      mesh.castShadow = true
      group.add(mesh)
      block(0xe4591e, 6, 25, -8, 24, 18, 26, 0.22)
    } else if (type === 'palace' || type === 'museum') {
      const museum = type === 'museum'
      const h = museum ? 31 : Math.min(23, L * 0.19)
      wing(0, -W * 0.28, L * 0.88, h, W * 0.22)
      for (const s of [-1, 1]) {
        wing(s * L * 0.4, W * 0.05, W * 0.74, h * 0.76, L * 0.117, quarter)
        for (const j of [-1, 1]) wing(s * L * 0.335, W * 0.28 * j, L * 0.145, h * 0.94, W * 0.185)
        if (museum) {
          wing(s * L * 0.245, W * 0.35, L * 0.415, h, W * 0.21)
          spire(s * 16, W * 0.35, 11, 55)
          for (const j of [1, -1]) spire(s * L * 0.4, W * 0.33 * j, 9, 38)
        }
      }
      if (museum) {
        block(brick, 0, 22, W * 0.35, 30, 18, 22)
        batch.add('roof', slate, 0, 31, W * 0.35, 32, 9, 24)
      } else {
        wing(0, -W * 0.28, L * 0.32, h * 1.23, W * 0.31)
        for (const s of [-1, 1]) for (let j = -3; j <= 3; j++) tree(s * L * 0.25, j * W * 0.068 + W * 0.13, 6)
      }
    } else if (type === 'dome') {
      batch.add('pillar', brick, 0, 9, 0, 30, 18, 30)
      batch.add('ball', 0x598674, 0, 19, 0, 32, 23, 32)
      batch.add('pillar', sandstone, 0, 33, 0, 5.5, 8, 5.5)
      batch.add('pine', slate, 0, 40, 0, 7, 8, 7)
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8
        block(sandstone, 15 * Math.cos(a), 9, 15 * Math.sin(a), 1, 19, 1, a)
      }
    } else if (type === 'gate') {
      for (const s of [-1, 1]) block(brick, s * 5.7, 4, 0, 6.6, 8, 6)
      block(brick, 0, 9, 0, 18, 6, 6)
      batch.add('roof', slate, 0, 12, 0, 7, 5, 18.4, quarter)
      spire(0, 0, 2.9, 11, 12)
    } else if (type === 'gothic') {
      hall(0, 0, L, 14, W, 0xe2ceac)
      batch.add('roof', slate, 0, 14, 0, W + 1, 9, L + 0.8, quarter)
      for (const s of [-1, 1]) {
        for (let i = -5; i <= 5; i++)
          for (const y of [4, 10]) {
            block(glass, i * 3.48, y, s * 6.12, 1.35, 3.8, 0.26, 0, windowGlass)
            for (const side of [-1, 1]) block(0xaa3227, i * 3.48 + side * 1.05, y, s * 6.14, 0.6, 3, 0.17)
          }
        for (const j of [-1, 1]) spire(s * 20, j * 5, 2.2, 15, 12)
      }
    } else if (type === 'joris') {
      // Three parallel ridges, longer choir, tower embedded in the southern nave.
      nave(-8, -11.32, 57, 24.3, 11.55)
      nave(-2, 0, 69, 26.8, 11.62)
      nave(-8, 11.32, 57, 24.3, 11.55)
      for (const [x, z, ridge] of [
        [20.5, -11.3, 24],
        [32.5, 0, 26.5],
        [20.5, 11.3, 24],
      ]) {
        batch.add('pillar', brick, x, 8.35, z, 11.51, 16.7, 11.51)
        batch.add('pine', slate, x, 16.24 + (ridge - 16.24) / 2, z, 12, ridge - 16.24, 12)
        for (let i = -2; i <= 2; i++) {
          const a = i * 0.68
          block(glass, x + 5.6 * Math.cos(a), 8.6, z + 5.6 * Math.sin(a), 0.31, 9.21, 1.82, a, windowGlass)
          block(sandstone, x + 5.82 * Math.cos(a), 8.6, z + 5.82 * Math.sin(a), 0.28, 9.54, 0.12, a)
        }
      }
      spire(-21, 14.4, 8.05, 46)
      wing(-23, 19.65, 22, 8, 4.81)
      block(0xc9a888, -3, 0.03, 39, 86, 0.119, 42, 0, squareSurface)
      for (let j = 0; j < 4; j++) {
        const x = -32 + j * 12
        batch.add('pillar', coal, x, 2.8, 28, 0.21, 5.52, 0.21)
        batch.add('ball', 0xffedb5, x, 5.79, 28, 0.92, 1.21, 0.92, 0, light)
      }
      for (let j = 0; j < 7; j++) {
        for (const z of [34, 42]) {
          const x = j * 6 - 31
          batch.add('pillar', 0x523e36, x, 1.65, z, 0.13, 3.2, 0.13)
          batch.add('cap', j % 3 === 0 ? 0xc55735 : 0xffffdf, x, 3.57, z, 4.72, 1.05, 4.72)
          batch.add('pillar', 0x855536, x, 0.53, z, 1.29, 1, 1.29)
          for (const k of [-1, 1]) block(0x443d38, x + k, 0.35, z, 0.51, 0.73, 0.61)
        }
      }
      for (const i of [-32, -12, 8, 28]) tree(i, 51, 7.5)
      batch.add('pillar', sandstone, 19, 0.49, 34, 6.2, 0.95, 6.2)
      batch.add('pillar', 0x43899a, 19, 0.99, 34, 5.75, 0.12, 5.75)
      batch.add('pillar', 0x597878, 19, 2.1, 34, 1, 3.66, 1)
      batch.add('ball', 0x6da396, 19, 4.03, 34, 1.7, 1.65, 1.7)
    } else if (type === 'theatre') {
      // The theatre is built around Greiner's 6.4 m grid of pyramidal slate roofs.
      block(0xd0b7a3, 0, 0.026, 12, 84, 0.104, 119)
      const grid = [
        '.##.....##..',
        '.##.....##..',
        '.##.....##..',
        '.##.....##..',
        '..#######...',
        '..###.###...',
        '####..####..',
        '####..####..',
        '####..#..#..',
        '####..#.....',
        '####..#..##.',
        '####..#####.',
        '####..######',
        '####..######',
        '####..######',
        '......######',
      ]
      for (const [row, line] of grid.entries()) {
        for (let col = 0; col < line.length; col++) {
          if (line[col] !== '#') continue
          const x = (col - 5.5) * 6.4,
            z = (row - 7.5) * 6.4,
            h = row < 6 ? 11.2 : row > 11 ? 6.6 : 8.1
          block(0xa65237, x, h / 2, z, 6.4, h, 6.4)
          block(0x553941, x, h, z, 6.52, 0.38, 6.52)
          batch.add('cap', (row + col) % 2 ? 0x4c5260 : 0x434958, x, h + 1.67, z, 6.47, 3.2, 6.47)
          if ((col + row) % 4 === 0) block(0xa1b7b7, x, h + 3.1, z, 0.88, 0.44, 0.88)
          if (!row || row === 15 || line[col + 1] !== '#' || line[col - 1] !== '#') {
            block(glass, x, 3.52, z, 6.55, 3.48, 4.56, 0, windowGlass)
            block(glass, x, 3.52, z, 4.56, 3.48, 6.54, 0, windowGlass)
          }
        }
      }
      hall(-4, -29, 32, 14.1, 45, 0x844732)
      block(0x624b4a, -4, 12.85, -42, 31, 25.7, 19)
      for (let j = -14; j <= 14; j += 2) block(0x8c7265, -4 + j, 14, -42, 0.25, 23.5, 19.36)
      block(0x393e47, -4, 25.71, -42, 31.5, 0.51, 19.46)
      for (const u of [-12, -4, 4]) block(0x9ca8a1, u, 26.31, -42, 5, 0.96, 8)
      batch.add('ball', 0xd8ae47, -4, 15.2, -23, 14.95, 6.2, 14.95)
      hall(-2, 20, 12, 7, 56, 0x516071)
      block(glass, 3, 3.58, 49, 26, 7.16, 4.12, 0, windowGlass)
      for (let u = -9; u < 16; u += 2.6) block(0x263645, u, 3.61, 51.25, 0.25, 7.32, 0.32)
      block(0xbd4933, 3, 7.36, 51.41, 28, 2.1, 2.61)
      board(group, 'FLINT', 3, 7.35, 52.75, 12.1, 2.05, '#b53822')
      block(0x3e474b, 29.8, 4.9, -11, 3.8, 9.8, 18)
      block(glass, 31.75, 4.1, -11, 0.21, 7.72, 17.4, 0, windowGlass)
      for (let j = -4; j <= 4; j++) block(0x273440, 31.92, 4.22, -11 + j * 1.98, 0.18, 7.9, 0.13)
      block(0xba452c, 32.31, 8.75, -11, 1.66, 2.37, 18)
      board(group, 'FLINT', 33.16, 8.78, -11, 12.82, 2.28, '#b53822').rotation.y = quarter
      part('entree', 32, -11, 1.35, 1.03, 1.18, -quarter)
      for (const z of [-18, -11, -4]) {
        batch.add('pillar', coal, 37, 5.24, z, 0.135, 10.48, 0.135)
        block(0xe75736, 37, 8.23, z + 0.79, 0.089, 4, 1.56)
      }
      part('entree', 2, 51.23, 1.6, 1.2, 1.3)
      for (const u of [-33, -22, 19, 31]) tree(u, 56, 8)
      for (const z of [-32, -12, 8, 28]) tree(43, z, 8)
    } else if (type === 'gate' || type === 'watergate') {
      const water = type === 'watergate'
      part(
        water ? 'waterpoort' : 'stadspoort',
        0,
        0,
        water ? 1.19 : 0.93,
        water ? 0.86 : 0.91,
        water ? 1.06 : 0.92,
      )
      if (water) {
        block(0x358e9d, 0, 0.074, 0, 10.03, 0.076, 29)
        for (const side of [-1, 1]) {
          block(brick, side * 16.1, 1.65, 0, 9, 3.31, 1.45)
          block(sandstone, side * 16.1, 3.38, 0, 9, 0.21, 1.76)
          for (let j = 0; j < 4; j++) tree(side * (16 + 3 * j), -3 - j, 5.6 + j)
        }
      } else {
        block(0xcba788, 0, 0.086, 0, 4.51, 0.157, 21)
        block(0xc7b194, 0, 0.041, 5, 14.4, 0.079, 12)
        for (const s of [-1, 1]) {
          block(coal, s * 2.47, 0.53, 5, 0.11, 1.1, 0.11)
          batch.add('ball', 0xffecac, s * 2.47, 1.21, 5, 0.29, 0.26, 0.29, 0, light)
        }
      }
    } else if (type === 'cloister' || type === 'convent') {
      const h = type === 'convent' ? 15 : 11.9
      const w = Math.min(W * 0.25, 8.2)
      block(0xc7b394, 0, 0.033, 0, L, 0.094, W)
      block(0x7da64f, 0, 0.083, 0, L - 2 * w - 3, 0.048, W - 2 * w - 3)
      for (const s of [-1, 1]) {
        wing(0, s * (W - w) * 0.5, L, h, w)
        wing(s * (L - w) * 0.5, 0, W - 2 * w, h, w, quarter)
        for (let j = -1; j < 2; j++) {
          const u = j * (L - 2 * w) * 0.3
          batch.add('pillar', sandstone, u, h * 0.156, s * (W / 2 - w - 1.6), 0.42, h * 0.32, 0.42)
        }
        block(slate, 0, h * 0.32, s * (W / 2 - w - 1), L - 2 * w, 0.39, 2.53)
        tree(s * (L / 2 - w - 3.1), s * (W / 2 - w - 4.9), 6.1)
      }
      batch.add('pillar', sandstone, 0, 0.55, 0, 3.8, 1.11, 3.8)
      batch.add('pillar', 0x518a9c, 0, 1.13, 0, 3.2, 0.13, 3.2)
      // Gravel cross-paths and enclosed cloister gardens.
      block(0xe2cca0, 0, 0.123, 0, L - 2 * w, 0.09, 1.56)
      block(0xe2cca0, 0, 0.121, 0, 1.72, 0.1, W - 2 * w)
      if (type === 'convent') {
        for (const side of [-1, 1]) {
          for (const z of [-21, -7, 7, 21]) {
            block(0x427447, side * 8, 0.51, z, 11, 0.94, 9)
            block(0x8cad56, side * 8, 1.02, z, 9.8, 0.14, 7.83)
            tree(side * 8, z, 5.4)
          }
          for (let j = 0; j < 5; j++) tree(side * (L * 0.5 + 4), -W * 0.4 + j * W * 0.2, 8.3)
        }
        hall(-L * 0.49, 9, 10, 14, 34, 0xc3b69e)
        part('entree', -L * 0.49 - 5, 10, 1.41, 1.24, 1.24, quarter)
        nave(4, W * 0.33, 31, 19.4, 11.3)
        spire(16, W * 0.33, 3, 15.8, 13)
      } else {
        part('entree', 0, W * 0.5, 0.92, 0.99, 0.85)
        spire(-L * 0.32, W * 0.5 - w / 2, 1.83, 8.8, h - 1.9)
      }
    } else if (type === 'modern' || type === 'berg') {
      const h = clamp(W * 0.39, 6.41, 12.7)
      hall(-L * 0.1, -W * 0.09, L * 0.79, h, W * 0.78, 0xb36845)
      hall(L * 0.35, -W * 0.035, L * 0.26, h * 0.72, W * 0.69, 0xbda387)
      const bell = type === 'berg' ? 23 : h + 4.4
      block(brick, -L * 0.32, bell / 2, 0.27 * W, 3.8, bell, 3.71)
      for (let j = 0; j < 4; j++) block(coal, -L * 0.32, bell - 0.6 - j * 0.72, W * 0.27, 3.96, 0.28, 3.83)
      cross(-L * 0.32, bell + 1.5, W * 0.27, 3.4)
      part('entree', 0, W * 0.3, 1, 0.97, 1)
      if (type === 'berg') batch.add('roof', slate, -L * 0.1, h, -W * 0.09, W * 0.81, 5.1, L * 0.81, quarter)
    } else {
      const h = place.naveHeight ?? clamp(W * 1.14, 8, 21)
      const big = ['basilica', 'steeple', 'classical', 'neo'].includes(type)
      const span = big ? W * 0.61 : Math.min(W, 15.2)
      nave(0, 0, L, h, span)
      if (big) {
        for (const s of [-1, 1]) nave(0, W * 0.366 * s, L * 0.82, h * 0.62, W * 0.24)
        if (type === 'classical') {
          block(0xf0dcad, -L * 0.5, 8, 0, 1.9, 16, 24)
          for (let k = -2; k <= 2; k++) batch.add('pillar', sandstone, -L * 0.5 - 1, 7, 5 * k, 1.29, 14, 1.29)
          batch.add('roof', sandstone, -L * 0.5, 15.8, 0, 25, 5.2, 3, quarter)
          cross(-L * 0.5, 22, 0)
        } else if (place.spireHeight !== 0) {
          const base = place.tower?.width || clamp((place.spireHeight || h * 1.63) * 0.154, 3.8, 14)
          spire(
            place.tower?.x ?? -L * 0.39,
            place.tower?.z ?? (type === 'steeple' ? -W * 0.26 : 0),
            base,
            (place.spireHeight ?? place.tower?.height) || h * 1.63,
          )
        }
      } else if (type === 'lantern') {
        batch.add('pillar', 0xf3ddbf, L * 0.34, h + 0.9, 0, 4.2, 5.6, 4.2)
        batch.add('ball', slate, L * 0.34, h + 4.3, 0, 5.42, 3.8, 5.42)
        cross(L * 0.34, h + 7, 0)
      } else {
        spire(-L * 0.29, 0, 1.31, h * 0.56, h * 0.82)
      }
      part('entree', 0, span / 2, 0.79, 0.96, 0.64)
    }
    batch.finish(group)
    sites.push({ group, x, z, angle, type, outline: place.outline, l: L * 0.5, w: W * 0.5 })
  }
  return {
    replaced,
    occupied(x, z) {
      return sites.some((s) => {
        if (Math.abs(x - s.x) > s.l + s.w + 3 || Math.abs(z - s.z) > s.l + s.w + 3) return false
        const dx = x - s.x,
          dz = z - s.z,
          c = Math.cos(s.angle),
          si = Math.sin(s.angle)
        if (s.type === 'burcht') return Math.hypot(dx, dz) < 30
        if (s.outline) return inside(dx * c + dz * si, dz * c - dx * si, s.outline)
        if (s.type === 'bijenkorf' && Math.hypot(x + 33671, z + 24424) < 10) return true
        if (s.type === 'central' && Math.abs(dx * c + dz * si) < 141 && Math.abs(dz * c - dx * si + 114) < 17)
          return true
        if (s.type === 'amc') return amcContains(dx * c + dz * si, dz * c - dx * si)
        return Math.abs(dx * c + dz * si) < s.l + 2.2 && Math.abs(dz * c - dx * si) < s.w + 2.2
      })
    },
    update(x, z, d) {
      for (const site of sites) {
        site.group.visible = Math.hypot(x - site.x, z - site.z) < Math.max(875, 1.98 * d)
        if (inventory.global && site.group.visible) site.group.position.y = elevationAt(site.x, site.z)
      }
    },
  }
}
