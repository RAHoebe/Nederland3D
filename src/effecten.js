import { loadAsset } from './lazy.js'
import { soundScene, zoomGain } from './geluid.js'

function setting(name, fallback = 0) {
  try {
    const n = Number(localStorage.getItem('nl3d-' + name))
    if (n > 0 && n <= 100) return n
  } catch {}
  return fallback
}
function remember(name, value) {
  try {
    localStorage.setItem('nl3d-' + name, String(value))
  } catch {}
}

export function effects(el, icon, readPacked) {
  const blur = el('miniatureBlur')
  const miniature = el('miniature')
  const volume = el('volume')
  const sound = el('sound')
  function display(control, text) {
    el(control.id + 'Value').textContent = text
    control.setAttribute('aria-valuetext', text)
  }
  function focus() {
    const n = miniature.valueAsNumber
    blur.hidden = !n
    blur.style.setProperty('--focus-blur', 'min(' + n * 0.055 + 'px, ' + n * 0.006 + 'vmin)')
    display(miniature, n ? n + '%' : 'Uit')
  }
  miniature.value = setting('miniature')
  focus()
  miniature.oninput = () => {
    focus()
    remember('miniature', miniature.value)
  }

  let previous = setting('lastVolume', 35)
  let level = setting('volume')
  let ctx,
    master,
    packed,
    next = 0
  const tracks = new Map()
  function updateButton() {
    volume.value = level
    display(volume, level ? level + '%' : 'Uit')
    sound.title = level ? 'Geluid dempen' : 'Omgevingsgeluid aanzetten bij inzoomen'
    sound.setAttribute('aria-label', sound.title)
    sound.setAttribute('aria-pressed', String(level > 0))
    icon(sound, level ? 'sound' : 'mute')
  }
  function silence() {
    if (!master) return
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.025)
    for (const track of tracks.values()) stop(track)
    next = 0
  }
  function fail() {
    silence()
    level = 0
    updateButton()
    display(volume, 'Fout')
    sound.title = 'Geluid niet beschikbaar. Controleer de kaartbestanden en probeer opnieuw.'
    sound.setAttribute('aria-label', sound.title)
  }

  // Open the audio context in a user gesture, including after a reload.
  function unlock() {
    if (!level || document.hidden) return
    try {
      if (!ctx) {
        ctx = new AudioContext()
        master = ctx.createGain()
        master.gain.value = 0
        master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
      }
      if (ctx.state !== 'running') ctx.resume().catch(fail)
    } catch {
      fail()
    }
  }
  function setVolume(n) {
    level = n
    if (level) {
      previous = level
      remember('lastVolume', previous)
    }
    remember('volume', level)
    updateButton()
    if (level) unlock()
    else silence()
    next = 0
  }
  volume.oninput = () => setVolume(volume.valueAsNumber)
  sound.onclick = () => setVolume(level ? 0 : previous)
  updateButton()
  for (const event of ['pointerdown', 'keydown', 'touchend'])
    window.addEventListener(event, unlock, { passive: true })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) silence()
  })
  window.addEventListener('pagehide', silence)
  el('view').addEventListener('webglcontextlost', silence)

  function prepare(name) {
    const track = {}
    tracks.set(name, track)
    packed ??= loadAsset('sfeer')
      .then((ok) => {
        if (!ok) throw Error('Geluid ontbreekt')
        return readPacked('sfeer')
      })
      .catch((error) => {
        packed = null
        throw error
      })
    packed
      .then((data) => ctx.decodeAudioData(Uint8Array.from(atob(data[name]), (c) => c.charCodeAt(0)).buffer))
      .then((buffer) => {
        track.buffer = buffer
      })
      .catch(() => {
        tracks.delete(name)
        fail()
      })
  }

  function stop(track) {
    if (!track.source) return
    track.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.07)
    track.source.stop(ctx.currentTime + 0.4)
    track.source = null
  }
  function play(track, { gain, pan }) {
    if (!track.buffer) return
    if (!track.source) {
      const source = (track.source = ctx.createBufferSource())
      const fader = (track.gain = ctx.createGain())
      const stereo = (track.stereo = ctx.createStereoPanner())
      fader.gain.value = 0
      stereo.pan.value = pan
      source.buffer = track.buffer
      source.loop = true
      source.playbackRate.value = 0.97 + Math.random() * 0.06
      source.connect(fader).connect(stereo).connect(master)
      source.onended = () => {
        source.disconnect()
        fader.disconnect()
        stereo.disconnect()
      }
      source.start(0, Math.random() * track.buffer.duration)
    }
    track.gain.gain.setTargetAtTime(gain, ctx.currentTime, 0.16)
    track.stereo.pan.setTargetAtTime(pan, ctx.currentTime, 0.12)
  }

  return {
    begin(now, view) {
      if (!level || ctx?.state !== 'running' || document.hidden || now < next) return
      next = now + 150
      const traffic = []
      const moving = zoomGain(view.d)
        ? (name, x, y, z) => {
            if (Math.abs(view.x - x) < 180 && Math.abs(view.z - z) < 180) traffic.push([name, x, y, z])
          }
        : null
      return { traffic, moving }
    },
    mix(sample, view, camera, tiles, state, height) {
      const zoom = zoomGain(view.d)
      const channels = zoom ? soundScene(sample, view, camera, tiles, state, height) : new Map()
      master.gain.setTargetAtTime((level / 100) * zoom, ctx.currentTime, 0.08)
      for (const name of channels.keys()) if (!tracks.has(name)) prepare(name)
      for (const [name, track] of tracks) {
        const channel = channels.get(name)
        if (channel) play(track, channel)
        else stop(track)
      }
    },
  }
}
