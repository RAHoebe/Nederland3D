import * as T from 'three'
import { face } from './mens.js'
import { dusk } from './facades.js'

// Keep the original geometry for distant cyclists. The near mesh shares its
// vertex buffers and omits the baked head and spokes, including on the MTB.
const nearBikes = new WeakMap()
export function bicycleFrame(geo, mtb) {
  if (nearBikes.has(geo)) return nearBikes.get(geo)
  const { position, color } = geo.attributes,
    idx = geo.index?.array,
    keep = []
  const shade = new T.Color()
  for (let j = 0; j < (idx?.length ?? position.count); j += 3) {
    const a = idx ? idx[j] : j,
      b = idx ? idx[j + 1] : j + 1,
      c = idx ? idx[j + 2] : j + 2
    const y = Math.max(position.getY(a), position.getY(b), position.getY(c))
    const hex = shade.fromBufferAttribute(color, a).getHex()
    if (mtb ? y > 1.34 && [0xb8794e, 0xff9821, 0x1b2533].includes(hex) : y > 1.625 || hex === 0xbfc6c3)
      continue
    keep.push(a, b, c)
  }
  const shape = new T.BufferGeometry()
  for (const [key, attr] of Object.entries(geo.attributes)) shape.setAttribute(key, attr)
  shape.setIndex(keep)
  nearBikes.set(geo, shape)
  return shape
}

export function ridingFace(emit, name, id, phase, detail) {
  const mtb = name === 'fietsMTB',
    x = mtb ? 0.363 : -0.134,
    y = mtb ? 1.506 : 1.817
  const skin = mtb ? 0xb8794e : name === 'fiets0' ? 0xaf7255 : 0xeeb488
  const f = (col, u, v, w, l, h, d, r) =>
    emit(col, x + (u - 0.056) * 1.12, y + v * 1.12, w * 1.12, l * 1.12, h * 1.12, d * 1.12, r)
  face(f, id, skin, -0.822, !mtb && name === 'fiets0', detail, phase)
  if (mtb) {
    emit(0xff9821, x - 0.024, y + 0.175, 0, 0.446, 0.223, 0.431)
    emit(0x303845, x + 0.158, y + 0.121, 0, 0.219, 0.035, 0.347)
    for (const k of [-1, 1]) emit(0x463d38, x - 0.016, y + 0.067, k * 0.177, 0.041, 0.19, 0.035, -0.42)
  }
}

// Each agent owns its travelled distance. A stop freezes both pedals and spokes.
// Restarted routes must not spin the wheels over the distance of a teleport.
export function roll(row, x, z, sx, dt) {
  const step = Math.hypot(x - row.x, z - row.z)
  row.x = x
  row.z = z
  const travel = step < Math.max(3, dt * 55) ? step / Math.max(0.1, sx) : 0
  row.distance += travel
  row.step = travel
  return row
}

export const rimGeo = new T.PlaneGeometry(1, 1)
export const rimPaint = new T.ShaderMaterial({
  uniforms: { dusk },
  side: T.DoubleSide,
  vertexShader: `
    varying vec2 wheel;
    varying float blur;
    void main(){
      wheel=uv*2.-1.;
      blur=length(instanceMatrix[2].xyz);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
  fragmentShader: `
    varying vec2 wheel;
    varying float blur;
    uniform float dusk;
    void main(){
      float r=length(wheel);
      if(r>1.) discard;
      float theta=atan(wheel.y,wheel.x);
      float spoke=smoothstep(.15,.55,cos(5.*theta+r*.48));
      float groove=(1.-smoothstep(.85,.94,r))*smoothstep(.32,.44,r);
      float body=mix(.075,.52,spoke);
      body=mix(body,.28,smoothstep(.27,.64,blur));
      float light=mix(.59,body,groove);
      if(r<.32)light=.115;
      if(r<.155)light=.41;
      gl_FragColor=vec4(vec3(.83,.94,1.)*light*(1.-.84*dusk),1.);
      #include <colorspace_fragment>
    }`,
})
export const carAxles = [-1.53, 1.55],
  truckAxles = [-5.98, -4.75, -3.52, 3.02, 5.47]
