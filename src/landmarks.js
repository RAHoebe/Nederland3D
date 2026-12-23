import { centraal, lieveVrouw } from './amersfoort.js'
import {squareSurface} from './sneeuwpad.js'
import * as T from 'three'
import { Batch, light, generator, painted, windowGlass } from './geometry.js'

export function board(group, text, x, y, z, w, h, color = '#124482', ink = '#fff') {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = Math.round((1024 * h) / w)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = color
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = ink
  ctx.font = 'bold ' + Math.floor(canvas.height * 0.62) + 'px Arial'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 512, canvas.height * 0.54, 964)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
  mesh.position.set(x, y, z)
  group.add(mesh)
  return mesh
}

export function landmarks(scene) {
  const station = new T.Group()
  station.position.set(-995, 0, 0)
  station.rotation.y = 0.058
  scene.add(station)
  const b = new Batch()
  b.box(0xcbb9a5, 21, 0.03, 117, 322, 0.115, 80,0,squareSurface)
  b.box(0xd0b398, 97, 0.064, 104, 161, 0.064, 53,0,squareSurface)
  for (let i = -12; i <= 12; i++) b.box(0xe4c799, 103 + i * 3.1, 0.105, 103, 0.13, 0.021, 25)
  for (let i = 0; i < 5; i++) {
    b.box(0x877363, -100 + i * 9, 0.11, 97, 8, 0.13, 25, 0.45)
  }
  const steel = 0x284c62,
    cream = 0xffefcf,
    glass = 0x41819b
  b.box(0xcbbc9e, 0, 0.06, 31, 540, 0.23, 91)
  for (const [z, w] of [
    [6.45, 11.6],
    [30.8, 17.9],
    [57.8, 6.7],
  ]) {
    if (z === 57.8) {
      // The outside edge follows the curve of track 1.
      for (let x = -232; x < 124; x += 2) {
        const edge = 68.5 - Math.max(-65, x) * 0.078
        const width = edge - 54.5
        b.box(0x9b8974, x, 0.73, 54.5 + width / 2, 2.1, 1.02, width)
        b.box(0xe5d6b8, x, 1.28, 54.5 + width / 2, 2.1, 0.13, width)
        for (const v of [55, edge - 0.5]) b.box(cream, x, 1.38, v, 2.1, 0.06, 0.33)
      }
    } else {
      b.box(0x9b8974, -38, 0.73, z, 372, 1.02, w, -0.002)
      b.box(0xe5d6b8, -38, 1.28, z, 372, 0.13, w)
      for (const sign of [-1, 1]) b.box(cream, -38, 1.38, z + sign * (w / 2 - 0.56), 383, 0.06, 0.34)
    }
    for (let x = -207; x < 137; x += 22) {
      b.box(steel, x, 3.8, z, 0.41, 5, 0.41)
      b.box(steel, x, 6.1, z, 0.46, 0.35, Math.min(w - 1, 9))
      b.box(0xeb8b37, x + 2, 1.87, z, 3.6, 0.64, 1.2)
      b.box(0x205492, x - 3, 3.8, z, 3.4, 1.15, 0.42)
      b.box(0x819199, x - 3, 2.4, z, 0.15, 2.5, 0.15)
    }
    const roof = Math.min(10, w - 0.8)
    for (const x of [-184, -132, -80, -28, 24, 76]) {
      b.box(0x385573, x, 6.62, z, 50, 0.57, roof)
      b.box(0x7e9cad, x, 6.95, z, 49.8, 0.18, roof - 0.4)
      b.box(0xc5e7ee, x, 7.1, z, 49, 0.16, 2.2)
      for (let i = -23; i <= 24; i += 5) b.box(0xbed0ca, x + i, 7.23, z, 0.19, 0.16, roof)
    }
  }
  // Track 5b extends further east, around the bend towards the Stadsring.
  for (let i = 0; i < 32; i++) {
    const u = i * 4,
      x = 150 + u,
      z = 30.8 - u * 0.114 - u * u * 0.00079
    b.box(0xdacdb7, x, 0.74, z, 4.36, 1.27, Math.max(7, 16 - u * 0.064), -0.114 - 0.00158 * u)
  }
  for (const [text, x, z] of [
    ['1', -80, 59],
    ['2', -60, 55.8],
    ['4a', -105, 37],
    ['4b', 136, 36],
    ['5a', -57, 24],
    ['5b', 244, 9],
    ['6', -61, 10],
    ['7', -88, 3],
  ]) {
    b.box(steel, x, 2.52, z, 0.17, 2.48, 0.17)
    b.box(0x144b86, x, 4.15, z, 3.8, 1.76, 0.18)
    board(station, text, x, 4.15, z + 0.1, 3.8, 1.76)
    board(station, text, x, 4.15, z - 0.1, 3.8, 1.76).rotation.y = Math.PI
  }
  for (const z of [-3, 17.4, 45.6, 64.4]) {
    for (let x = -214; x <= 120; x += 46) {
      b.box(0x607282, x, 7.8, z, 0.18, 0.18, 46, Math.PI / 2)
    }
  }
  for (let x = -218; x < 156; x += 46) {
    for (const z of [-19, 31, 58]) b.box(0x607282, x, 4.6, z, 0.4, 9, 0.4)
    b.box(0x5b6b76, x, 9, 30, 0.4, 0.42, 80)
    for (const z of [-3, 17.4, 45.6, 64.4]) b.box(0x394756, x, 8.35, z, 0.12, 1.3, 0.12)
  }
  // East traverse, glazed barrel roof and the narrow western footbridge.
  for (const [x, span] of [
    [104, 17],
    [-124, 6],
  ]) {
    for (const z of [6, 31, 58]) {
      b.box(steel, x, 5.3, z, span * 0.7, 10.6, 3.8)
      for (let j = 0; j < 14; j++) {
        const h = 10 - j * 0.59
        b.box(0xd0ccc1, x - span / 2 - j * 1.52, h / 2 + 0.63, z, 1.56, h, 3.7)
      }
    }
    b.box(0xede1c5, x, 10.7, 26, span + 1.3, 1.2, 100)
    b.box(glass, x, 13.55, 26, span, 4.7, 100, 0, windowGlass)
    for (let z = -24; z <= 76; z += 3.8) b.box(cream, x, 13.55, z, span + 0.4, 4.8, 0.24)
    b.box(steel, x, 16.1, 26, span + 1.4, 0.61, 102)
    b.box(0xa6d5dc, x, 16.55, 26, span * 0.73, 0.28, 101)
    for (let z = -23; z <= 76; z += 4.5) b.box(cream, x, 16.8, z, span * 0.76, 0.24, 0.21)
  }
  b.box(0x31708a, 104, 15.1, 73, 34, 11.8, 39)
  b.box(0x31708a, 104, 4.64, 83, 34, 9.28, 19)
  for (let x = 87; x <= 121; x += 2) b.box(cream, x, 10.6, 92.7, 0.28, 21.2, 0.43)
  for (let y = 2; y <= 21; y += 2.6) b.box(steel, 104, y, 92.9, 34, 0.18, 0.27)
  for (let i = -9; i <= 9; i++) {
    const y = 21.5 + 5.2 * Math.cos(i * 0.162)
    b.box(0x88c4ce, 104 + i * 1.82, (y + 20) * 0.5, 73, 1.86, y - 20, 39.6)
    b.box(cream, 104 + i * 1.82, y + 0.15, 73, 0.18, 0.36, 40)
    b.box(steel, 104 + i * 1.82, 20 + (y - 20) * 0.5, 92.88, 1.85, y - 20, 0.15)
    b.box(cream, 104 + i * 1.82, 20 + (y - 20) * 0.5, 93, 0.145, y - 20, 0.16)
  }
  for (const sign of [-1, 1]) {
    const x = 104 + sign * 16
    b.box(0xb8553c, x, 15.3, 73, 6.6, 12.2, 41)
    b.box(0xb8553c, x, 4.6, 83, 6.6, 9.2, 21)
    for (let y = 10; y <= 21; y += 3.2) {
      b.box(0xd08255, x, y, 73, 6.98, 0.37, 41.1)
      for (let j = 0; j < 8; j++) {
        b.box(cream, x + 3.36 * sign, y + 1.52, 56 + j * 4.5, 0.28, 2.66, 3.2)
        b.box(glass, x + 3.53 * sign, y + 1.52, 56 + j * 4.5, 0.19, 2.35, 2.88)
      }
    }
    b.box(cream, x, 21.54, 73, 7, 0.6, 41.6)
    for (let i = 0; i < 4; i++) {
      const px = 104 + sign * (25 + 11.5 * i),
        pz = 81 - i * i * 0.16
      b.box(0xbd603f, px, 6.48, pz, 11.65, 12.95, 15)
      b.box(cream, px, 13.2, pz, 11.82, 0.54, 15.46)
      b.box(0x647981, px, 13.54, pz, 10.71, 0.23, 13.99)
      for (let k = 0; k < 4; k++) b.box(0x364d62, px, 13.77, pz - 4.2 + k * 2.8, 8.85, 0.29, 2.47)
      for (const y of [2.4, 6.8, 10.2]) {
        for (let j = -1; j < 2; j++) {
          b.box(cream, px + 5.88 * sign, y, pz + j * 4, 0.26, 2.8, 3.1)
          b.box(glass, px + 6.04 * sign, y, pz + j * 4, 0.12, 2.43, 2.85)
        }
        b.box(glass, px, y, pz + 7.54, 10.71, 2.52, 0.23, 0, y === 2.4 ? windowGlass : undefined)
        b.box(cream, px, y - 1.42, pz + 7.6, 11.55, 0.29, 0.56)
        for (let v = -4; v <= 4; v += 2) b.box(steel, px + v, y, pz + 7.77, 0.13, 2.62, 0.17)
      }
    }
  }
  b.box(steel, 104, 11.8, 93.64, 24, 3.17, 0.77)
  board(station, 'Amersfoort Centraal', 104, 11.8, 94.08, 23.96, 3.12)
  b.box(steel, 104, 5.9, 95, 30, 0.5, 6)
  for (let x = 93; x <= 115; x += 3.66) b.box(cream, x, 3, 97, 0.37, 6, 0.37)
  // Office frontage and the bicycle racks on the Piet Mondriaanplein side.
  for (let i = 0; i < 10; i++) {
    const x = 96 + i * 16,
      z = -29 - 0.14 * (i - 4) ** 2
    const h = i === 3 ? 36 : 20 + 3 * (i % 2)
    b.box(0x95604b, x, h / 2, z, 16.18, h, 17)
    b.box(0xc8bcaa, x, h + 0.19, z, 16.7, 0.45, 17.41)
    for (let y = 2.8; y < h - 1; y += 3.51) b.box(0x355465, x, y, z, 16.25, 2.24, 17.35)
    for (let u = -7; u < 8; u += 2.5) b.box(0xc2b39a, x + u, h / 2, z, 0.24, h, 17.62)
    b.box(0x32536d, x, h + 0.59, z, 12, 0.54, 8.5)
  }
  for (let i = 0; i < 5; i++) {
    const z = -50 - 4 * i
    b.box(0x7b8583, 149, 0.35, z, 54, 0.36, 2.54)
    for (let j = 0; j < 48; j++) {
      b.box(j % 5 === 0 ? 0xb54b35 : steel, 123 + j * 1.08, 1.04, z, 0.36, 1.12, 1.82, 0.22)
    }
  }
  b.box(0xe7d8bd, 33, 0.045, 121, 139, 0.1, 41, -0.04,squareSurface)
  for (let i = 0; i < 5; i++) {
    const x = 9 + i * 8
    b.box(cream, x, 0.22, 117, 1.65, 0.25, 17, 0.42)
    b.box(steel, x - 3.1, 2.4, 124, 0.12, 4.59, 0.12)
    b.box(0x244375, x - 3.1, 4.55, 123.91, 1.94, 1.43, 0.14)
    b.box(steel, x, 3, 117, 0.38, 5, 0.38)
    b.box(0x35768f, x, 5.4, 117, 3.6, 0.5, 16, 0.42)
  }
  centraal(b, station, board)
  dressStation(b, station, board)
  b.finish(station)

  const city = new Batch()
  lieveVrouw(scene)
  // Lieve Vrouwekerkhof, terraces and the edge of the canal.
  city.box(0xd0ae90, 42, 0.038, -150, 91, 0.092, 40, -0.42,squareSurface)
  for (let i = 0; i < 8; i++) {
    const x = 27 + i * 5,
      z = -115 - i * 2.35
    city.add('boom' + (i % 2), 0xffffff, x, 0, z, 8, 11, 8, i, painted)
    city.add('pillar', 0x563e31, x, 0.43, z - 6, 1.56, 0.88, 1.56)
    city.add('pillar', 0x90663a, x, 1.6, z - 6, 0.15, 3, 0.15)
    city.add('cap', i % 2 === 0 ? 0xc85533 : 0xffe6bc, x, 3.35, z - 6, 3.9, 0.95, 3.9, 0.22)
  }
  for (const [x, z] of [
    [-31, -185],
    [-17, -153],
    [0.2, -117],
    [14, -87],
  ]) {
    city.box(0xb5967c, x, 0.39, z, 1.68, 0.78, 35, -0.429)
    city.box(0xf0cd91, x, 0.87, z, 1.77, 0.2, 35, -0.429)
    city.box(steel, x, 1.69, z, 0.08, 0.08, 35, -0.429)
    for (let i = -16; i < 17; i += 2)
      city.add('pillar', steel, x + i * 0.416, 1.26, z + i * 0.91, 0.091, 0.93, 0.091)
    for (let i = -14; i <= 14; i += 7) {
      city.add('pillar', steel, x + i * 0.416, 2.38, z + i * 0.91, 0.22, 4.7, 0.22)
      city.add('ball', 0xffe3a9, x + i * 0.416, 4.99, z + i * 0.91, 0.9, 1.12, 0.9, 0, light)
    }
  }
  const gate = new T.Group()
  gate.position.set(-121, 0, -553)
  gate.rotation.y = 0.78
  scene.add(gate)
  const k = new Batch()
  for (const x of [-15, 15]) {
    k.add('pillar', 0xb85838, x, 7, 0, 10, 14, 10)
    k.add('pine', 0x324760, x, 20.55, 0, 11.8, 13.42, 11.8)
    k.box(0x3e3540, x, 8, 0, 1.8, 3, 10.3)
  }
  k.box(0xc46b40, 0, 10, 0, 26, 6, 8)
  k.add('roof', 0x405269, 0, 13, 0, 9, 6, 26, Math.PI / 2)
  for (const x of [-15, 15]) {
    for (const y of [2, 11, 13.69]) k.add('pillar', 0xe8a679, x, y, 0, 10.59, 0.47, 10.59)
    k.add('pillar', 0xffbf32, x, 27, 0, 0.24, 2.45, 0.24)
    k.add('ball', 0xffbf32, x, 28, 0, 0.85, 0.85, 0.85)
  }
  for (let j = -3; j <= 3; j++) k.box(0x423e3e, j * 2.75, 10, 0, 0.79, 2.8, 8.26)
  // Brick arch and dressed stone voussoirs, with two recessed gate doors.
  const profile = new T.Shape()
  profile.moveTo(-10.7, 8)
  profile.lineTo(-10.7, 0.1)
  profile.lineTo(-8.35, 0.1)
  profile.lineTo(-8.35, 1.8)
  profile.bezierCurveTo(-8.35, 9.1, 8.35, 9.1, 8.35, 1.8)
  profile.lineTo(8.35, 0.1)
  profile.lineTo(10.7, 0.1)
  profile.lineTo(10.7, 8)
  profile.closePath()
  const arch = new T.Mesh(
    new T.ExtrudeGeometry(profile, { depth: 7.8, bevelEnabled: false }),
    new T.MeshLambertMaterial({ color: 0xb4603d }),
  )
  arch.castShadow = arch.receiveShadow = true
  arch.position.z = -3.9
  gate.add(arch)
  for (const s of [-1, 1]) {
    k.box(0xbd603d, s * 22.2, 6.32, 0, 9, 4.6, 4.3)
    k.box(0xbd603d, s * 25.4, 2.2, 0, 2.6, 4.4, 4.3)
    k.box(0xdfb07d, s * 22.2, 4.07, 0, 9.3, 0.44, 4.64)
    k.box(0xab9280, s * 21.66, 0.08, 0, 5.21, 0.17, 14.4)
    k.add('roof', 0x405269, s * 22.2, 8.6, 0, 5.1, 3.8, 9.5, Math.PI / 2)
    for (let j = 0; j < 3; j++) {
      k.box(0xffdfad, s * (19.8 + j * 2.35), 5.37, 0, 1.38, 2.1, 4.47)
      k.box(0x484145, s * (19.8 + j * 2.35), 5.37, 0, 1.08, 1.79, 4.62)
    }
    for (const front of [-1, 1]) {
      k.box(0xf8cc8d, 8.54 * s, 1.08, 4.17 * front, 0.57, 1.97, 0.56)
      k.box(0xffe6c6, 9.16 * s, 10, 4.08 * front, 2.22, 3.32, 0.27)
      k.box(0xbd2620, 9.16 * s, 10, 4.25 * front, 1.9, 3.06, 0.14)
      k.box(0xead6af, 9.16 * s, 10, 4.34 * front, 0.43, 3.05, 0.08)
      k.box(0xead6af, 9.16 * s, 10, 4.34 * front, 1.89, 0.43, 0.09)
      for (let i = 0; i < 15; i++) {
        const a = ((i / 14) * Math.PI) / 2
        k.box(0xe5b679, 8.54 * s * Math.cos(a), 1.81 + 5.73 * Math.sin(a), front * 4.06, 0.79, 0.69, 0.34)
      }
    }
  }
  k.box(0x358e9d, 0, 0.088, 0, 18, 0.04, 26)

  k.finish(gate)
  city.finish(scene)
  const platform = new T.Group()
  scene.add(platform)
  const stop = new Batch()
  // Small platforms at Hoevelaken.
  for (const z of [-1394, -1380]) {
    stop.box(cream, 4825, 0.78, z, 160, 1.35, 5, 0.115)
    stop.box(steel, 4825, 5, z, 28, 0.54, 4.8, 0.115)
    for (const x of [-10, 10]) stop.box(steel, 4825 + x, 3, z + x * 0.115, 0.32, 4, 0.32)
  }
  const sign = new T.Group()
  sign.position.set(2495, 8.15, -1746)
  sign.rotation.y = -0.258
  scene.add(sign)
  const gantry = new Batch()
  gantry.box(0x315367, 0, 9.3, 0, 16, 0.47, 0.42)
  for (const x of [-7.6, 7.6]) gantry.box(0x536676, x, 4.7, 0, 0.43, 9.35, 0.43)
  gantry.box(cream, 0, 10.6, 0, 14.4, 3.8, 0.34)
  board(sign, 'A28   Hoevelaken  ↑', 0, 10.6, 0.19, 14, 3.45)
  gantry.finish(sign)
  for (let i = 0; i < 5; i++) {
    const x = 4822 + i * 9
    stop.box(steel, x, 2.4, -1394 + i, 0.18, 4, 0.18)
    stop.box(0xffaf3c, x, 1.6, -1395 + i, 3, 0.34, 0.8)
  }
  board(platform, 'Hoevelaken', 4811, 4.1, -1396, 13, 2.3)
  stop.finish(platform)
  return (year = 2026) => {
    station.visible = year >= 1997
    platform.visible = year >= 2012
    sign.visible = year >= 1962
  }
}
function dressStation(b, station, board) {
  const rand = generator(217)
  const choose = (options) => options[Math.floor(rand() * options.length)]
  const coats = [0xee6225, 0x285396, 0xf6b125, 0x416242, 0xc3413e, 0x3086aa, 0x743c71]
  function tree(x, z, h) {
    b.add(
      'boom' + choose([0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2]),
      0xffffff,
      x,
      0,
      z,
      h * 0.78,
      h,
      h * 0.78,
      rand() * 6.28,
      painted,
    )
  }
  for (let x = -190; x < 201; x += 9) {
    if (x > -73 && x < 32) {
      tree(x, 80 + rand() * 2, 6 + rand() * 4)
      b.box(0x54783b, x, 0.72, 77, 8.7, 1.3, 1.84)
      for (let f = 0; f < 7; f++)
        b.add(
          'ball',
          choose([0xffdb55, 0xeb4c42, 0xfffcdd]),
          x + rand() * 7,
          1.38,
          77 + rand(),
          0.45,
          0.42,
          0.45,
        )
    }
    if (x > -33 && x < 80) {
      tree(x, -20 - rand() * 5, 9 + rand() * 7)
      tree(x, -33 - rand() * 6, 7 + rand() * 9)
    }
  }
  for (let i = 0; i < 65; i++) tree(-164 + rand() * 290, -98 - rand() * 18, 6 + rand() * 10)
  b.box(0xdac6a0, 13, 0.08, 88, 157, 0.085, 6,0,squareSurface)
  for (let x = -59; x < 86; x += 15) {
    b.box(0x375369, x, 3.55, 85, 0.23, 7, 0.23)
    b.add('ball', 0xffefb4, x, 7.15, 85, 1.13, 0.97, 1.13, 0, light)
    b.box(0x995332, x + 4, 0.74, 85, 4, 0.39, 1)
  }
  for (let i = 0; i < 10; i++) b.box(0xfffce1, -5, 0.21, 96 + 2.35 * i, 5.4, 0.03, 0.77)
  for (const x of [51, 60, 134, 143, 152]) {
    b.box(0xa8593c, x, 0.58, 92, 6.1, 1.1, 2.4)
    b.box(0x70a931, x, 1.22, 92, 5.9, 0.37, 2.2)
    tree(x, 92, 8 + rand() * 2.2)
    for (let i = 0; i < 12; i++)
      b.add(
        'ball',
        choose([0xf25035, 0xfabe32, 0xfaede4]),
        x + rand() * 5 - 2.5,
        1.56,
        92 + rand() * 0.95,
        0.41,
        0.37,
        0.45,
      )
  }
  for (let i = 0; i < 28; i++) {
    const x = 85 + rand() * 38,
      z = 95 + rand() * 3
    b.box(0x364058, x, 0.51, z, 0.37, 0.83, 0.33)
    b.box(choose(coats), x, 1.26, z, 0.59, 0.78, 0.42)
    b.add('ball', 0xf3b381, x, 1.87, z, 0.45, 0.5, 0.44)
    b.add('ball', 0x5f3d2c, x, 2.02, z, 0.47, 0.29, 0.45)
  }
  for (let i = 0; i < 96; i++) {
    const x = rand() * 216 - 110
    const platform = choose([6.2, 31.7, 58.2])
    const z = platform + (rand() - 0.5) * (platform === 58.2 ? 4 : 8)
    const h = 1.6 + rand() * 0.36
    b.box(0x33404a, x, 1.39 + h * 0.2, z, 0.33, h * 0.4, 0.26)
    b.box(choose(coats), x, 1.39 + h * 0.57, z, 0.56, h * 0.47, 0.42)
    b.add('ball', choose([0xbe8053, 0xffc88c, 0x985139]), x, 1.39 + h * 0.91, z, 0.44, 0.49, 0.44)
    b.add('ball', 0x52342a, x, 1.39 + h, z, 0.48, 0.26, 0.45)
  }
  for (const [z, label] of [
    [6, '6'],
    [31.7, '4b'],
    [58.2, '2'],
  ]) {
    for (const x of [-62, 59, 103]) {
      b.box(0x253e55, x, 3.65, z, 0.24, 4.6, 0.24)
      board(station, label, x, 5.36, z + 0.24, 1.94, 1.82)
    }
  }
  // The station clock faces the bus square.
  const face = document.createElement('canvas')
  face.width = face.height = 256
  const ctx = face.getContext('2d')
  ctx.translate(128, 128)
  ctx.beginPath()
  ctx.arc(0, 0, 120, 0, Math.PI * 2)
  ctx.fillStyle = '#fffcde'
  ctx.fill()
  ctx.strokeStyle = '#213950'
  ctx.lineWidth = 12
  ctx.stroke()
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = '#213950'
    ctx.fillRect(-5, -102, 10, 19)
    ctx.rotate(Math.PI / 6)
  }
  ctx.beginPath()
  ctx.moveTo(-60, -32)
  ctx.lineTo(0, 0)
  ctx.lineTo(64, -48)
  ctx.stroke()
  const map = new T.CanvasTexture(face)
  map.colorSpace = T.SRGBColorSpace
  const clock = new T.Mesh(new T.PlaneGeometry(5, 5), new T.MeshBasicMaterial({ map, transparent: true }))
  clock.position.set(104, 17.45, 93.5)
  station.add(clock)
  for (let i = 0; i < 5; i++) {
    const x = 5.9 + i * 8
    board(station, 'B' + (i + 1), x, 4.55, 124, 1.84, 1.34)
  }
}
