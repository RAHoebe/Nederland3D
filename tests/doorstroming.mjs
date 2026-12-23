import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { loadModels, Path } from '../src/geometry.js'
import models from '../models/modellen.json' with { type: 'json' }
import { vehicles } from '../src/vehicles.js'
import { streetLife } from '../src/streetlife.js'
import { motorways } from '../src/motorways.js'
import { setCartoon } from '../src/cartoon.js'
loadModels(models)

const origin = [0, 0],
  left = [-220, 0],
  right = [220, 0],
  north = [0, -220],
  south = [0, 220]
const horizontal = [left, origin, right],
  vertical = [north, origin, south]
const layouts = {
  'Vier richtingen': [horizontal, vertical, [...horizontal].reverse(), [...vertical].reverse()].map(
    (path) => ['auto', path],
  ),
  'Haakse bocht': [
    ['auto', [left, origin]],
    ['auto', [origin, north]],
  ],
  Kruispunt: [
    ['auto', horizontal],
    ['auto', vertical],
  ],
  'T-splitsing': [
    ['auto', horizontal],
    ['auto', [south, origin]],
  ],
  Tegenliggers: [
    ['auto', horizontal],
    ['auto', [...horizontal].reverse()],
  ],
  Winkelstraat: [
    ['winkel', horizontal],
    ['winkel', vertical],
  ],
  Fietsoversteek: [
    ['fiets', horizontal],
    ['auto', vertical],
  ],
  Snelweg: null,
}

for (const scale of [1, 4])
  for (const [name, streets] of Object.entries(layouts)) {
    test(name + ' bij ' + scale + '×', (t) => {
      setCartoon(scale)
      const view = () => ({ x: 0, z: 0, d: 200 }),
        state = { car: true, people: true },
        scene = new Scene(),
        draw = vehicles(scene, view, state)
      const targets = new Map(),
        history = new Map()
      let frame = 0,
        longest = 0,
        passed = 0,
        drawn = 0,
        turns = 0
      const proxy = {
        passing: draw.passing,
        place(model, p, a, phase, o) {
          const ok = draw.place(model, p, a, phase, o)
          if (ok === false || !o) return ok
          const last = history.get(o)
          drawn++
          if (last && last.frame === frame - 1) {
            const dist = Math.hypot(p.x - last.x, p.z - last.z)
            const stopped = dist < 0.001 ? last.stopped + 1 : 0
            longest = Math.max(longest, stopped)
            if (Math.hypot(p.x, p.z) < 10 && Math.hypot(last.x, last.z) >= 10) passed++
            if (model.startsWith('car') && Math.cos(a - last.a) < 0) turns++
            history.set(o, { ...p, a, frame, stopped })
          } else history.set(o, { ...p, a, frame, stopped: 0 })
          return ok
        },
      }
      const sim = streets
        ? streetLife({ streets, moorings: [], blocks: [], waterways: [] }, state, proxy, view, targets, {})
        : motorways(scene, [{ kind: 20, lanes: 3, path: new Path(horizontal), name: 'A1', seed: 1 }], state)
      for (; frame < 900; frame++) {
        targets.clear()
        draw.begin()
        if (streets) sim(0.05, frame * 0.05, frame * 50)
        else sim(view(), 0.05, proxy, targets)
        draw.end()
      }
      t.diagnostic(JSON.stringify({ drawn, longest: longest * 0.05, passed, turns }))
      assert.ok(drawn > 900)
      assert.ok(passed >= 1)
      assert.equal(turns, 0)
      assert.ok(longest < 100)
      if (name === 'Winkelstraat') assert.ok(drawn > 150000)
      if (name === 'Snelweg') assert.ok(passed > 45)
      if (name === 'Tegenliggers') assert.ok(longest < 5)
      setCartoon(1)
    })
  }
