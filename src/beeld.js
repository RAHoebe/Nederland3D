// MSAA is a context creation attribute. Only change it on explicit reload.
export function graphicsControls() {
  const byId = (id) => document.getElementById(id)
  const aa = byId('antialias'),
    scale = byId('renderScale'),
    shadows = byId('shadowSize'),
    apply = byId('applyAA')
  const key = (control) => 'nl3d-' + control.id
  for (const control of [aa, scale, shadows]) {
    try {
      const saved = localStorage.getItem(key(control))
      if ([...control.options].some((o) => o.value === saved)) control.value = saved
    } catch {}
  }
  const antialias = aa.value === 'on'
  return {
    antialias,
    resolution(quality, renderer) {
      const gl = renderer.getContext()
      const hardware = renderer.capabilities.maxTextureSize
      const cap = Math.min(hardware, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE))
      const ratio = scaleFactor(
        quality.pixels,
        Number(scale.value),
        devicePixelRatio,
        innerWidth,
        innerHeight,
        cap,
      )
      const actual = gl.getContextAttributes()?.antialias
      const samples = actual ? gl.getParameter(gl.SAMPLES) : 0
      byId('graphicsStatus').textContent =
        'WebGL 2 · ' +
        Math.floor(innerWidth * ratio) +
        ' × ' +
        Math.floor(innerHeight * ratio) +
        ' px · ' +
        (actual ? (samples > 1 ? samples + '× MSAA' : 'anti-aliasing aan') : 'anti-aliasing uit')
      return ratio
    },
    shadow(quality) {
      return shadows.value === 'auto' ? quality.shadow : Number(shadows.value)
    },
    connect(resize, updateQuality, locationHash) {
      const save = (control) => {
        try {
          localStorage.setItem(key(control), control.value)
          return true
        } catch {
          byId('graphicsStatus').textContent = 'De browser blokkeert het bewaren van instellingen.'
          return false
        }
      }
      scale.onchange = () => {
        resize()
        save(scale)
      }
      shadows.onchange = () => {
        updateQuality()
        save(shadows)
      }
      aa.onchange = () => {
        apply.hidden = (aa.value === 'on') === antialias
      }
      apply.onclick = () => {
        if (!save(aa)) return
        if (!location.hash.includes('tour=')) history.replaceState(null, '', locationHash())
        location.reload()
      }
    },
  }
}
export function scaleFactor(pixels, scale, dpr, width, height, max) {
  const base = Math.min(dpr || 1, pixels)
  const desired = base * (scale || 1)
  // Bound supersampling on very large displays without changing the preset.
  const limit = Math.max(base, Math.sqrt(13e6 / Math.max(1, width * height)))
  return Math.min(desired, limit, max / Math.max(1, width, height))
}
