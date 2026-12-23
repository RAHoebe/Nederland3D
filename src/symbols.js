import { OVERVIEW_DISTANCE } from './mapScale.js'
import { elevationAt } from './relief.js'
import * as T from 'three'
export function routeLabels(state, focus) {
  const group = document.getElementById('routeLabels'),
    pool = [],
    v = new T.Vector3()
  const dots = document.createElement('canvas')
  dots.style.cssText = 'position:fixed;inset:0;pointer-events:none'
  group.append(dots)
  return (targets, camera, selected, distance) => {
    dots.hidden = !(distance >= OVERVIEW_DISTANCE && state.train)
    if (!dots.hidden) {
      if (dots.width !== innerWidth) dots.width = innerWidth
      if (dots.height !== innerHeight) dots.height = innerHeight
      const ctx = dots.getContext('2d')
      ctx.clearRect(0, 0, innerWidth, innerHeight)
      for (const [id, p] of targets) {
        if (p.kind !== 'train' || p.hidden) continue
        v.set(p.x, 3, p.z).project(camera)
        if (Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) > 1) continue
        ctx.beginPath()
        ctx.arc(
          ((v.x + 1) * innerWidth) / 2,
          ((1 - v.y) * innerHeight) / 2,
          id === selected ? 6 : 3.25,
          0,
          Math.PI * 2,
        )
        ctx.fillStyle = p.estimate ? '#fff9e6' : '#00736b'
        ctx.strokeStyle = p.estimate ? '#00736b' : '#fff9e6'
        ctx.fill()
        ctx.stroke()
      }
    }
    const cells = new Set()
    let n = 0
    if (state.trainLabels || state.busLabels)
      for (const [id, p] of targets) {
        if (
          p.hidden ||
          id === selected ||
          !(p.kind === 'train' ? state.trainLabels : p.kind === 'bus' && state.busLabels)
        )
          continue
        v.set(p.x, (p.y || 0) + 5 + elevationAt(p.x, p.z), p.z).project(camera)
        if (Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.9 || Math.abs(v.z) > 1) continue
        const x = Math.round(((1 + v.x) * innerWidth) / 2),
          y = Math.round(((1 - v.y) * innerHeight) / 2) - 11
        if (y < 90 || y > innerHeight - 78) continue
        const key = Math.floor(x / 84) + ',' + Math.floor(y / 31)
        if (cells.has(key)) continue
        cells.add(key)
        let button = pool[n]
        if (!button) {
          button = document.createElement('button')
          button.onclick = () => focus(button.dataset.target)
          group.append(button)
          pool.push(button)
        }
        button.hidden = false
        button.dataset.target = id
        button.className = p.mode || p.kind
        const text = p.short || p.title.split(' · ')[0]
        if (button.textContent !== text) button.textContent = text
        button.title = p.title + ' · ' + p.source
        button.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-100%)'
        if (++n >= 140) break
      }
    for (let i = n; i < pool.length; i++) pool[i].hidden = true
  }
}
