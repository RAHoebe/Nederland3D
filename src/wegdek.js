// Street and motorway geometry share signed coordinates. Positive distances
// are reserved for walking surfaces. Negative distances follow the road.
export function roadFinish(material, street = false) {
  const setup = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + (street ? '-street' : '-pavement')
  material.onBeforeCompile = (shader, renderer) => {
    setup.call(material, shader, renderer)
    if (!street)
      shader.vertexShader =
        'varying vec2 roadCoords; attribute vec2 walkUV;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n roadCoords=walkUV;')
    shader.fragmentShader =
      `
   ${street ? '#define roadCoords pathCoord' : 'varying vec2 roadCoords;'}
   float roadHash(vec2 q){
     vec3 k=fract(q.xyx*vec3(.1031,.1030,.0973));
     k+=dot(k,k.yzx+33.33);
     return fract((k.x+k.y)*k.z);
   }` +
      shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `
   if(roadCoords.x<-.5){
     vec2 uv=vec2(-roadCoords.x,roadCoords.y);
     float distanceM=length(vViewPosition);
     float closeRoad=1.-smoothstep(50.,178.,distanceM);
     if(closeRoad>.001){
       // The surface normal can change on ramps. The longitudinal seam and
       // the paired wheel tracks are defined in lane metres throughout.
       bool cycle=diffuseColor.r>diffuseColor.g*1.9;
       float width=cycle?2.:3.45;
       float lateral=mod(uv.y+width*.5,width)-width*.5;
       float wear=1.-smoothstep(.06,.32,abs(abs(lateral)-(cycle?.4:.79)));
       float grain=(roadHash(floor(uv*16.))-.5)*(1.-smoothstep(20.,80.,distanceM));
       float seam=1.-smoothstep(.02,.07+distanceM*.00078,abs(abs(lateral)-width*.5));
       float shift=sin(uv.x*.117+sin(uv.x*.047)*2.)*.022+.013*cos(uv.y*2.7+uv.x*.16);
       float detail=1.+shift+grain*.21-wear*.092-seam*.16;
       vec3 fresh=cycle?vec3(.51,.116,.061):vec3(.078,.094,.116);
       diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb,fresh,.125)*detail,closeRoad);
     }
   }
   #include <normal_fragment_begin>`,
      )
  }
  return material
}
