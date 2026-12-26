import { fit, cartoon } from './cartoon.js'
import * as T from 'three'
import { elevationAt } from './relief.js'
import { Batch, generator } from './geometry.js'
import { inside } from './grounds.js'

let tiles = {}
const railGrid = new Map()
export const landscape = (key) => tiles[key] || {}
export function surroundings([tracks, grid]) {
  tiles = grid
  railGrid.clear()
  for (const [tunnel, points] of tracks)
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [u, v] = points[i]
      const dx = u - x,
        dz = v - z,
        sq = dx * dx + dz * dz
      if (!sq) continue
      for (let a = Math.floor((Math.min(x, u) - 56) / 100); a <= Math.floor((Math.max(x, u) + 56) / 100); a++)
        for (
          let b = Math.floor((Math.min(z, v) - 56) / 100);
          b <= Math.floor((Math.max(z, v) + 56) / 100);
          b++
        ) {
          const key = a * 10000 + b
          if (!railGrid.has(key)) railGrid.set(key, [])
          railGrid.get(key).push({ x, z, dx, dz, sq, tunnel })
        }
    }
}
// A GTFS shape has no vertical coordinate. Only show metros on a matching
// surface track. Each carriage must have cleared the portal.
export function aboveGround({ x, z }) {
  let min = 56 ** 2,
    open = false
  for (const s of railGrid.get(Math.floor(x / 100) * 10000 + Math.floor(z / 100)) || []) {
    const u = x - s.x,
      v = z - s.z,
      t = Math.min(1, Math.max(0, (u * s.dx + v * s.dz) / s.sq))
    const r = (u - t * s.dx) ** 2 + (v - t * s.dz) ** 2
    if (r < min) {
      min = r
      open = !s.tunnel
    }
  }
  return open
}
export function localVisitors(env, p) {
  if (env.camp?.some(([r, ...holes]) => inside(p.x, p.z, r) && !holes.some((h) => inside(p.x, p.z, h))))
    return 'camp'
  if (env.villages?.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 540)) return 'village'
}
export function animals(spot, part, obstructs, wildlife) {
  if (!spot) return
  const [x, z, type] = spot,
    rand = generator(x * 100079 + z)
  // Short tufts and flowering ground cover around the glade.
  const patch = generator(x * 997 + z)
  const wild = !['cow', 'sheep', 'horse'].includes(type)
  for (let i = 0; i < 41; i++) {
    const u = x + patch() * 28 - 14,
      v = z + patch() * 28 - 14
    if (obstructs(u, v, 0.5)) continue
    const b = part(u, v).basic,
      h = 0.11 + 0.22 * patch()
    for (let j = 0; j < 4; j++)
      b.add(
        'pine',
        j === 3 && patch() < 0.18
          ? wild
            ? 0xcb80bc
            : 0xffdc74
          : [0x718439, 0x939b43, 0xacb752, 0x687d3b][j],
        u + j * 0.074,
        0.085 + h * 0.37,
        v + patch() * 0.18,
        0.12,
        h * (0.78 + patch() * 0.56),
        0.1,
        0,
        undefined,
        0.31 * (j - 1),
      )
    if (wild && patch() < 0.24 && Math.hypot(u - x, v - z) > 4)
      for (let j = 0; j < 7; j++)
        b.add(
          'ball',
          [0x78628a, 0xb2779d, 0x71803e, 0x63763f][j % 4],
          u + patch() * 1.8,
          0.24,
          v + patch(),
          0.69,
          0.39 + patch() * 0.31,
          0.58,
        )
  }
  const number = {
    deer: 4,
    roe: 3,
    fox: 1,
    boar: 4,
    wolf: 1,
    cow: 11,
    sheep: 16,
    horse: 5,
    highland: 5,
    wildhorse: 9,
    heck: 6,
    bison: 4,
  }[type]
  const phase = rand()
  const grouped = number > 3 || type === 'roe'
  const crowd = [],
    juveniles = []
  for (let i = 0; i < number; i++) {
    const u = x + (i ? Math.cos(2.4 * i) * (2.1 + Math.sqrt(i) * 2.25) : 0),
      v = z + (i ? Math.sin(2.4 * i) * (2.2 + Math.sqrt(i) * 2.2) : 0)
    if (obstructs(u, v, 1.7)) continue
    const id = rand(),
      size = i && i === number - 1 ? 0.73 : 1
    if (grouped) crowd.push({ u, v, id, size })
    if (['cow', 'sheep', 'horse'].includes(type) && i % 3 === 0 && !obstructs(u + 0.4, v + 1.5, 1)) {
      const young = walker(type, u + 0.4, v + 1.5, i, 0.52, phase, id, 1, 245)
      juveniles.push({ u: u + 0.4, v: v + 1.5, id, size: 0.52 })
      const move = young.update
      young.update = (view, t, state) => {
        if (state?.season === 'spring') move(view, t, state)
        else young.group.visible = false
      }
      wildlife.push(young)
    }
    wildlife.push(walker(type, u, v, i, size, phase, id, 1, grouped ? 245 : 940))
  }
  if (crowd.length) wildlife.push(distantHerd(x, z, type, crowd.concat(juveniles), phase, crowd.length))
}
// A single draw call per herd in the middle distance. Keep positions and
// walking phases identical to the articulated animals seen close up.
function distantHerd(x, z, type, group, phase, adults) {
  const model = animated(
    x,
    z,
    (root) => {
      const b = new Batch()
      const sheep = type === 'sheep',
        cow = type === 'cow'
      const color = {
        sheep: 0xfffbe9,
        cow: 0xf9f6e8,
        horse: 0x8e4c28,
        highland: 0x9e5128,
        bison: 0x573321,
        wildhorse: 0xa5957d,
        heck: 0x49332b,
        boar: 0x60432f,
        deer: 0xaa7043,
        roe: 0xb57844,
      }[type]
      for (const a of group) {
        const s = a.size * (sheep ? 0.64 : type === 'boar' ? 0.81 : type === 'roe' ? 0.73 : 1)
        b.box(color, 0, s, 0, 1.64 * s, 0.81 * s, 0.73 * s)
        b.box(sheep || cow ? 0x48342c : color, s * 0.83, s * 1.3, 0, 0.53 * s, 0.58 * s, 0.46 * s)
        b.box(cow ? 0x2e2925 : color, -0.31 * s, s, 0, 0.48 * s, 0.86 * s, 0.78 * s)
        for (const h of [-1, 1]) b.box(0x40312a, 0.52 * s * h, 0.42 * s, 0, 0.2 * s, 0.84 * s, 0.42 * s)
      }
      b.finish(root, false)
      const mesh = root.children[0],
        base = mesh.instanceMatrix.array.slice(),
        m = new T.Matrix4(),
        local = new T.Matrix4(),
        o = new T.Object3D()
      mesh.frustumCulled = false
      return (t, state) => {
        const count = state?.season === 'spring' ? group.length : adults
        mesh.count = count * 5
        for (let i = 0; i < count; i++) {
          const { u, v, id } = group[i]
          const p = walkingPose(t, phase + 0.037 * (id - 0.5), 31 + phase * 6)
          const a = (id - 0.5) * 0.49,
            c = Math.cos(a),
            s = Math.sin(a)
          const X = u + p.x * c - p.z * s,
            Z = v + p.x * s + p.z * c
          o.position.set(X, elevationAt(X, Z), Z)
          o.rotation.y = -p.angle - a
          o.scale.setScalar(Math.min(cartoon, sheep ? 2.45 : 1.9))
          o.updateMatrix()
          for (let j = i * 5; j < i * 5 + 5; j++)
            mesh.setMatrixAt(j, m.multiplyMatrices(o.matrix, local.fromArray(base, j * 16)))
        }
        mesh.instanceMatrix.needsUpdate = true
      }
    },
    1250,
  )
  model.animal = type
  const update = model.update
  model.update = (view, t, state) => {
    if (view.d < 245) model.group.visible = false
    else update(view, t, state)
  }
  return model
}
function animal(b, type, i, scale, rig) {
  let active = b
  const rabbit = type === 'rabbit',
    goat = type === 'goat'
  const cow = type === 'cow',
    horse = type === 'horse' || type === 'wildhorse',
    sheep = type === 'sheep',
    boar = type === 'boar',
    stag = type === 'deer',
    deer = stag || type === 'roe',
    fox = type === 'fox',
    canine = fox || type === 'wolf' || type === 'dog'
  const cream = 0xffeed1,
    black = 0x332c30,
    hoof = 0x382a23
  const coat = {
    deer: 0xa56536,
    roe: 0xc58b50,
    fox: 0xd96025,
    wolf: 0x706d6d,
    cow: 0xfff7dc,
    highland: 0xa64e23,
    wildhorse: i % 2 ? 0xa29785 : 0xb5aa94,
    heck: i % 2 ? 0x49332b : 0x694331,
    bison: 0x603c2c,
    dog: 0x24222a,
    goat: i % 2 ? 0xa36943 : cream,
    rabbit: i % 2 ? 0xbe8858 : 0xfff5df,
    horse: [0x944722, 0x4a2d24, 0xd4a265][i % 3],
    boar: 0x644230,
    sheep: cream,
  }[type]

  const size =
    scale *
    {
      rabbit: 0.235,
      goat: 0.605,
      horse: 1.13,
      cow: 1.08,
      highland: 1.19,
      wildhorse: 1.09,
      heck: 1.16,
      bison: 1.29,
      dog: 0.51,
      sheep: 0.62,
      boar: 0.74,
      wolf: 0.72,
      fox: 0.48,
      roe: 0.69,
      deer: 1,
    }[type]
  function add(color, u, y, v, w, h, d, roll = 0, model = 'ball') {
    active.add(
      model,
      color,
      u * size,
      0.08 + y * size,
      v * size,
      w * size,
      h * size,
      d * size,
      0,
      undefined,
      roll,
    )
  }
  function rod(color, u, y, v, l, h, d, roll = 0) {
    add(color, u, y, v, l, h, d, roll, 'box')
  }
  const tall = deer || horse
  const back = rabbit ? 0.47 : goat ? 0.86 : boar ? 0.72 : sheep ? 0.86 : canine ? 0.85 : 1.02,
    girth = canine ? 0.45 : deer ? 0.56 : 0.78
  add(coat, 0, back, 0, canine ? 1.39 : 1.65, girth, girth * 0.9)
  add(coat, -0.52, back - 0.02, 0, 0.68, girth, girth * 0.96)
  if (rabbit) add(cream, -0.85, 0.64, 0, 0.4, 0.4, 0.4)
  if (sheep) for (let j = -2; j <= 2; j++) add(0xfff9e3, j * 0.27, back + 0.12, 0, 0.59, 0.79, 0.78)
  if (cow) {
    add(black, -0.42, back + 0.05, 0, 0.59, 0.8, 0.76)
    add(black, 0.34, back + 0.12, 0.1, 0.52, 0.62, 0.56)
    add(0xedb4a1, -0.38, back - 0.31, 0, 0.36, 0.25, 0.38)
  }
  if (type === 'bison') add(0x483128, 0.36, back + 0.19, 0, 1.33, 1.18, 0.98)
  if (type === 'highland')
    for (let j = 0; j < 9; j++) add(0xb76735, -0.65 + 0.16 * j, back - 0.28, 0, 0.33, 0.72, 0.7)
  active = rig.head
  const neck = boar ? 0.02 : tall ? 0.59 : canine ? 0.26 : 0.17
  const y = back + neck,
    face = sheep ? 0x63554a : cow ? black : coat
  add(coat, 0.6, back + neck * 0.48, 0, 0.46, neck + 0.43, 0.44, -0.38)
  if (type === 'highland' || type === 'heck' || type === 'bison') {
    for (const sign of [-1, 1]) {
      const span = type === 'bison' ? 0.25 : 0.45
      add(cream, 0.91, y + 0.19, sign * 0.29, 0.13, 0.13, span * 1.52)
      add(cream, 0.93, y + 0.3, sign * (0.28 + span * 0.71), 0.092, 0.27, 0.11)
    }
    add(coat, 0.85, y + 0.16, 0, 0.54, 0.35, 0.58)
  }
  add(face, 0.85, y, 0, 0.48, 0.48, 0.42)
  add(
    cow ? 0xd99683 : horse ? 0x52382c : canine ? cream : face,
    1.06,
    y - 0.11,
    0,
    horse ? 0.5 : 0.38,
    0.26,
    0.29,
    -0.29,
  )
  add(boar ? 0xac8068 : hoof, horse ? 1.26 : 1.22, y - 0.136, 0, 0.105, boar ? 0.17 : 0.09, 0.17)
  if (horse) {
    rod(black, 0.445, back + 0.37, 0, 0.14, 0.77, 0.24, -0.36)
    active = b
    add(black, -0.85, 0.78, 0, 0.25, 1.12, 0.21, -0.19)
  } else active = b
  if (canine) {
    add(coat, -1, 0.76, 0, 0.94, 0.33, 0.31, 0.29)
    add(fox ? cream : black, -1.4, 0.64, 0, 0.32, 0.2, 0.22, 0.33)
    add(cream, 0.55, 0.81, 0, 0.34, 0.52, 0.34)
  } else if (!horse) add(deer ? cream : face, -0.81, back, 0, 0.19, 0.3, 0.22, 0.28)
  for (const side of [-1, 1]) {
    const v = side * (deer || canine ? 0.145 : 0.21)
    for (const end of [-1, 1]) {
      const u = end * 0.515 + side * 0.048,
        depth = tall ? 0.105 : 0.135
      active = new Batch()
      rig.legs.push({ batch: active, u, sign: side * end })
      rod(boar || canine ? hoof : coat, u, back * 0.45, v, depth, back * 0.88, depth, side * 0.075)
      rod(hoof, u + 0.024 * side, 0.066, v, depth * 1.13, 0.14, depth * 1.11)
    }
    active = rig.head
    add(black, 0.952, y + 0.045, 0.18 * side, 0.07, 0.07, 0.064)
    add(cream, 0.968, y + 0.063, 0.203 * side, 0.022, 0.022, 0.022)
    add(canine ? black : face, 0.76, y + 0.22, 0.15 * side, 0.16, canine ? 0.3 : 0.21, 0.128, 0.3, 'pine')
    if (rabbit) {
      add(coat, 0.76, y + 0.42, 0.13 * side, 0.17, 0.76, 0.14, 0.21)
      add(0xe19a8c, 0.81, y + 0.42, 0.14 * side, 0.13, 0.61, 0.09, 0.21)
      add(black, 1.01, y + 0.03, 0.17 * side, 0.117, 0.117, 0.112)
    }
    if (goat) {
      rod(0xe8c277, 0.65, y + 0.35, 0.13 * side, 0.07, 0.45, 0.07, 0.6)
      add(0xe7dcb6, 1.03, y - 0.35, 0, 0.15, 0.4, 0.14, 0.12, 'pine')
    }
    if (stag && !i) {
      const antler = 0x654332
      rod(antler, 0.66, y + 0.43, 0.145 * side, 0.056, 0.61, 0.055, 0.5)
      for (let j = 0; j < 3; j++)
        rod(antler, 0.78 - j * 0.12, y + 0.43 + j * 0.154, 0.145 * side, 0.044, 0.27, 0.046, -0.49)
    }
  }
  return { size, back }
}

const turn = 2 * Math.PI
// Run along a small ellipse, easing to a halt once per lap. Neighbouring herd
// members share a pace but have different strides, sizes and grazing phases.
export function walkingPose(clock, offset = 0, period = 34) {
  const cycle = (clock / period + offset) % 1
  const walk = Math.min(1, cycle / 0.76)
  const arc = turn * walk - Math.sin(turn * walk)
  const effort = (1 - Math.cos(turn * walk)) * 0.5
  const graze = cycle <= 0.76 ? 0 : Math.sin((Math.PI * (cycle - 0.76)) / 0.24) ** 2
  return {
    x: 2.28 * Math.sin(arc),
    z: -1.64 * Math.cos(arc),
    angle: Math.atan2(1.64 * Math.sin(arc), 2.28 * Math.cos(arc)),
    arc,
    effort,
    graze,
  }
}
// Do not allocate meshes for unvisited clearings.
const steamGeo = new T.IcosahedronGeometry(0.5, 1)
const steamMaterial = new T.MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false })
export function animated(x, z, build, range = 940, radius = 92) {
  const group = new T.Group()
  // Keep the near herd cut-off paired with the single distant herd.
  const limit = range === 245 ? range : Math.min(3800, range * 1.7)
  group.visible = false
  let frame
  return {
    group,
    anchorX: x,
    anchorZ: z,
    update(view, t, state) {
      group.visible = view.d < limit && Math.hypot(view.x - x, view.z - z) < Math.max(radius, view.d * 1.35)
      if (!group.visible) return
      frame ??= build(group)
      frame(t, state)
    },
  }
}
function joint(root, batch, x, y, z) {
  const pivot = new T.Group(),
    parts = new T.Group()
  pivot.position.set(x, y, z)
  parts.position.set(-x, -y, -z)
  batch.finish(parts, false)
  pivot.add(parts)
  root.add(pivot)
  return pivot
}
export function walker(type, x, z, i, scale, phase, id, travel = 1, range = 940, riding = false) {
  const model = animated(
    x,
    z,
    (root) => {
      const body = new Batch(),
        rig = { head: new Batch(), legs: [] }
      const { size, back } = animal(body, type, i, scale, rig)
      const torso = new T.Group()
      body.finish(torso, false)
      root.add(torso)
      const neck = joint(torso, rig.head, 0.43 * size, 0.08 + back * size, 0)
      const legs = rig.legs.map(({ batch, u, sign }) => [
        joint(root, batch, u * size, 0.08 + 0.87 * back * size, 0),
        sign,
      ])
      const hunter = type === 'fox' || type === 'wolf' || type === 'dog'
      const period = hunter ? 22 : 31 + phase * 6
      // Offset the direction and rest times without letting neighbours drift apart.
      const bearing = (id - 0.5) * (['wildhorse', 'heck', 'deer'].includes(type) ? 4.9 : 0.49)
      const c = Math.cos(bearing),
        s = Math.sin(bearing)
      const grazingAngle =
        type === 'horse' || type === 'deer' || type === 'roe'
          ? 1.66
          : hunter
            ? 0.53
            : type === 'boar'
              ? 1.02
              : 1.36
      let breath
      return (t, state) => {
        if (state?.season === 'winter' && size > 0.4) {
          if (!breath) {
            breath = new T.Mesh(steamGeo, steamMaterial)
            neck.add(breath)
          }
          const q = (t * 0.41 + id) % 1
          breath.visible = q < 0.78
          breath.scale.setScalar(size * (0.13 + 0.39 * q))
          breath.position.set(size * (0.64 + 0.47 * q), size * (0.15 + 0.28 * q), 0)
        } else if (breath) breath.visible = false
        const limit =
          travel < 0.85
            ? 1.45
            : type === 'sheep'
              ? 2.45
              : ['cow', 'horse', 'highland', 'bison', 'wildhorse'].includes(type)
                ? 1.9
                : 4
        root.scale.set(...fit(limit, Math.min(4, limit * 1.2), limit))
        const p = walkingPose(t, phase + 0.037 * (id - 0.5), period)
        if (riding) {
          p.arc = t * 0.48
          p.graze = 0
          p.effort = 0.86
        }
        if (type === 'dog') {
          p.arc = t * 0.94
          p.effort = 0.81
          p.graze = 0
        }
        const px = x + (p.x * c - p.z * s) * travel,
          pz = z + (p.x * s + p.z * c) * travel
        const stride = p.arc * Math.round(12 / (size * back)) + turn * id
        const swing = Math.sin(stride) * Math.sqrt(p.effort)
        root.position.set(px, elevationAt(px, pz) + (type === 'rabbit' ? 0.13 * Math.abs(swing) : 0), pz)
        root.rotation.y = -p.angle - bearing
        torso.position.y = size * (0.018 * swing * swing + 0.006 * Math.sin(2 * t + id))
        neck.rotation.z = 0.048 * Math.sin(t * 2 + id * 8) - p.graze * grazingAngle + 0.033 * swing
        neck.rotation.y = 0.17 * Math.sin(t * 0.92 + id * 15)
        for (const [leg, sign] of legs) {
          leg.rotation.z = sign * 0.33 * swing
          leg.position.y =
            0.08 + 0.87 * back * size + size * 0.09 * Math.max(0, sign * Math.cos(stride)) * p.effort
        }
      }
    },
    range,
  )
  model.animal = type
  return model
}
export function flock(x, z, water, seed, species = '') {
  const random = generator(seed),
    start = turn * random()
  const spoon = species === 'lepelaar',
    eagle = species === 'zeearend',
    black = species === 'aalscholver',
    duck = species === 'eider' || species === 'bergeend'
  const n = eagle ? 1 : species ? (spoon ? 4 : 6) : water ? 4 : 1 + (random() > 0.79 ? 1 : 0)
  return animated(x, z, (root) => {
    const birds = []
    for (let i = 0; i < n; i++) {
      const body = new T.Group(),
        b = new Batch(),
        wings = []
      const dark = spoon
          ? 0xf9f6ec
          : eagle
            ? 0x37291e
            : black
              ? 0x1e2b32
              : duck
                ? 0x171d24
                : water
                  ? 0x2d3e48
                  : 0x492f25,
        feather = spoon
          ? 0xfffdf3
          : eagle
            ? 0x69513a
            : black
              ? 0x273337
              : duck
                ? 0xe4e1d7
                : water
                  ? 0xb7bbb4
                  : 0x916238
      const breast = eagle ? 0x775133 : black ? 0x162328 : duck ? 0x23252a : water ? 0xf9eedf : 0xd9b486
      b.add('ball', breast, 0, 0, 0, 0.79, 0.27, 0.25)
      b.add('ball', feather, -0.05, 0.053, 0, 0.69, 0.19, 0.26)
      b.add('ball', dark, -0.41, 0.039, 0, 0.31, 0.069, 0.29)
      const reach = duck || eagle ? 0.36 : water ? 0.58 : 0.329
      if (water && !duck && !eagle) b.add('ball', breast, 0.4, 0.092, 0, 0.48, 0.118, 0.123, 0.23)
      b.add('ball', dark, reach, 0.144, 0, 0.22, 0.187, 0.178)
      b.add(
        'ball',
        spoon ? 0x35312d : duck ? 0x94a166 : 0xed982c,
        reach + (spoon ? 0.24 : 0.12),
        0.132,
        0,
        spoon ? 0.41 : 0.183,
        0.076,
        0.087,
      )
      if (spoon) b.add('ball', 0x342d24, reach + 0.44, 0.13, 0, 0.15, 0.046, 0.138)
      if (eagle) b.add('ball', 0xfbf6e8, -0.4, 0.05, 0, 0.34, 0.08, 0.32)
      for (const s of [-1, 1]) {
        b.add('ball', breast, reach + 0.027, 0.14, 0.077 * s, 0.099, 0.063, 0.029)
        b.add('ball', 0x161b22, reach + 0.053, 0.166, 0.074 * s, 0.035, 0.035, 0.029)
        const wing = new Batch()
        wing.add('ball', feather, 0, 0.044, 0.31 * s, 0.425, 0.087, 0.647)
        wing.add('ball', dark, -0.089, 0.023, 0.69 * s, 0.32, 0.067, 0.526, s * 0.32)
        for (let j = 0; j < 4; j++)
          wing.add(
            'ball',
            dark,
            -0.222 + 0.074 * j,
            0.015,
            s * (0.814 + 0.025 * j),
            0.094,
            0.036,
            0.311,
            s * (0.52 - j * 0.13),
          )
        wings.push([joint(body, wing, 0, 0.04, s * 0.08), s])
      }
      b.finish(body, false)
      root.add(body)
      birds.push({ body, wings, phase: turn * random() })
    }
    return (t) => {
      const a = t * (water ? 0.34 : 0.24) + start
      for (const [i, { body, wings, phase }] of birds.entries()) {
        const v = a - 0.145 * Math.ceil(i / 2),
          r = (water ? 14 : 23) + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 1.61
        const px = x + r * Math.sin(v),
          pz = z - r * 0.83 * Math.cos(v)
        body.scale.setScalar((eagle ? 1.46 : duck ? 0.72 : 1) * cartoon)
        body.position.set(
          px,
          elevationAt(x, z) + (eagle ? 37 : water ? 6.7 : 23) + Math.sin(v * 2) + i * 0.26,
          pz,
        )
        body.rotation.set(0.24, -Math.atan2(0.83 * Math.sin(v), Math.cos(v)), 0.028 * Math.cos(v * 2), 'YXZ')
        const flap =
          Math.sin(t * (eagle ? 4 : water ? 12 : 8.6) + phase) *
          Math.min(1, Math.max(0, Math.sin(t * 1.25 + phase) + (water ? 0.67 : 0.04)))
        for (const [wing, sign] of wings) wing.rotation.x = -sign * (0.155 + 0.64 * flap)
      }
    }
  })
}

export function seals(x, z) {
  const rand = generator(x * 719 + z)
  return animated(
    x,
    z,
    (root) => {
      const heads = []
      for (let i = 0; i < 28; i++) {
        const body = new T.Group(),
          b = new Batch(),
          head = new Batch()
        const coat = [0x948b80, 0x665f57, 0xc0b29c, 0x9f9e96][i % 4]
        b.add('ball', coat, 0, 0.34, 0, 1.52, 0.62, 0.7)
        b.add('ball', coat, -0.73, 0.32, 0, 0.74, 0.36, 0.4, -0.01, undefined, -0.27)
        for (const side of [-1, 1]) {
          b.add('ball', 0x514f50, -1.06, 0.46, 0.12 * side, 0.44, 0.12, 0.19, 0.38 * side)
          b.add('ball', coat, 0.24, 0.17, 0.35 * side, 0.5, 0.13, 0.2, -0.69 * side)
          head.add('ball', 0x241e1b, 0.89, 0.76, 0.14 * side, 0.058, 0.068, 0.07)
          for (let j = 0; j < 5; j++)
            b.add(
              'ball',
              0x544e49,
              rand() * 0.84 - 0.42,
              0.48 + rand() * 0.093,
              side * 0.226,
              0.07,
              0.07,
              0.075,
            )
        }
        head.add('ball', coat, 0.69, 0.65, 0, 0.56, 0.52, 0.52)
        head.add('ball', 0xd7c6ad, 0.93, 0.63, 0, 0.24, 0.17, 0.27)
        head.add('ball', 0x353332, 1.03, 0.68, 0, 0.085, 0.064, 0.125)
        b.finish(body, false)
        heads.push(joint(body, head, 0.5, 0.38, 0))
        const angle = i * 2.4,
          radius = Math.sqrt(i) * 2.1,
          u = x + Math.sin(angle) * radius * 1.27 + rand(),
          v = z + Math.cos(angle) * radius * 0.76 + rand()
        body.position.set(u, elevationAt(u, v) + 0.15, v)
        body.rotation.y = rand() * turn
        body.scale.setScalar(i % 4 === 0 ? 0.73 : 1)
        root.add(body)
      }
      return (t) =>
        heads.forEach((head, i) => {
          head.rotation.z = 0.29 * Math.sin(t * 0.66 + i * 7) - 0.14
          head.rotation.y = 0.35 * Math.sin(t * 0.43 + i)
        })
    },
    950,
  )
}
export function wetlandBirds(x, z, park) {
  if (x >= -9000 && x < 2400 && z < -28500 && z > -38000 && Math.abs(z + 33000 + x * 0.53 + 1700) < 3450)
    return ['grauwe gans', 'lepelaar', 'aalscholver', 'zeearend']
  if (x > -41200 && x < -37000 && z < -108000 && z > -114000)
    return ['eider', 'lepelaar', 'bergeend', 'kluut']
  if (park === 'Lauwersmeer' || (x > 51000 && x < 62000 && z < -130000 && z > -140000))
    return ['grauwe gans', 'lepelaar']
  if (park === 'De Biesbosch' || park === 'Biesbosch') return ['aalscholver', 'zeearend']
  return []
}

// Bounds around the detached sandbanks including Richel, Noorderhaaks and Simonszand.
export function shoalPoint(x, z) {
  return (
    (x > 43000 && x < 46700 && z < -143400 && z > -147100) ||
    (x > 59500 && x < 60600 && z < -147400 && z > -148000) ||
    (x > -20000 && x < -15000 && z > -129000 && z < -124000) ||
    (x > -50000 && x < -45000 && z > -95000 && z < -89000)
  )
}
