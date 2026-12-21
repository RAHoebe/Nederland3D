import * as T from 'three'
import { Batch, clamp } from './geometry.js'
import { person, object } from './figures.js'
import { inside } from './grounds.js'
import { sleigh, seatedChild } from './winterverkeer.js'
import { elevationAt, reliefScale } from './relief.js'
import { landscapeMaterial } from './seasons.js'
import { playHeight } from './winterterrein.js'

// The Amersfoort layer is otherwise flat. Use the same height samples for
// the visible surface, camera, sled runners, walking children and their tracks.
export function playHill(group) {
  const vertices = [],
    colors = [],
    faces = []
  for (let j = 0; j <= 76; j++)
    for (let i = 0; i <= 82; i++) {
      const x = 982 + i,
        z = 906 + j,
        h = playHeight(x, z)
      vertices.push(x, elevationAt(x, z) + 0.114, z)
      colors.push(0.21 + 0.025 * Math.sin(x * 0.17), 0.47 + 0.018 * h, 0.104)
      if (!i || !j) continue
      const k = j * 83 + i
      if (h + playHeight(x - 1, z) + playHeight(x, z - 1) + playHeight(x - 1, z - 1) > 0.02)
        faces.push(k - 84, k - 1, k, k - 84, k, k - 83)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(faces)
  g.computeVertexNormals()
  const mesh = new T.Mesh(
    g,
    landscapeMaterial(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), false, 'ground'),
  )
  mesh.userData.land = true
  mesh.receiveShadow = true
  group.add(mesh)
}
export function descent(x, z, u, v, side = 0) {
  const n = Math.ceil(Math.hypot(u - x, v - z) * 2)
  const l = Math.hypot(u - x, v - z),
    step = l / n,
    c = (u - x) / l,
    s = (v - z) / l
  const pos = (d, across = 0) => {
    const bend = 0.64 * Math.sin((Math.PI * d) / l) * Math.sin((4 * d) / l + side * 0.74)
    const X = x + d * c - (side + across + bend) * s,
      Z = z + d * s + (side + across + bend) * c
    return { x: X, z: Z, y: elevationAt(X, Z) + 0.22 }
  }
  // Convert the vertical drop to velocity, with rolling resistance and
  // a gradual braking phase on the flat run-out.
  const time = [0]
  let speed = 1.2
  for (let i = 1; i <= n; i++) {
    const fall = (pos((i - 1) * step).y - pos(i * step).y) / reliefScale
    const next = Math.min(
      8.7,
      Math.sqrt(Math.max(1.05, speed * speed + 19.62 * (fall - 0.047 * step))),
      Math.sqrt(12 * (n - i) * step),
    )
    time.push(time.at(-1) + (2 * Math.hypot(step, fall)) / (speed + next))
    speed = next
  }
  const ride = time.at(-1),
    walk = l / 1.26,
    cycle = ride + walk + 4
  function sample(t) {
    const sec = ((t % cycle) + cycle) % cycle
    const riding = sec < ride,
      turn = sec >= ride && sec < ride + 2
    let d = 0,
      lateral = 0
    if (riding) {
      const j = time.findIndex((t) => t > sec)
      d = (j - 1 + (sec - time[j - 1]) / (time[j] - time[j - 1])) * step
    } else if (turn) {
      d = l
      lateral = (sec - ride) * 0.69
    } else {
      d = Math.max(0, l - (sec - ride - 2) * 1.26)
      lateral = 1.38 * clamp((cycle - sec) / 2, 0, 1)
    }
    const front = pos(d + 0.46, lateral),
      back = pos(d - 0.46, lateral)
    const heading =
      Math.atan2(front.z - back.z, front.x - back.x) +
      (riding
        ? 0
        : turn
          ? (Math.PI * (sec - ride)) / 2
          : sec > cycle - 2
            ? (Math.PI * (cycle - sec)) / 2
            : Math.PI)
    const q = pos(d, lateral)
    const grade = Math.atan2(front.y - back.y, 0.92)
    return {
      ...q,
      riding,
      heading,
      pitch: riding ? grade : -grade,
      walking: !riding && !turn && sec < cycle - 2,
      phase: sec * 6.2,
    }
  }
  return { pos, ride, walk, cycle, sample }
}
const packed = new T.MeshLambertMaterial({ color: 0xe2eff6 })
export function sledRun(models, coords, count = 3) {
  const group = new T.Group()
  const kids = []
  const grooves = new Batch()
  for (let j = 0; j < count; j++) {
    const route = descent(...coords, (j - (count - 1) / 2) * 3.65)
    const length = Math.hypot(coords[2] - coords[0], coords[3] - coords[1])
    for (const s of [-1, 1])
      for (let i = 0; i < length - 0.5; i += 0.5) {
        const p = route.pos(i, s * 0.21),
          q = route.pos(i + 0.5, s * 0.21),
          h = q.y - p.y
        grooves.box(
          0xdcedfc,
          (p.x + q.x) / 2,
          (p.y + q.y) / 2 - 0.044,
          (p.z + q.z) / 2,
          Math.hypot(h, 0.5) + 0.01,
          0.026,
          0.097,
          Math.atan2(q.z - p.z, q.x - p.x),
          packed,
          Math.atan2(h, 0.5),
        )
      }
    const board = object(group, (b) => sleigh(b))
    const rider = object(board, (b) => seatedChild(b, 0, j + 1))
    const walker = object(group, (b) => {
      person(b, 0, 0, 0, j + 1, 0, false, 0.66, false, true, false, { sleeves: true, tow: true })
      b.add('ball', j % 2 ? 0xffbd25 : 0xf75345, 0, 1.18, 0, 0.32, 0.28, 0.32)
      b.add('ball', 0xfff8e4, 0, 1.33, 0, 0.118, 0.118, 0.118)
    })
    const rope = object(group, (b) => b.box(0x684528, 0, 0, 0, 1, 0.034, 0.034))
    const feet = [-1, 1].map((s) => {
      const leg = object(walker, (b) => b.add('body', 0x283e51, 0, -0.124, 0, 0.119, 0.29, 0.118))
      const knee = object(leg, (b) => {
        b.add('body', 0x283e51, 0, -0.113, 0, 0.105, 0.276, 0.106)
        b.add('body', 0x9c5334, 0.042, -0.233, 0, 0.214, 0.124, 0.139)
      })
      knee.position.y = -0.246
      leg.userData.knee = knee
      leg.position.set(0, 0.52, s * 0.084)
      return leg
    })
    kids.push({ route, board, rider, walker, feet, rope })
  }
  grooves.finish(group, false)
  models.push({
    group,
    visitor: true,
    update(view, t) {
      group.visible = view.d < 910 && Math.hypot(view.x - coords[0], view.z - coords[1]) < 610
      if (!group.visible) return
      kids.forEach(({ route, board, rider, walker, feet, rope }, j) => {
        const p = route.sample(t + (j * route.cycle) / count)
        const c = Math.cos(p.heading),
          s = Math.sin(p.heading)
        board.position.set(p.x, p.y, p.z)
        board.rotation.set(0, -p.heading, p.pitch, 'YXZ')
        rider.visible = p.riding
        walker.visible = rope.visible = !p.riding
        if (p.riding) {
          rider.rotation.z = -p.pitch * 0.47 + 0.05 * Math.sin(4 * t + j)
          rider.rotation.x = 0.06 * Math.sin(3 * t + j)
          return
        }
        const X = p.x + c * 1.52,
          Z = p.z + s * 1.52,
          Y = elevationAt(X, Z) + 0.22
        walker.position.set(X, Y, Z)
        walker.rotation.y = -p.heading
        walker.rotation.z = p.walking ? -0.15 : -0.04
        feet.forEach((f, i) => {
          const phase = p.phase + i * Math.PI
          f.rotation.z = p.walking ? 0.26 + 0.52 * Math.sin(phase) : 0.1
          f.userData.knee.rotation.z = p.walking ? -0.26 - 0.63 * Math.max(0, Math.cos(phase)) : -0.11
        })
        const a = board.localToWorld(new T.Vector3(0.55, 0.29, 0))
        const b = walker.localToWorld(new T.Vector3(-0.193, 0.568, 0.164))
        rope.position.lerpVectors(a, b, 0.5)
        rope.scale.x = a.distanceTo(b)
        rope.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), b.sub(a).normalize())
      })
    },
  })
}
// Try a straight descent through open park ground. Reject water, streets,
// sports pitches, buildings and any significant uphill section.
export function parkSlope(parks, avoid) {
  for (const ring of parks || []) {
    const xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1])
    const x0 = Math.min(...xs),
      z0 = Math.min(...zs),
      x1 = Math.max(...xs),
      z1 = Math.max(...zs)
    if (x1 - x0 < 36 || z1 - z0 < 36) continue
    for (let i = 0; i < 36; i++) {
      const x = x0 + ((x1 - x0) * ((i % 6) + 0.5)) / 6,
        z = z0 + ((z1 - z0) * (Math.floor(i / 6) + 0.5)) / 6
      if (!inside(x, z, ring)) continue
      const top = elevationAt(x, z),
        dx = elevationAt(x - 12, z) - elevationAt(x + 12, z),
        dz = elevationAt(x, z - 12) - elevationAt(x, z + 12)
      const run = Math.hypot(dx, dz)
      if (run < 1.32 * reliefScale) continue
      const u = x + (30 * dx) / run,
        v = z + (30 * dz) / run,
        drop = (top - elevationAt(u, v)) / reliefScale
      if (drop < 2.2 || drop > 10) continue
      let clear = true,
        last = top
      for (let j = 0; j <= 10 && clear; j++) {
        const X = x + ((u - x) * j) / 10,
          Z = z + ((v - z) * j) / 10,
          y = elevationAt(X, Z)
        if (!inside(X, Z, ring) || y > last + 0.08 || avoid(X, Z, 5)) clear = false
        last = y
      }
      if (clear) return [x, z, u, v]
    }
  }
}
