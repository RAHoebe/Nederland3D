import * as T from 'three'

// One instanced geometry per vehicle style, with the same local axes and
// vertex attributes as the contemporary rolling stock. Forward is +X.
export function vintageModel(name, colour) {
  const pos = [],
    normal = [],
    rgb = [],
    glow = []
  const ink = new T.Color(),
    wheel = 0x25282b,
    brass = 0xd6ac60,
    glass = 0x375364,
    trim = 0xe6d7b6
  function part(geo, col, x, y, z) {
    const { position: p, normal: n } = geo.attributes
    ink.setHex(col)
    for (const i of geo.index.array) {
      pos.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z)
      normal.push(n.getX(i), n.getY(i), n.getZ(i))
      rgb.push(ink.r, ink.g, ink.b)
      glow.push(col === glass ? 0.73 : col === 0xffeaac ? 1 : 0)
    }
    geo.dispose()
  }
  const box = (col, x, y, z, w, h, d) => part(new T.BoxGeometry(w, h, d), col, x, y, z)
  function cylinder(col, x, y, z, r, h, axis = 'y', top = r) {
    const shape = new T.CylinderGeometry(top, r, h, 12)
    if (axis === 'x') shape.rotateZ(-Math.PI / 2)
    if (axis === 'z') shape.rotateX(Math.PI / 2)
    part(shape, col, x, y, z)
  }
  function axle(x, r, d) {
    for (const s of [-1, 1]) {
      cylinder(wheel, x, r, d * s, r, r * 0.49, 'z')
      cylinder(0x935039, x, r, (d + r * 0.26) * s, r * 0.69, r * 0.06, 'z')
      cylinder(brass, x, r, (d + r * 0.32) * s, r * 0.21, r * 0.08, 'z')
    }
  }
  function cabin(x, width, base, height, depth, n, paint) {
    box(paint, x, base + height * 0.48, 0, width, height * 0.96, depth)
    box(trim, x, base + height * 0.44, 0, width + 0.04, 0.08, depth + 0.045)
    box(wheel, x, base + height, 0, width + 0.16, 0.17, depth + 0.15)
    for (const sign of [-1, 1]) {
      for (let j = 0; j < n; j++)
        box(
          glass,
          x + ((j + 0.5) / n - 0.5) * width,
          base + height * 0.7,
          sign * depth * 0.5,
          (width / n) * 0.77,
          height * 0.39,
          0.045,
        )
      box(glass, x + width * 0.5, base + height * 0.7, sign * depth * 0.23, 0.05, height * 0.39, depth * 0.39)
    }
  }
  const loco = name === 'sprFront'
  if (loco) {
    box(wheel, 0, 1.08, 0, 19.92, 0.48, 2.7)
    box(0xa63624, 9.85, 1.09, 0, 0.32, 0.5, 2.83)
    for (const x of [-8.35, -6.45, -4.55, 7.15, 8.7]) axle(x, 0.55, 1.03)
    for (const x of [-0.7, 1.53, 3.76, 5.99]) axle(x, 0.96, 1.14)
    for (const s of [-1, 1]) {
      box(0xb9b7a4, 2.67, 0.76, s * 1.48, 7.3, 0.14, 0.12)
      cylinder(0xffeaac, 9.71, 1.69, s * 0.9, 0.2, 0.26, 'x')
    }
    cabin(-2.41, 2.63, 1.3, 2.85, 2.79, 2, 0x243f37)
    box(0x27483b, -7.03, 2.11, 0, 5.45, 1.8, 2.64)
    box(wheel, -7, 3.05, 0, 5.2, 0.39, 2.14)
    cylinder(0x304f43, 3.5, 2.69, 0, 1.08, 9.6, 'x')
    for (const x of [0.25, 2.65, 5.05, 7.45]) cylinder(brass, x, 2.69, 0, 1.106, 0.084, 'x')
    cylinder(wheel, 8.29, 2.69, 0, 1.12, 2.25, 'x')
    cylinder(0x424447, 9.45, 2.69, 0, 0.89, 0.16, 'x')
    cylinder(brass, 9.57, 2.69, 0, 0.19, 0.15, 'x')
    cylinder(wheel, 8, 4, 0, 0.28, 1.24, 'y', 0.46)
    cylinder(wheel, 8, 4.59, 0, 0.51, 0.16)
    cylinder(brass, 3.6, 3.7, 0, 0.45, 0.86, 'y', 0.34)
  } else if (name === 'spr' || name.startsWith('valley')) {
    const tram = name.startsWith('valley')
    box(wheel, 0, 0.89, 0, 20, 0.32, 2.58)
    for (const x of [-8, -6.1, 6.1, 8]) axle(x, 0.49, 1.04)
    cabin(0, 19.45, 1, 2.78, 2.72, tram ? 10 : 12, tram ? 0x804832 : 0x274d42)
    box(0x696b65, 0, 3.96, 0, 18.55, 0.29, 2.3)
    for (const x of [-9, 9]) box(0x926340, x, 1.93, 0, 0.95, 1.95, 2.78)
  } else {
    const bus = name === 'bus'
    box(wheel, 0, 0.54, 0, bus ? 10.3 : 4.15, 0.22, bus ? 2.16 : 1.55)
    axle(bus ? -3.24 : -1.38, bus ? 0.52 : 0.4, bus ? 1.08 : 0.81)
    axle(bus ? 3.9 : 1.51, bus ? 0.52 : 0.4, bus ? 1.08 : 0.81)
    cabin(
      bus ? -0.9 : -0.64,
      bus ? 8.21 : 2.55,
      0.65,
      bus ? 2.26 : 1.25,
      bus ? 2.33 : 1.54,
      bus ? 8 : 2,
      colour,
    )
    const hood = bus ? 4.06 : 1.3,
      front = bus ? 4.96 : 2
    box(colour, hood, bus ? 1.11 : 0.93, 0, bus ? 1.83 : 1.42, bus ? 1.07 : 0.72, bus ? 1.59 : 1.18)
    box(0x282e2e, front, bus ? 1.11 : 0.92, 0, 0.09, bus ? 0.92 : 0.6, bus ? 1.31 : 0.87)
    for (let j = -3; j <= 3; j++)
      box(brass, front + 0.051, bus ? 1.11 : 0.92, j * (bus ? 0.17 : 0.11), 0.034, bus ? 0.82 : 0.55, 0.031)
    for (const s of [-1, 1]) {
      cylinder(0xffeaac, front - 0.05, bus ? 1.27 : 1.01, s * (bus ? 0.93 : 0.75), 0.148, 0.174, 'x')
      box(wheel, hood, 0.8, s * (bus ? 1.01 : 0.74), bus ? 1.84 : 1.42, 0.15, 0.39)
    }
  }
  const geo = new T.BufferGeometry()
  for (const [key, values] of Object.entries({
    position: pos,
    normal,
    color: rgb,
    glow,
    finishType: glow.map(() => 0),
  }))
    geo.setAttribute(
      key,
      new T.Float32BufferAttribute(values, key === 'glow' || key === 'finishType' ? 1 : 3),
    )
  geo.computeBoundingSphere()
  return geo
}

// Coupled gait, drawbars and a bench with a seated driver.
export function horseCart(part, phase) {
  const hide = 0x875338,
    wood = 0x965e34,
    black = 0x342724
  part(wood, -1, 0.78, 0, 1.9, 0.28, 1.34)
  part(0x6b4230, -1.34, 1.05, 0, 1.14, 0.36, 1.19)
  part(0x33404a, -0.4, 1.32, 0, 0.38, 0.77, 0.45)
  part(0xe4b48c, -0.4, 1.86, 0, 0.32, 0.32, 0.32)
  part(black, -0.4, 2.04, 0, 0.4, 0.15, 0.39)
  part(hide, 1.06, 1.24, 0, 1.55, 0.64, 0.61)
  part(hide, 1.75, 1.64, 0, 0.49, 0.95, 0.48, -0.4)
  part(hide, 2.12, 1.99, 0, 0.66, 0.34, 0.33, -0.28)
  part(black, 2.38, 1.87, 0, 0.23, 0.21, 0.32)
  part(black, 0.24, 1.03, 0, 0.16, 0.9, 0.18, -0.21)
  for (const s of [-1, 1]) {
    part(black, 1.83, 2.22, 0.13 * s, 0.1, 0.23, 0.08)
    part(wood, 0.51, 1.1, 0.39 * s, 1.99, 0.105, 0.1, 0.1)
    part(black, 0.77, 1.64, 0.26 * s, 2.25, 0.04, 0.04, 0.2)
    for (const x of [-1.59, -0.41]) {
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4 - phase
        part(
          black,
          x + 0.41 * Math.cos(a),
          0.46 + 0.41 * Math.sin(a),
          s * 0.7,
          0.36,
          0.1,
          0.118,
          a + Math.PI / 2,
        )
        if (j % 2 === 0) part(wood, x, 0.46, s * 0.7, 0.8, 0.07, 0.07, a)
      }
    }
    for (const j of [-1, 1]) {
      const t = phase * 1.6 + (s * j < 0 ? Math.PI : 0),
        swing = Math.sin(t) * 0.43
      const x = 1.09 + j * 0.51
      part(hide, x + 0.26 * Math.sin(swing), 0.85, 0.2 * s, 0.17, 0.59, 0.16, swing)
      const dx = x + 0.52 * Math.sin(swing),
        lift = Math.max(0, Math.cos(t)) * 0.18
      part(black, dx, 0.32 + lift * 0.5, 0.2 * s, 0.123, 0.61 - lift, 0.132)
      part(black, dx + 0.05, 0.067 + lift, 0.2 * s, 0.24, 0.13, 0.16)
    }
  }
}
