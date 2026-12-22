import * as T from 'three'
export const dusk = { value: 0 }

// All coordinates are in metres. fwidth fades the fine mortar pattern at distance.
// Use object-space coordinates, so the courses stay aligned when the camera moves.
// Thin joints disappear before the pattern becomes smaller than a pixel.
export const tileCourses = `
float tilesAt(vec2 metres, float pixel, float clay) {
  vec2 grid=metres/mix(vec2(.38,.31),vec2(.31,.36),clay);
  grid.x+=.5*mod(floor(grid.y),2.);
  vec2 f=fract(grid);
  vec3 q=fract(floor(grid).xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  float tile=fract((q.x+q.y)*q.z);
  float seam=.96+.16*tile-.29*smoothstep(.71,1.,f.y)+.07*smoothstep(.8,1.,f.x);
  seam+=clay*.092*cos(6.283*f.x);
  return mix(1.,seam,1.-smoothstep(.032,.122,pixel));
}`

const surfaceGLSL = `
float randomCell(vec2 p) {
  vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
vec3 masonry(vec3 base, vec2 uv, float kind) {
  vec2 grid=uv*(kind>1.5 ? vec2(.93,1.92):vec2(3.43,9.12));
  if(kind<1.5) grid.x+=mod(floor(grid.y),2.)*.5;
  float zoom=1.-smoothstep(.085,.45,max(fwidth(uv.x),fwidth(uv.y)));
  vec2 edge=abs(fract(grid)-.5);
  float joint=smoothstep(.417,.5,max(edge.x,edge.y));
  float variation=(randomCell(floor(grid))-.5)*.24;
  vec3 tone=base*(1.+variation);
  return mix(base,mix(tone,vec3(.57,.49,.38),joint*.45),zoom);
}
`

// A single instanced volume is sufficient for long facades. Pillars, roof equipment,
// entrance canopy and doors are separate 3D meshes for close viewpoints.
export const officeMaterial = new T.MeshLambertMaterial()
officeMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.dusk = dusk
  shader.uniforms.mappedFloors = { value: shader.materialFloors || 0 }
  const fields =
    'varying vec3 localPos; varying vec3 dimensions; varying vec3 sideN; flat varying float building;'
  shader.vertexShader =
    fields +
    '\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
    #include <begin_vertex>
    dimensions=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    sideN=normal;
    localPos=position*dimensions;
    building=instanceMatrix[3].x*.19 + instanceMatrix[3].z*.56;
  `,
    )
  shader.fragmentShader =
    fields +
    '\nuniform float dusk; uniform float mappedFloors;\n' +
    surfaceGLSL +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float lamp=0.;
      vec3 footprint=fwidth(localPos);
      if(abs(sideN.y)<.3){
        bool useX=abs(sideN.z)>.5;
        float len=useX?dimensions.x:dimensions.z;
        float alt=localPos.y+.5*dimensions.y;
        vec2 uv=vec2(useX?localPos.x:localPos.z,alt);
        vec2 extent=vec2(len,dimensions.y);
        float metal=step(diffuseColor.r,diffuseColor.b);
        float panel=step(.51,diffuseColor.g);
        float floors=mappedFloors>0.?mappedFloors:max(1.,floor(.5+dimensions.y/3.75));
        vec2 cells=vec2(max(1.,floor(len/mix(3.56,2.52,metal))),floors);
        #ifdef HISTORIC
          float houses=max(1.,floor(.5+len/6.7));
          cells.x=max(1.,floor(len/2.1+.5));
          float section=(uv.x/len+.5)*houses;
          float brick=randomCell(vec2(floor(section),floor(building)));
          diffuseColor.rgb=mix(vec3(.145,.049,.036),vec3(.39,.133,.079),brick);
          if(brick>.875)diffuseColor.rgb=vec3(.66,.5,.31);
          metal=0.;panel=0.;
        #endif
        vec2 address=(uv+vec2(len*.5,0.))*cells/extent;
        vec2 unitSize=extent/cells;
        vec2 dist=(.5-abs(fract(address)-.5))*unitSize;
        vec2 border=mix(vec2(.46,.69),vec2(.086,.205),metal);
        #ifdef HISTORIC
          border=vec2(max(.3,unitSize.x*.216),.59);
        #endif
        vec2 inside=dist-border;
        float edge=min(inside.x,inside.y);
        float room=randomCell(floor(address)+floor(building*8.));
        float pixel=max(.045,max(useX?footprint.x:footprint.z,footprint.y));
        vec3 wall=masonry(diffuseColor.rgb,uv,1.+panel);
        if(metal>.5)wall=vec3(.083,.121,.154);
        if(alt<.52)wall*=.53;
        if(edge>-.116)wall=mix(vec3(.77,.69,.52),vec3(.11,.15,.18),max(panel,metal));
        if(edge>0.){
          float refl=smoothstep(.13,.96,fract(address.y));
          wall=mix(vec3(.026,.075,.117),vec3(.151,.291,.375),refl)*(.74+room*.44);
          if(fract(address.y)>.62+room*.29) wall=mix(wall,vec3(.51,.525,.44),.52);
          #ifdef HISTORIC
            float threshold=.63;
          #else
            float threshold=cells.x*cells.y>10.?.93:.83;
          #endif
          lamp=step(threshold,room)*(.21+.41*room)*smoothstep(0.,pixel,edge);
          float bar=min(abs(fract(address.x)-.5)*unitSize.x-.045,abs(fract(address.y)-.64)*unitSize.y-.032);
          float frame=(1.-smoothstep(-pixel*.5,pixel*.5,bar))*(1.-smoothstep(.085,.45,pixel));
          #ifdef HISTORIC
            wall=mix(wall,vec3(.82,.71,.56),frame);
          #else
            wall=mix(wall,vec3(.15,.193,.206),frame);
          #endif
          lamp*=1.-frame;
          wall*=smoothstep(-.075,.12,edge);
        }
        #ifdef HISTORIC
          float sill=abs(dist.y-.415);
          if(sill<.07 && fract(address.y)<.5 && inside.x>-.23)wall=vec3(.7,.57,.41);
          if(alt<.38)wall=vec3(.096,.097,.088);
          if(alt>dimensions.y-.29)wall=vec3(.76,.67,.5);
        #endif
        diffuseColor.rgb=wall;
      }
    `,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=vec3(1.,.58,.22)*lamp*dusk;
    `,
      )
}

export const historicMaterial = new T.MeshLambertMaterial()
historicMaterial.defines = { HISTORIC: 1 }
historicMaterial.onBeforeCompile = officeMaterial.onBeforeCompile

// Apply brick courses to tagged Blender parts only. Window lights vary by building.
export function finishArchitecture(shader) {
  const fields = 'varying vec3 worldPoint; varying float finishKind; flat varying float seed;'
  shader.vertexShader =
    fields +
    '\nattribute float finishType;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      worldPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      finishKind=finishType;
      seed=instanceMatrix[3].x+instanceMatrix[3].z;
      #include <project_vertex>
    `,
    )
  shader.fragmentShader =
    fields +
    '\n' +
    surfaceGLSL +
    tileCourses +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      if(finishKind< -1.5){
        vec3 axis=abs(normalize(cross(dFdx(worldPoint),dFdy(worldPoint))));
        if(axis.y>.2&&axis.y<.995){
          vec2 uv=vec2(axis.x>axis.z?worldPoint.z:worldPoint.x,worldPoint.y/max(.12,length(axis.xz)));
          float pixel=max(length(dFdx(uv)),length(dFdy(uv)));
          diffuseColor.rgb*=tilesAt(uv,pixel,step(diffuseColor.g*1.65,diffuseColor.r));
        }
      }else if(abs(intensity-.46)<.001||abs(intensity-.62)<.001){
        float nearGlass=1.-smoothstep(42.,130.,distance(cameraPosition,worldPoint));
        diffuseColor.rgb+=vec3(.014,.036,.053)*nearGlass*(1.-dusk)*(.6+.4*sin(worldPoint.y*2.15));
      }else if(finishKind>.5){
        vec2 uv=vec2(worldPoint.x+worldPoint.z,worldPoint.y);
        vec3 axis=abs(normalize(cross(dFdx(worldPoint),dFdy(worldPoint))));
        uv.x=axis.x>axis.z?worldPoint.z:worldPoint.x;
        diffuseColor.rgb=masonry(diffuseColor.rgb,uv,finishKind>2.5?1.:finishKind);
        diffuseColor.rgb*=mix(.68,1.,smoothstep(.15,2.,worldPoint.y));
      }
    `,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `
       #include <emissivemap_fragment>
       if (finishKind>2.5) {
         float v=max(0.,worldPoint.y);
         float u=worldPoint.x*.78+worldPoint.z*.63;
         float beam=pow(max(0.,cos(u*.85)),4.);
         totalEmissiveRadiance+=vec3(.39,.177,.054)*dusk*(.17+.54*beam)*exp(-v*.067);
       }
    `,
      )
      .replace(
        'intensity * dusk;',
        'intensity * dusk * (intensity > .8 ? 1. : .22+.78*step(.49, randomCell(vec2(floor(seed*2.),floor(worldPoint.y/3.35)))));',
      )
}

const facadeVariants = new Map()
export function facadeLevels(material, levels) {
  if (!levels || !material) return material
  const key = material.id + ':' + levels
  if (!facadeVariants.has(key)) {
    const variant = material.clone()
    variant.defines = material.defines
    variant.onBeforeCompile = (shader) => {
      shader.materialFloors = levels
      material.onBeforeCompile(shader)
    }
    facadeVariants.set(key, variant)
  }
  return facadeVariants.get(key)
}
