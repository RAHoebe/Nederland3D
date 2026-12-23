import * as T from 'three'
import campus from '../data/schoolpleinen.json' with { type: 'json' }
import { geometries, windowGlass } from './geometry.js'
import { local } from './figures.js'
import { sign } from './destinations.js'

export const supermarkets = [
  [/albert heijn|^ah\b/i, 'AH', '#0089cf'],
  [/jumbo/i, 'JUMBO', '#ffc629', '#1d1b19'],
  [/^plus\b/i, 'PLUS', '#4f9f25'],
  [/lidl/i, 'LIDL', '#154599', '#ffdd18'],
  [/^aldi\b/i, 'ALDI', '#184caa'],
  [/^dirk\b/i, 'DIRK', '#d62429'],
  [/^boni\b/i, 'BONI', '#d7222b', '#fff374'],
  [/nettorama/i, 'Nettorama', '#143e88', '#ffe333'],
  [/^spar\b/i, 'SPAR', '#008541'],
  [/vomar/i, 'Vomar', '#cf202e'],
  [/hoogvliet/i, 'Hoogvliet', '#14438c'],
  [/poiesz/i, 'Poiesz', '#006440', '#ffe052'],
  [/deka ?markt/i, 'DekaMarkt', '#ba172d'],
  [/ekoplaza/i, 'Ekoplaza', '#6c305c'],
  [/^boon/i, "Boon's Markt", '#266840'],
  [/^coop\b/i, 'Coop', '#e56923'],
  [/amazing oriental/i, 'Amazing Oriental', '#c52930'],
]
export function supermarket(name) {
  return supermarkets.find(([re]) => re.test(name))?.slice(1) || [name || 'Supermarkt', '#287356']
}
const styles = {
  mode: ['MODE', '#803e51'],
  boek: ['BOEKHANDEL', '#284d6b'],
  bakker: ['BAKKERIJ', '#995731'],
  slager: ['SLAGERIJ', '#b12b31'],
  apotheek: ['APOTHEEK', '#037760'],
  drogist: ['DROGIST', '#a52142'],
  bloemist: ['BLOEMEN', '#3c654b'],
  buurt: ['VERS', '#507336'],
  optiek: ['OPTIEK', '#264551'],
  speelgoed: ['SPEELGOED', '#bd5025'],
  telefoon: ['TELECOM', '#2845a4'],
  winkel: ['', '#226378'],
}

// One shop-window texture per category, shared by all map tiles. Keep the
// door leaves, metal frames and lintel three-dimensional even at an angle.
const materials = new Map()
function display(kind) {
  if (materials.has(kind)) return materials.get(kind)
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 192
  const g = canvas.getContext('2d')
  const rect = (color, x, y, w, h) => {
    g.fillStyle = color
    g.fillRect(x, y, w, h)
  }
  const oval = (color, x, y, w, h) => {
    g.fillStyle = color
    g.beginPath()
    g.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    g.fill()
  }
  const [label, tint] = styles[kind]
  const colors = ['#dd7952', '#f8c662', '#40a3a2', '#f0ead8', '#dc5265']
  rect('#223844', 0, 0, 384, 192)
  for (const start of [0, 245]) {
    g.save()
    g.translate(start, 0)
    rect('#406275', 0, 35, 139, 145)
    rect('#c4b598', 0, 160, 139, 16)
    for (const x of [25, 70, 115]) oval('#ffe8b7', x, 49, 9, 2)
    if (kind === 'mode') {
      rect('#cbc7ae', 10, 72, 119, 3)
      for (let i = 0; i < 3; i++) {
        const x = 28 + 42 * i,
          c = colors[(i + (start / 49) * 2) % 5]
        rect('#f1e5d7', x, 75, 2, 9)
        rect(c, x - 12, 84, 24, 48)
        rect(c, x - 18, 86, 36, 14)
        oval('#365567', x, 84, 6, 5)
        rect('#203341', x - 11, 132, 22, 17)
      }
    } else if (kind === 'bloemist') {
      for (let i = 0; i < 5; i++) {
        const x = 19 + i * 25,
          y = 100 + (i % 2) * 30
        rect('#b87352', x - 9, y, 18, 30)
        oval('#357855', x, y - 8, 20, 19)
        for (let j = 0; j < 3; j++) oval(colors[(i + j) % 5], x - 9 + j * 9, y - 12 + (j % 2) * 8, 6, 6)
      }
    } else if (kind === 'optiek') {
      for (const y of [86, 129]) {
        rect('#faeedc', 32, y - 1, 76, 3)
        for (const x of [45, 94]) {
          oval('#ece7d9', x, y, 22, 15)
          oval('#223548', x, y, 18, 12)
        }
      }
    } else {
      for (let row = 0; row < 3; row++) {
        const y = 95 + row * 30
        rect('#e2d5b9', 6, y, 127, 4)
        const n = kind === 'boek' ? 13 : kind === 'bakker' || kind === 'slager' ? 4 : 7
        for (let i = 0; i < n; i++) {
          const w = 120 / n,
            x = 10 + w * i,
            h = 15 + ((i * 3 + row * 4) % 11),
            c = colors[(i + row) % 5]
          if (kind === 'bakker' || kind === 'slager') {
            oval(kind === 'bakker' ? '#f8bc60' : '#bb5248', x + 14, y - 7, 14, 7)
            rect('#fff0c1', x + 10, y - 12, 3, 7)
          } else if (kind === 'telefoon') {
            rect('#21252f', x, y - 22, 13, 22)
            rect(c, x + 2, y - 20, 9, 15)
          } else {
            rect(c, x, y - h, w - 2, h)
            rect('#f1f0e2', x, y - h + 4, w - 2, 3)
          }
        }
      }
    }
    g.restore()
  }
  g.fillStyle = 'rgba(185,224,242,.23)'
  for (const x of [8, 57, 253, 319]) {
    g.beginPath()
    g.moveTo(x, 180)
    g.lineTo(x + 42, 37)
    g.lineTo(x + 65, 37)
    g.lineTo(x + 23, 180)
    g.fill()
  }
  rect(tint, 0, 0, 384, 37)
  g.fillStyle = 'white'
  g.font = 'bold 24px Arial'
  g.textAlign = 'center'
  g.fillText(label, 192, 28)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshLambertMaterial({ map })
  materials.set(kind, mat)
  return mat
}

geometries.etalage = new T.PlaneGeometry(1, 1)
// A generic office canopy must not obscure the door or lettering.
export function shopAt(tile, x, z) {
  if (tile.storefronts?.some(([u, v, w]) => Math.hypot(x - u, z - v) < w * 0.5 + 2.35)) return true
  const key = Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
  return campus[key]?.some(
    ([kind, , , , [u, v, , w]]) => kind === 'markt' && Math.hypot(x - u, z - v) < w * 0.5 + 2.35,
  )
}
export function shopWindow(tile, x, z, a, w, kind = 'winkel', banner) {
  ;(tile.storefronts ??= []).push([x, z, w])
  const b = tile.basic
  const f = local(b, x, 0.12, z, a)
  const frame = 0xd4e1df,
    dark = 0x284352
  const width = Math.min(w * 0.27, 2.4)
  f(dark, 0, 1.53, 0.11, w, 3.05, 0.61)
  if (!banner && typeof document !== 'undefined') {
    b.add(
      'etalage',
      0xffffff,
      x - 0.427 * Math.sin(a),
      1.65,
      z + 0.427 * Math.cos(a),
      w,
      3.05,
      1,
      a,
      display(kind),
    )
  }
  for (const s of [-1, 1]) {
    if (banner) {
      const size = (w - width) / 2,
        u = ((width + size) * s) / 2
      b.box(
        0x6392a8,
        x + u * Math.cos(a) - 0.44 * Math.sin(a),
        1.45,
        z + u * Math.sin(a) + 0.44 * Math.cos(a),
        size,
        2.53,
        0.1,
        a,
        windowGlass,
      )
      const n = Math.ceil(size / 1.76)
      for (let j = 1; j < n; j++) f(frame, s * (width / 2 + (size * j) / n), 1.28, 0.51, 0.068, 2.54, 0.085)
      f(0xd0e6ea, u, 1.03, 0.5, size, 0.09, 0.04)
    }
    f(frame, s * (w / 2 - 0.055), 1.29, 0.52, 0.11, 2.6, 0.11)
    f(frame, (s * width) / 2, 1.26, 0.55, 0.088, 2.52, 0.16)
    const u = (s * width) / 4
    b.box(
      0x91bccd,
      x + u * Math.cos(a) - 0.525 * Math.sin(a),
      1.37,
      z + u * Math.sin(a) + 0.525 * Math.cos(a),
      width / 2 - 0.05,
      2.45,
      0.08,
      a,
      windowGlass,
    )
    f(0xeaf0e9, u, 1.02, 0.58, width / 2 - 0.07, 0.087, 0.028)
  }
  f(dark, 0, 1.25, 0.58, 0.053, 2.5, 0.09)
  f(frame, 0, 2.51, 0.54, w, 0.1, 0.16)
  f(dark, 0, 2.45, 0.63, width + 0.19, 0.15, 0.14)
  f(0x111921, 0, 2.4, 0.72, 0.23, 0.065, 0.08)
  f(frame, 0, 0.06, 0.54, w, 0.12, 0.22)
  if (kind === 'apotheek') {
    f(0x15c663, w * 0.34, 2.82, 0.54, 0.38, 0.13, 0.1)
    f(0x15c663, w * 0.34, 2.82, 0.54, 0.13, 0.38, 0.1)
  }
  if (banner) {
    const [label, color, ink] = banner
    f(parseInt(color.slice(1), 16), 0, 2.99, 0.43, w, 0.88, 0.59)
    if (tile.group && typeof document !== 'undefined')
      sign(tile, label, x - 0.74 * Math.sin(a), 3.11, z + 0.74 * Math.cos(a), w - 0.08, 0.84, a, color, ink)
  }
}
