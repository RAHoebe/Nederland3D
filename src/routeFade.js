// Perspective projection gives camera depth per fragment, even when a long
// segment straddles the visible horizon. All route layers share the same range.
const range = { value: 525 }

export function setRouteRange(distance) {
  range.value = Math.max(525, distance * 1.85)
}

export function fadeRoute(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.routeRange = range
    shader.fragmentShader =
      'uniform float routeRange;\n' +
      shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `
      float routeDepth = 1.0 / (gl_FragCoord.w * routeRange);
      gl_FragColor.a *= 1.0 - smoothstep(0.65, 1.28, routeDepth);
      if (gl_FragColor.a < 0.003) discard;
      `,
      )
  }
  return material
}
