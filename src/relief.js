import * as T from 'three'
import { playHeight } from './winterterrein.js'
import { gunzipSync } from 'fflate'
import { objectsAt, leveeHeight } from './objectData.js'
let shore = []
let raster,
  dunes = {},
  coastalLand = {},
  lastCell,
  detail,
  originX,
  originZ
export function loadDunes([coast, regions], tiles) {
  shore = []
  lastCell = undefined
  detail = undefined
  dunes = tiles
  reconcileDunes(tiles)
  coastalLand = regions
  for (const [ring] of coast) {
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = ring[i - 1],
        [u, v] = ring[i]
      if (b === v) continue
      for (let k = Math.floor(Math.min(b, v) / 1000); k <= Math.floor(Math.max(b, v) / 1000); k++)
        (shore[k] ??= []).push([a, b, u, v])
    }
  }
  return coast.sort((a, b) => b[0].length - a[0].length)
}
// Only tidal flats seaward of the mapped coastline should look like shoals.
export function onShore(x, z) {
  let land = false
  for (const [a, b, u, v] of shore[Math.floor(z / 1000)] || []) {
    if (b > z !== v > z && x < a + ((u - a) * (z - b)) / (v - b)) land = !land
  }
  return land
}
export function coastalTerrain(key) {
  return coastalLand[key] || []
}
// Heights are sampled on overlapping 51×51 grids. Share the border samples,
// including four-way corners. Only taper at the outside of the surveyed area.
export function reconcileDunes(tiles) {
  const edges = new Map()
  for (const [key, value] of Object.entries(tiles)) {
    const [x, z] = key.split(',').map(Number)
    const grid = typeof value === 'string' ? Uint8Array.from(atob(value), (c) => c.charCodeAt(0)) : value
    tiles[key] = grid
    for (let j = 0; j <= 50; j++)
      for (let i = 0; i <= 50; i += j === 0 || j === 50 ? 1 : 50) {
        const id = (x * 50 + i) * 65536 + z * 50 + j
        const index = j * 51 + i
        const prior = edges.get(id)
        if (prior) grid[index] = prior.grid[prior.index]
        else edges.set(id, { grid, index })
      }
  }
}
export function duneLevel(x, z, h) {
  if (x > -38000 && z > -104000) return h
  const tx = Math.floor(x / 1000),
    tz = Math.floor(z / 1000),
    tile = tx * 10000 + tz
  if (tile !== lastCell) {
    lastCell = tile
    originX = tx * 1000
    originZ = tz * 1000
    const key = tx + ',' + tz
    detail = dunes[key]
  }
  if (!detail) return h
  const u = (x - originX) / 20,
    v = (z - originZ) / 20,
    // Round-off at a shared edge can give exactly 50. Use the last
    // interpolation interval with fraction 1, never a nonexistent row 51.
    i = Math.min(49, Math.floor(u)),
    j = Math.min(49, Math.floor(v))
  if (i < 0 || j < 0) return h
  const k = 51 * j + i,
    f = u - i,
    g = v - j
  const fine =
    ((1 - g) * ((1 - f) * detail[k] + f * detail[k + 1]) +
      g * ((1 - f) * detail[k + 51] + f * detail[k + 52])) *
    0.25
  let fade = 1
  if (u < 3 || v < 3 || u > 47 || v > 47) {
    const dx = u < 3 ? -1 : u > 47 ? 1 : 0,
      dz = v < 3 ? -1 : v > 47 ? 1 : 0
    const fx = Math.min(u, 50 - u) / 3,
      fz = Math.min(v, 50 - v) / 3
    if (dx && !dunes[tx + dx + ',' + tz]) fade = Math.min(fade, fx)
    if (dz && !dunes[tx + ',' + (tz + dz)]) fade = Math.min(fade, fz)
    if (dx && dz && !dunes[tx + dx + ',' + (tz + dz)]) fade = Math.min(fade, Math.max(fx, fz))
    fade = fade * fade * (3 - 2 * fade)
  }
  return h + (fine - h) * fade
}
export function loadRelief(node) {
  const bytes = gunzipSync(Uint8Array.from(atob(node.textContent), (c) => c.charCodeAt(0)))
  raster = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
  node.remove()
}
// Same interpolation for scenery, camera, shadows, stops and moving objects.
// Fade into the separately surveyed Amersfoort layer and keep the sea level flat.
export let reliefScale = 1
export function setReliefScale(n) {
  reliefScale = Math.min(4, Math.max(1, Number(n) || 1))
  return reliefScale
}
export function elevationAt(x, z) {
  if (x >= 982 && x <= 1064 && z >= 906 && z <= 982) return playHeight(x, z) * reliefScale
  return (baseElevation(x, z) + leveeHeight(x, z)) * reliefScale
}
function baseElevation(x, z) {
  if (!raster) return 0
  const u = (146000 + x) / 80,
    v = (164000 + z) / 80,
    i = Math.floor(u),
    j = Math.floor(v)
  if (i < 0 || i >= 3449 || j < 0 || j >= 4099) return 0
  const k = j * 3450 + i,
    f = u - i,
    g = v - j
  const y =
    ((1 - g) * ((1 - f) * raster[k] + f * raster[k + 1]) +
      g * ((1 - f) * raster[k + 3450] + f * raster[k + 3451])) *
    0.1
  const border = Math.max(-2180 - x, x - 5320, -3840 - z, z - 1670)
  const level = Math.max(0, duneLevel(x, z, y) - 1.6)
  const r = Math.hypot(x - 19326, z - 9660)
  if (r < 119) return 28.1 + (level - 28.1) * Math.max(0, (r - 66) / 53)
  return level * Math.max(0, Math.min(1, border / 1200))
}
// Base surface for open patches between land-use polygons (in particular the dunes).
export function groundRelief(tx, tz, distant) {
  const n = objectsAt(tx + ',' + tz).dyke
    ? distant
      ? 40
      : 86
    : distant
      ? 16
      : coastalLand[tx + ',' + tz]
        ? 50
        : reliefScale > 1
          ? 64
          : 32
  const geo = new T.PlaneGeometry(1000, 1000, n, n).rotateX(-Math.PI / 2)
  const p = geo.attributes.position,
    cols = [],
    green = new T.Color(),
    dryGrass = new T.Color(0xe4ca83)
  let row = []

  let peak = 0
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + tx * 1000 + 500,
      z = p.getZ(i) + tz * 1000 + 500,
      y = x >= 982 && x <= 1064 && z >= 906 && z <= 982 ? 0 : elevationAt(x, z)
    if (i % (n + 1) === 0)
      row = (shore[Math.floor(z / 1000)] || [])
        .filter(([, a, , b]) => a > z !== b > z)
        .map(([a, b, u, v]) => a + ((u - a) * (z - b)) / (v - b))
    const dry = row.reduce((val, e) => (e > x ? !val : val), false)
    if (dry) peak = Math.max(peak, y)
    p.setXYZ(i, x, dry ? y - 0.12 : -0.4, z)
    green
      .setHex(coastalLand[tx + ',' + tz] ? 0xbac873 : 0x96c665)
      .multiplyScalar(0.92 + 0.06 * Math.sin(x * 0.022) + 0.04 * Math.cos(0.029 * z))
    if (n === 50 && y > 2) green.lerp(dryGrass, Math.min(0.6, (y - 2) * 0.036))
    green.multiplyScalar(hillshade(x, z, y))
    cols.push(green.r, green.g, green.b)
  }
  if (peak < 0.25) return
  const faces = [],
    idx = geo.index.array
  for (let i = 0; i < idx.length; i += 3)
    if (Math.min(p.getY(idx[i]), p.getY(idx[i + 1]), p.getY(idx[i + 2])) > 0.05)
      faces.push(idx[i], idx[i + 1], idx[i + 2])
  geo.setIndex(faces)
  geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  geo.computeVertexNormals()
  return geo
}
export function lift(group, adaptive = false) {
  group.updateWorldMatrix(true, true)
  const point = new T.Vector3()
  group.traverse((o) => {
    if (o.userData.raised && (!adaptive || o.userData.raised === reliefScale)) return
    const factor = adaptive ? 1 - (o.userData.raised || 0) / reliefScale : 1
    if (o.isInstancedMesh) {
      const arr = o.instanceMatrix.array
      for (let i = 12; i < arr.length; i += 16) {
        point.fromArray(arr, i).applyMatrix4(o.matrixWorld)
        arr[i + 1] += factor * elevationAt(point.x, point.z)
      }
      o.instanceMatrix.needsUpdate = true
    } else if (o.isMesh && !o.userData.land) {
      const p = o.geometry.attributes.position
      for (let i = 0; i < p.count; i++) {
        point.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)
        p.setY(i, p.getY(i) + factor * elevationAt(point.x, point.z))
      }
      p.needsUpdate = true
    }
    if (adaptive && o.isMesh) {
      if (o.isInstancedMesh) o.boundingSphere = null
      else o.geometry.boundingSphere = null
    }
    o.userData.raised = reliefScale
  })
}
function hillshade(x, z, y) {
  // A fixed NW light also reveals slopes under soft ambient light.
  if (y < 0.08) return 1
  const west = elevationAt(x - 16, z),
    north = elevationAt(x, z - 16)
  const east = elevationAt(x + 16, z),
    south = elevationAt(x, z + 16)
  const slope = (east - west + south - north) / 32
  return (
    1 +
    Math.min(1, y * 0.25) *
      Math.max(-0.51, Math.min(0.49, 2.1 * slope + 0.032 * (4 * y - east - west - north - south)))
  )
}
// Divide only long edges on sloping terrain. Reuse shared midpoints to prevent cracks.
export function terrainGeometry(positions, colors, index, distant, coast, dyke = false,walk=null) {
  const uv=[]
  const geo = new T.BufferGeometry(),
    verts = [],
    rgb = [],
    faces = [],
    seen = new Map()
  const threshold = dyke ? (distant ? 28 : 13) : distant ? 80 : coast ? 20 : 32 / Math.sqrt(reliefScale)
  function vert(id) {
    if (seen.has(id)) return seen.get(id)
    const k = id * 3,
      x = positions[k],
      z = positions[k + 2],
      i = verts.length / 3
    seen.set(id, i)
    if(walk)uv.push(walk[2*id]||0,walk[2*id+1]||0)
    verts.push(x, positions[k + 1], z)
    rgb.push(colors[k], colors[k + 1], colors[k + 2])
    return i
  }
  const dist = (i, j) => (verts[i * 3] - verts[j * 3]) ** 2 + (verts[i * 3 + 2] - verts[j * 3 + 2]) ** 2
  function tri(a, b, c, depth = 0) {
    const ab = dist(a, b),
      bc = dist(b, c),
      ca = dist(c, a)
    if (depth > 13 || Math.max(ab, bc, ca) < threshold ** 2) {
      faces.push(a, b, c)
      return
    }
    if (bc >= ab && bc >= ca) [a, b, c] = [b, c, a]
    else if (ca >= ab) [a, b, c] = [c, a, b]
    const key = -1 - Math.max(a, b) - Math.min(a, b) * 10000000
    let m = seen.get(key)
    if (m == null) {
      m = verts.length / 3
      seen.set(key, m)
      if(walk)uv.push((uv[2*a]+uv[2*b])/2,(uv[2*a+1]+uv[2*b+1])/2)
      for (let k = 0; k < 3; k++) {
        verts.push((verts[3 * a + k] + verts[3 * b + k]) * 0.5)
        rgb.push(rgb[3 * a + k])
      }
    }
    tri(a, m, c, depth + 1)
    tri(m, b, c, depth + 1)
  }
  for (let i = 0; i < index.length; i += 3) tri(vert(index[i]), vert(index[i + 1]), vert(index[i + 2]))
  for (let i = 0; i < verts.length; i += 3) {
    const x = verts[i],
      z = verts[i + 2],
      h = elevationAt(x, z)
    verts[i + 1] += h
    if (h > 0.08 && verts[i + 1] - h < 0.08) {
      const shade = hillshade(x, z, h)
      // Dry grass catches the light on higher dune crests.
      if (coast && rgb[i + 1] > rgb[i] * 1.3 && rgb[i] > rgb[i + 2] * 1.3) {
        const f = Math.min(0.57, Math.max(0, h - 4) * 0.038)
        rgb[i] += (0.72 - rgb[i]) * f
        rgb[i + 1] += (0.58 - rgb[i + 1]) * f
        rgb[i + 2] += (0.22 - rgb[i + 2]) * f
      }
      rgb[i] *= shade
      rgb[i + 1] *= shade
      rgb[i + 2] *= shade
    }
  }
  if(walk)geo.setAttribute('walkUV',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  if (coast) {
    // Shared world-space derivatives avoid independent triangle normals on tile edges.
    const normals = geo.attributes.normal
    for (let i = 0; i < verts.length; i += 3) {
      const x = verts[i],
        z = verts[i + 2]
      const dx = elevationAt(x - 10, z) - elevationAt(x + 10, z),
        dz = elevationAt(x, z - 10) - elevationAt(x, z + 10)
      const scale = (normals.getY(i / 3) < 0 ? -1 : 1) / Math.hypot(dx, 20, dz)
      normals.setXYZ(i / 3, dx * scale, 20 * scale, dz * scale)
    }
  }
  return geo
}
