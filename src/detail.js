// Complementary 4x4 masks. Only the dominant level casts a shadow.
// Reuse shader programs and materials across all tiles, including reverse transitions.
const variants = new WeakMap()
function mask(original, level) {
  if (!variants.has(original)) variants.set(original, new Map())
  const cache = variants.get(original)
  if (cache.has(level)) return cache.get(level)
  const material = original.clone()
  material.customProgramCacheKey = () => original.customProgramCacheKey() + '-street-mask'
  material.onBeforeCompile = (shader, renderer) => {
    original.onBeforeCompile(shader, renderer)
    shader.uniforms.streetMask = { value: level }
    shader.fragmentShader =
      'uniform float streetMask;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `
      #include <clipping_planes_fragment>
      const float cells[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
      ivec2 pixel=ivec2(mod(gl_FragCoord.xy,4.));
      float pick=cells[pixel.y*4+pixel.x];
      if(streetMask>0. ? pick>=streetMask : pick< -streetMask)discard;
    `,
      )
  }
  cache.set(level, material)
  return material
}
function show(group, level, cast) {
  if (group.userData.mask === level) return
  group.userData.mask = level
  for (const mesh of group.children) {
    if (!mesh.isInstancedMesh) continue
    mesh.userData.normal ??= { material: mesh.material, cast: mesh.castShadow }
    const normal = mesh.userData.normal
    mesh.castShadow = cast && normal.cast
    mesh.material = level ? mask(normal.material, level) : normal.material
  }
}
export function switchDetail(tile, close, now) {
  if (!tile.detail) {
    tile.mix = 0
    tile.lastMix = now
    tile.medium.visible = true
    return
  }
  if (tile.mix == null || now - tile.lastMix > 250) tile.mix = close ? 1 : 0
  else tile.mix = Math.max(0, Math.min(1, tile.mix + ((close ? 1 : -1) * (now - tile.lastMix)) / 150))
  tile.lastMix = now
  const level = 2 * Math.round(tile.mix * 8)
  const changing = level > 0 && level < 16
  tile.medium.visible = level < 16
  tile.detail.visible = level > 0
  show(tile.medium, changing ? -level : 0, level < 8)
  show(tile.detail, changing ? level : 0, level >= 8)
}
