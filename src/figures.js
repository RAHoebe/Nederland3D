import { figure } from './mens.js'
import * as T from 'three'
import { Batch, generator, geometries } from './geometry.js'
import { fit } from './cartoon.js'
export function object(parent, fn) {
  const node = new T.Group(),
    b = new Batch()
  if (fn) fn(b)
  b.finish(node, false)
  parent.add(node)
  return node
}
export function local(b, x, y, z, a = 0, scale = 1) {
  const c = Math.cos(a),
    s = Math.sin(a)
  return (col, u, v, w, l, h, d, k = 0, r = 0, type = 'box') =>
    b.add(
      type,
      col,
      x + scale * (u * c - w * s),
      y + scale * v,
      z + scale * (u * s + w * c),
      scale * l,
      scale * h,
      scale * d,
      a + k,
      undefined,
      r,
    )
}
export const colors = [0xf65a39, 0x1386bc, 0xf1ba27, 0xd64672, 0x74b046, 0x4562b8, 0xf68f23, 0x018378]
export function person(
  b,
  x,
  y,
  z,
  i = 0,
  a = 0,
  sit = false,
  size = 1,
  arms = false,
  walking = false,
  grip = false,
  motion = {},
) {
  const f = local(b, x, y, z, a, size)
  figure((col, u, v, w, l, h, d, angle = 0) => f(col, u, v, w, l, h, d, 0, angle, 'body'), i, {
    sit,
    arms,
    walking,
    grip,
    detail:
      b.portrait && Math.hypot(x - b.portrait.x, z - b.portrait.z) < 86
        ? 2
        : sit || size < 1 || walking || motion.stride > 0
          ? true
          : 'simple',
    ...motion,
  })
}
// Small articulated figures for changing poses in rides. Reuse the same
// instance buffer through each cycle, also when the passenger boards again.
const costume = new T.MeshLambertMaterial({ flatShading: true })
export function movingFigure(parent, id, size, sit = false) {
  const mesh = new T.InstancedMesh(geometries.body, costume, 52)
  mesh.frustumCulled = false
  const node = new T.Group(),
    matrix = new T.Matrix4(),
    scale = new T.Vector3(),
    color = new T.Color()
  node.add(mesh)
  parent.add(node)
  function emit(col, x, y, z, w, h, d, angle = 0) {
    matrix
      .makeRotationZ(angle)
      .scale(scale.set(w * size, h * size, d * size))
      .setPosition(x * size, y * size, z * size)
    mesh.setMatrixAt(mesh.count, matrix)
    mesh.setColorAt(mesh.count++, color.setHex(col))
  }
  node.pose = (phase) => {
    mesh.count = 0
    figure(emit, id, {
      phase,
      detail: 2,
      sit,
      grip: sit,
      kick: sit ? 0.39 + 0.73 * Math.sin(phase) : 0,
      stride: sit ? 0 : 0.93,
    })
    mesh.instanceColor.needsUpdate = mesh.instanceMatrix.needsUpdate = true
  }
  node.pose(0)
  return node
}
export function queue(parent, x, z, a, count) {
  const b = new Batch(),
    people = []
  const f = local(b, x, 0, z, a)
  const length = Math.ceil(count / 2) * 1.44 + 1
  f(0xc3b9a2, length * 0.5, 0.135, 0.7, length + 0.8, 0.16, 3.55)
  for (let row = 0; row < 3; row++) {
    f(0x48576a, length / 2, 1.08, row * 1.43 - 0.72, length, 0.077, 0.081)
    for (let i = 0; i < length; i += 2.65) f(0x657484, i, 0.64, row * 1.43 - 0.72, 0.082, 1, 0.082)
  }
  b.finish(parent, false)
  const rand = generator(Math.round(31 * x + 119 * z + count * 471))
  const next = [0.53 + rand() * 0.45, 0.68 + rand() * 0.64]
  for (let i = 0; i < count; i++) {
    const row = i % 2,
      child = rand() < 0.33,
      dir = row ? 0 : Math.PI
    const u = next[row],
      v = row * 1.43 + (rand() - 0.5) * 0.51
    next[row] += 0.99 + rand() * 0.58 + (rand() > 0.8 ? 0.55 : 0)
    if (u > length - 0.25) continue
    const p = object(parent, (b) =>
      person(
        b,
        0,
        0,
        0,
        Math.floor(rand() * 80),
        dir + rand() * 1.04 - 0.52,
        false,
        child ? 0.56 + rand() * 0.23 : 0.88 + rand() * 0.16,
      ),
    )
    p.rotation.y = -a
    people.push({ p, u0: u, v, phase: rand() * 6.28, still: rand() < 0.46 })
  }
  return (t) => {
    for (const { p, u0, v, phase, still } of people) {
      const u = u0 + (still ? 0 : 0.095 * Math.sin(0.69 * t + phase))
      p.position.set(
        x + u * Math.cos(a) - v * Math.sin(a),
        0.22 + (still ? 0 : 0.018 * Math.sin(3 * t + phase)),
        z + u * Math.sin(a) + v * Math.cos(a),
      )
      p.scale.set(...fit(1.34, 1.6, 1.48))
    }
  }
}
