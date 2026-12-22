import * as T from 'three'
import { dusk } from './facades.js'

// Keep the planted foot moving backwards at ground speed. Ease the recovery
// half of the stride and lift the shoe only while it travels forwards.
export function footStep(angle) {
  const turn = Math.asin(Math.sin(angle)) * (2 / Math.PI)
  return Math.cos(angle) > 0 ? turn * (1.5 - 0.5 * turn * turn) : turn
}

export function walkCycle(gait, x, z, dt, scale, phase, motion) {
  if (!gait || !(dt > 0 && dt < 0.2) || Math.hypot(x - gait.x, z - gait.z) > 1.5)
    return { x, z, phase, motion }
  const step = Math.hypot(x - gait.x, z - gait.z)
  gait.phase += Math.min(0.83, (Math.PI * step) / (0.62 * Math.max(0.35, scale)))
  gait.motion += ((step > 0.001 ? motion : 0) - gait.motion) * (1 - Math.exp(-dt * 15))
  gait.x = x
  gait.z = z
  return gait
}

// Only the pose is filtered. Team positions and ball timing remain authoritative.
export function sportCycle(gait, player, dt, width, yaw, phase, faceBall) {
  const { u, v, carrying } = player
  if (!gait || !(dt > 0 && dt < 0.2) || Math.hypot(u - gait.u, v - gait.v) > 3) {
    return { u, v, phase, yaw, speed: 0 }
  }
  const du = u - gait.u,
    dv = v - gait.v,
    step = Math.hypot(du, dv)
  gait.speed += (Math.min(7, step / dt) - gait.speed) * (1 - Math.exp(-13 * dt))
  const bearing = Math.atan2(dv, du)
  const blend =
    faceBall || carrying || step < 0.0001 ? 0 : Math.min(0.96, Math.max(0, (gait.speed - 0.7) * 0.53))
  const target = yaw + blend * Math.atan2(Math.sin(bearing - yaw), Math.cos(bearing - yaw))
  const diff = Math.atan2(Math.sin(target - gait.yaw), Math.cos(target - gait.yaw))
  gait.yaw += Math.max(-8 * dt, Math.min(8 * dt, diff * (1 - Math.exp(-15 * dt))))
  gait.phase += Math.min(
    14 * dt,
    (Math.PI * Math.min(step, 6 * dt)) / (Math.min(0.93, 0.42 + gait.speed * 0.093) * width),
  )
  gait.u = u
  gait.v = v
  return gait
}

// One instanced draw per nearby field for the body and both feet, no shadow map update.
export const contactPaint = new T.ShaderMaterial({
  uniforms: { dusk },
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
  vertexShader: `
    varying vec2 uv0;
    void main(){
      uv0=uv;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
  fragmentShader: `
    varying vec2 uv0;
    uniform float dusk;
    void main(){
      float r=length(uv0-.5)*2.;
      gl_FragColor=vec4(.04,.05,.06,(.295-.13*dusk)*(1.-smoothstep(.05,1.,r)));
    }`,
})
export function contactSpots(root, disc) {
  const mesh = new T.InstancedMesh(disc, contactPaint, 96)
  mesh.frustumCulled = false
  mesh.count = 0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(mesh)
  return mesh
}
