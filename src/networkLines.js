import { closedSegments } from './jaartal.js'
import * as T from 'three'
import { BACKDROP_DISTANCE } from './mapScale.js'

// Extrude each segment in screen pixels after perspective projection. Rounded
// ends overlap at junctions. Draw all casings before the centres of parallel ways.
export function networkLines(scene, data) {
  const size = new T.Vector2(),
    tint = new T.Color()
  const batches = new Map(),
    layers = []
  const vertexShader = `
    attribute vec4 segment;
    uniform vec2 screen;
    uniform float radius;
    varying vec2 coord;
    flat varying float lengthPx;
    void main(){
      mat4 m=projectionMatrix*modelViewMatrix;
      vec4 a=m*vec4(segment.x,0.,segment.y,1.);
      vec4 b=m*vec4(segment.z,0.,segment.w,1.);
      vec2 p=a.xy/a.w*screen*.5;
      vec2 v=b.xy/b.w*screen*.5-p;
      lengthPx=length(v);
      vec2 dir=lengthPx<.001?vec2(1.,0.):v/lengthPx;
      coord=vec2(lengthPx*uv.x,0.)+(uv*2.-1.)*(radius+1.);
      vec2 q=p+dir*coord.x+vec2(-dir.y,dir.x)*coord.y;
      gl_Position=min(a.w,b.w)<0.?vec4(-2.,-2.,0.,1.):vec4(q*2./screen,0.,1.);
    }`
  const fragmentShader = `
    uniform vec3 ink;
    uniform vec3 tone;
    uniform float radius;
    varying vec2 coord;
    flat varying float lengthPx;
    void main(){
      float dist=length(vec2(coord.x-clamp(coord.x,0.,lengthPx),coord.y));
      float coverage=clamp(radius+.5-dist,0.,1.);
      if(coverage<=0.)discard;
      gl_FragColor=vec4(ink*tone,coverage);
      #include <colorspace_fragment>
    }`
  function setup() {
    const ways = new Map()
    for (const [k, , pts] of data.routes) {
      if (!ways.has(k)) ways.set(k, [])
      const data = ways.get(k)
      for (let j = 1; j < pts.length; j++) data.push(...pts[j - 1], ...pts[j])
    }
    const stops = []
    for (const [kind, , x, z] of data.places) if (kind === 'station') stops.push(x, z, x, z)
    ways.set(0, stops)
    for (const [kind, segments] of ways) {
      const shape = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1))
      shape.setAttribute('segment', new T.InstancedBufferAttribute(new Float32Array(segments), 4))
      shape.instanceCount = segments.length / 4
      batches.set(kind, shape)
    }
    for (const [kind, ink, width, min] of [
      [41, 0x68afc1, 4, 1.35],
      [21, 0xbbb399, 2.4, 0.86],
      [20, 0xfffaeb, 5.6, 2.65],
      [20, 0xa19883, 3.55, 1.55],
      [40, 0x314759, 3.65, 1.75],
      [40, 0xf4f5ef, 1.42, 0.65],
      [0, 0x254655, 6.4, 2.1],
      [0, 0xffffff, 3.3, 1.1],
    ]) {
      const uniforms = {
        screen: { value: size },
        radius: { value: 1 },
        ink: { value: new T.Color(ink) },
        tone: { value: tint },
      }
      const mat = new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.SrcAlphaFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        blendSrcAlpha: T.OneFactor,
        blendDstAlpha: T.OneMinusSrcAlphaFactor,
      })
      const mesh = new T.Mesh(batches.get(kind), mat)
      mesh.frustumCulled = false
      mesh.renderOrder = -84 + layers.length
      scene.add(mesh)
      layers.push({ mesh, width, min, kind })
    }
  }
  const originals = new Map()
  let shown
  return (d, night, period) => {
    if (!layers.length && d > BACKDROP_DISTANCE) setup()
    if (d > BACKDROP_DISTANCE && shown !== period?.year) {
      shown = period?.year
      for (const kind of [20, 21, 40, 41, 0]) {
        const geo = batches.get(kind)
        if (!geo) continue
        let attr = geo.getAttribute('segment')
        if (!originals.has(kind)) originals.set(kind, attr.array.slice())
        const all = originals.get(kind)
        const closed = closedSegments(period, kind)
        let kept = 0
        for (let i = 0; i < all.length; i += 4) {
          if (closed(i / 4)) continue
          for (let j = 0; j < 4; j++) attr.array[kept++] = all[i + j]
        }
        if (kind === 40 && period?.roads.railHistory) {
          const extra = []
          for (const [a, b, points] of period.roads.railHistory)
            if (shown >= a && shown < b)
              for (let j = 1; j < points.length; j++) extra.push(...points[j - 1], ...points[j])
          if (attr.array.length < kept + extra.length) {
            const expanded = new Float32Array(all.length + extra.length)
            expanded.set(attr.array.subarray(0, kept))
            geo.dispose()
            attr = new T.InstancedBufferAttribute(expanded, 4)
            geo.setAttribute('segment', attr)
          }
          attr.array.set(extra, kept)
          kept += extra.length
        }
        geo.instanceCount = kept / 4
        attr.needsUpdate = true
      }
    }
    size.set(innerWidth, innerHeight)
    tint.setHex(night ? 0x9eb7d5 : 0xffffff)
    for (const { mesh, width, min, kind } of layers) {
      mesh.visible = d > BACKDROP_DISTANCE && (kind !== 21 || d < 145000)
      mesh.material.uniforms.radius.value = Math.max(min, width * Math.min(1, (38000 / d) ** 0.37)) * 0.5
    }
  }
}
