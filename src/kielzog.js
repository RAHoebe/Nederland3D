import * as T from 'three'
import { inside } from './grounds.js'
import { dusk } from './facades.js'

// A wake may only occupy water. Use an inscribed circle up to the nearest
// boundary, including the edges of islands. Never assume a river is straight.
export function bankDistance(x, z, polygons) {
  for (const [outer, ...islands] of polygons) {
    if (!inside(x, z, outer) || islands.some((h) => inside(x, z, h))) continue
    let best = 2500
    for (const ring of [outer, ...islands]) {
      for (let j = ring.length - 1, i = 0; i < ring.length; j = i++) {
        const [u, v] = ring[j],
          [a, b] = ring[i]
        const dx = a - u,
          dz = b - v
        const f = Math.max(0, Math.min(1, ((x - u) * dx + (z - v) * dz) / (dx * dx + dz * dz || 1)))
        best = Math.min(best, (x - u - dx * f) ** 2 + (z - v - dz * f) ** 2)
      }
    }
    return Math.sqrt(best)
  }
  return 0
}

export function wakeRadius(row, x, z, polygons) {
  // The sea circuits have no land within the box verified by pleziervaart.py.
  if (row.sea) {
    const c = Math.cos(row.angle),
      s = Math.sin(row.angle),
      dx = x - row.x,
      dz = z - row.z
    return Math.min(row.len + 14 - Math.abs(dx * c + dz * s), row.r + 8 - Math.abs(dz * c - dx * s))
  }
  const moved = row.sample ? Math.hypot(x - row.sample.x, z - row.sample.z) : Infinity
  if (moved > 1.5) row.sample = { x, z, r: bankDistance(x, z, polygons) }
  // Subtract displacement since sampling to keep a conservative shoreline bound.
  return Math.max(0, row.sample.r - Math.hypot(x - row.sample.x, z - row.sample.z))
}

const surface = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
const foam = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { seconds: { value: 0 }, dusk },
  vertexShader: `
    varying vec2 coord;
    flat varying float clearance;
    void main(){
      coord=uv;
      // The plane is flat. Its otherwise unused Y scale carries clearance in hull lengths.
      clearance=instanceMatrix[1].y;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
  fragmentShader: `
    varying vec2 coord;
    flat varying float clearance;
    uniform float seconds,dusk;
    void main(){
      float t=1.-coord.x;
      float side=abs(coord.y-.5);
      float distanceToHull=length(vec2(.54-2.75*t,1.77*side));
      if(distanceToHull>=clearance)discard;
      float edge=1.-smoothstep(clearance-.18,clearance,distanceToHull);
      float ripples=sin(9.*coord.y+65.*t-9.*seconds)*sin(155.*t+51.*coord.y-7.*seconds);
      float ridge=side-.022-.43*(t-.007*ripples);
      float bow=(1.-smoothstep(.006,.016+t*.028,abs(ridge)))*(.88+.21*ripples);
      float inner=side-.08-.16*t+.012*ripples;
      float trail=.46*(1.-smoothstep(.0,.027,abs(inner)))*smoothstep(.08,.38,t);
      trail+=smoothstep(.31,.41,t)*(1.-smoothstep(.02,.13,side))*(.45+.36*ripples);
      float fade=smoothstep(.0,.035,t)*(1.-smoothstep(.39,1.,t));
      gl_FragColor=vec4(.88,.965,1.,.72*edge*fade*(bow+trail)*(1.-.78*dusk));
    }`,
})

export function wakes(group, capacity) {
  const mesh = new T.InstancedMesh(surface, foam, capacity)
  mesh.frustumCulled = false
  mesh.count = 0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(mesh)
  const m = new T.Matrix4(),
    scale = new T.Vector3()
  return {
    begin(time) {
      mesh.count = 0
      foam.uniforms.seconds.value = time
    },
    place(x, y, z, angle, length, radius) {
      if (radius < length * 0.31 || mesh.count >= capacity) return
      m.makeRotationY(-angle).scale(scale.set(length * 2.75, radius / length, length * 1.77))
      m.setPosition(x - 0.835 * length * Math.cos(angle), y + 0.062, z - 0.835 * length * Math.sin(angle))
      mesh.setMatrixAt(mesh.count++, m)
    },
    end() {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) return
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16)
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}
