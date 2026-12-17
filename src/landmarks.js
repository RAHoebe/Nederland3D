import * as T from 'three'
import { Batch, light, generator } from './geometry.js'

function board(group, text, x, y, z, w, h, color = '#124482') {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = Math.round((1024 * h) / w)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = color
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#fff'
  ctx.font = 'bold ' + Math.floor(canvas.height * 0.62) + 'px Arial'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 512, canvas.height * 0.54, 964)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
  mesh.position.set(x, y, z)
  group.add(mesh)
}

export function landmarks(scene) {
  const station = new T.Group()
  station.position.set(-995, 0, 0)
  station.rotation.y = 0.058
  scene.add(station)
  const b = new Batch()
  const steel = 0x284c62,
    cream = 0xffefcf,
    glass = 0x41819b
  b.box(0xcbbc9e, 0, 0.06, 31, 540, 0.23, 91)
  for (const [z, w] of [
    [6.2, 12.7],
    [31.7, 18.3],
    [58.2, 7.5],
  ]) {
    b.box(0x9b8974, -38, 0.73, z, 383, 1.02, w, -0.002)
    b.box(0xe5d6b8, -38, 1.28, z, 383, 0.13, w)
    for (const sign of [-1, 1]) b.box(cream, -38, 1.38, z + sign * (w / 2 - 0.56), 383, 0.06, 0.34)
    for (let x = -207; x < 137; x += 22) {
      b.box(steel, x, 3.8, z, 0.41, 5, 0.41)
      b.box(steel, x, 6.1, z, 0.46, 0.35, Math.min(w - 1, 9))
      b.box(0xeb8b37, x + 2, 1.87, z, 3.6, 0.64, 1.2)
      b.box(0x205492, x - 3, 3.8, z, 3.4, 1.15, 0.42)
      b.box(0x819199, x - 3, 2.4, z, 0.15, 2.5, 0.15)
    }
    const roof = Math.min(10, w - 0.8)
    for (const x of [-135, -83, -31, 21]) {
      b.box(0x385573, x, 6.62, z, 50, 0.57, roof)
      b.box(0x7e9cad, x, 6.95, z, 49.8, 0.18, roof - 0.4)
      b.box(0xc5e7ee, x, 7.1, z, 49, 0.16, 2.2)
      for (let i = -23; i <= 24; i += 5) b.box(0xbed0ca, x + i, 7.23, z, 0.19, 0.16, roof)
    }
  }
  for (const z of [-3, 17.4, 45.6, 64.4]) {
    for (let x = -214; x <= 120; x += 46) {
      b.box(0x607282, x, 7.8, z, 0.18, 0.18, 46, Math.PI / 2)
    }
  }
  for (let x = -218; x < 156; x += 46) {
    for (const z of [-9, 31, 70]) b.box(0x607282, x, 4.6, z, 0.4, 9, 0.4)
    b.box(0x5b6b76, x, 9, 30, 0.4, 0.42, 80)
    for (const z of [-3, 17.4, 45.6, 64.4]) b.box(0x394756, x, 8.35, z, 0.12, 1.3, 0.12)
  }
  // Passenger bridge and concourse spanning the tracks.
  for (const z of [6, 31, 58]) {
    b.box(steel, -124, 6, z, 13, 12, 4)
    b.box(0xd0ccc1, -104, 4.4, z, 27, 6.2, 3.7)
  }
  b.box(0xede1c5, -124, 11.4, 29, 25, 1.1, 110)
  b.box(glass, -124, 14.4, 29, 24, 5.6, 110)
  for (let z = -25; z <= 84; z += 4) b.box(cream, -124, 14.2, z, 24.5, 6, 0.22)
  b.box(steel, -124, 17.6, 29, 27, 1, 113)
  b.box(0xb7dbe0, -124, 18.2, 29, 14, 0.36, 112)
  for (let z = -23; z <= 85; z += 6) b.box(cream, -124, 18.5, z, 16, 0.22, 0.21)
  b.box(0xb75e3f, -113, 7.9, 86, 75, 15.8, 25)
  b.box(cream, -113, 16.3, 86, 76, 1, 26)
  b.box(glass, -110, 7.9, 99, 53, 13, 1.8)
  for (let x = -136; x < -80; x += 4) b.box(cream, x, 7, 100, 0.48, 14, 0.37)
  b.box(steel, -110, 12.5, 101, 46, 4.1, 0.64)
  board(station, 'Amersfoort Centraal', -110, 12.5, 101.4, 44, 4.1)
  b.box(0xe7d8bd, 33, 0.045, 121, 139, 0.1, 41, -0.04)
  for (let i = 0; i < 5; i++) {
    const x = 9 + i * 8
    b.box(cream, x, 1, 117, 1.65, 1.5, 17, 0.42)
    b.box(steel, x, 3, 117, 0.38, 5, 0.38)
    b.box(0x35768f, x, 5.4, 117, 3.6, 0.5, 16, 0.42)
  }
  dressStation(b, station, board)
  b.finish(station)

  const city = new Batch()
  function tower(x, z, w, h) {
    city.box(0xbc774e, x, h / 2, z, w, h, w)
    for (let i = 0; i < 4; i++) {
      const y = h * (0.25 + i * 0.23)
      city.box(0xffdb9f, x, y, z, w + 0.9, 1.2, w + 0.9)
      city.box(steel, x, y - 4, z, w + 0.16, 5.8, w * 0.29)
      city.box(steel, x, y - 4, z, w * 0.29, 5.8, w + 0.16)
    }
    city.add('cap', 0x335365, x, h + 8, z, w * 1.14, 16, w * 1.14)
    city.add('pillar', 0x374957, x, h + 20, z, w * 0.42, 11, w * 0.42)
    city.add('pine', 0x398282, x, h + 30, z, w * 0.65, 14, w * 0.65)
    city.add('pillar', 0xffca52, x, h + 38, z, 0.6, 6, 0.6, 0, light)
    city.add('ball', 0xefac35, x, h + 41, z, 1.7, 1.7, 1.7)
  }
  tower(15, -131, 15, 57)
  const gate = new T.Group()
  gate.position.set(-114, 0, -557)
  gate.rotation.y = -0.63
  scene.add(gate)
  const k = new Batch()
  for (const x of [-15, 15]) {
    k.add('pillar', 0xb85838, x, 7, 0, 10, 14, 10)
    k.add('pine', 0x324760, x, 20, 0, 11.4, 14, 11.4)
    k.box(0x3e3540, x, 8, 0, 1.8, 3, 10.3)
  }
  k.box(0xc46b40, 0, 10, 0, 26, 6, 8)
  k.add('roof', 0x405269, 0, 13, 0, 9, 6, 26, Math.PI / 2)
  k.finish(gate)
  // Small platforms at Hoevelaken.
  for (const z of [-1394, -1375]) {
    city.box(cream, 4825, 0.78, z, 160, 1.35, 5, 0.115)
    city.box(steel, 4825, 5, z, 28, 0.54, 4.8, 0.115)
    for (const x of [-10, 10]) city.box(steel, 4825 + x, 3, z + x * 0.115, 0.32, 4, 0.32)
  }
  const sign = new T.Group()
  sign.position.set(2495, 7.3, -1746)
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
    city.box(steel, x, 2.4, -1394 + i, 0.18, 4, 0.18)
    city.box(0xffaf3c, x, 1.6, -1395 + i, 3, 0.34, 0.8)
  }
  board(scene, 'Hoevelaken', 4811, 4.1, -1396, 13, 2.3)
  city.finish(scene)
}
function dressStation(b, station, board) {
  const rand = generator(217)
  const choose = (options) => options[Math.floor(rand() * options.length)]
  const greens = [0x88bf31, 0x3f9647, 0x268456, 0x61aa36, 0xc0d82f, 0xee8f99]
  const coats = [0xee6225, 0x285396, 0xf6b125, 0x416242, 0xc3413e, 0x3086aa, 0x743c71]
  function tree(x, z, h) {
    const color = choose(greens)
    b.add('pillar', 0x805034, x, h * 0.26, z, 0.62, h * 0.48, 0.62)
    b.add('ball', color, x, h * 0.72, z, h * 0.68, h * 0.78, h * 0.65)
    b.add('ball', color, x + h * 0.25, h * 0.56, z + 0.31, h * 0.56, h * 0.56, h * 0.52)
    b.add('ball', color, x - h * 0.23, h * 0.57, z + 0.6, h * 0.5, h * 0.53, h * 0.49)
  }
  for (let x = -190; x < 201; x += 9) {
    if (x > -73 && x < 94) {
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
    if (x > -33 && x < 98) {
      tree(x, -20 - rand() * 5, 9 + rand() * 7)
      tree(x, -33 - rand() * 6, 7 + rand() * 9)
    }
  }
  for (let i = 0; i < 65; i++) tree(-164 + rand() * 290, -98 - rand() * 18, 6 + rand() * 10)
  b.box(0xdac6a0, 13, 0.08, 88, 157, 0.085, 6)
  for (let x = -59; x < 86; x += 15) {
    b.box(0x375369, x, 3.55, 85, 0.23, 7, 0.23)
    b.add('ball', 0xffefb4, x, 7.15, 85, 1.13, 0.97, 1.13, 0, light)
    b.box(0x995332, x + 4, 0.74, 85, 4, 0.39, 1)
  }
  for (let i = 0; i < 10; i++) b.box(0xfffce1, -5, 0.21, 96 + 2.35 * i, 5.4, 0.03, 0.77)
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
  clock.position.set(-80, 13.4, 99.5)
  station.add(clock)
  for (let i = 0; i < 5; i++) {
    const x = 3 + i * 8.15
    board(station, 'B' + (i + 1), x, 4.55, 124, 1.84, 1.34)
  }
}
