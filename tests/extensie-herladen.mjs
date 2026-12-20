import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { setImmediate } from 'node:timers/promises'

const code = readFileSync(new URL('../browser-extensie/kaart.js', import.meta.url), 'utf8')
const request = { type: 'nederland3d-rail', rail: 'trains', id: 17 }

async function openMap(withMenu = false) {
  const window = new EventTarget()
  const document = new EventTarget()
  const replies = [],
    notices = []
  const dataset = {}
  document.documentElement = { dataset }
  document.querySelector = () => true
  document.getElementById = (id) => (withMenu && id === 'gLoad' ? new EventTarget() : null)
  document.createElement = () => Object.assign(new EventTarget(), { style: {} })
  document.body = { append: (node) => notices.push(node) }
  window.postMessage = (data) => replies.push(data)
  const chrome = {
    runtime: {
      id: 'test',
      onMessage: {
        addListener(fn) {
          this.receive = fn
        },
      },
      getURL: (file) => 'chrome-extension://test/' + file,
      sendMessage: async () => ({ available: true }),
    },
  }
  runInNewContext(code, { window, document, chrome, AbortController })
  await setImmediate()
  assert.equal(replies.pop()?.available, true)
  const send = async (data) => {
    window.dispatchEvent(Object.assign(new Event('message'), { source: window, data }))
    await setImmediate()
  }
  return { window, chrome, dataset, notices, replies, send }
}

test('Open kaart ruimt oude listeners op wanneer Chrome de runtime verwijdert', async () => {
  const { window, chrome, dataset, notices, replies, send } = await openMap()
  delete chrome.runtime
  await send(request)
  assert.equal(replies.pop().result, null)
  assert.equal(dataset.verkeer, undefined)
  assert.equal(dataset.garmin, undefined)
  window.dispatchEvent(new Event('focus'))
  await send({ type: 'nl3d-check-ns' })
  await send({ type: 'nederland3d-request', feed: 'ov' })
  assert.equal(replies.length, 0)
  assert.equal(notices.length, 1)
  assert.equal(notices[0].id, 'nl3d-extension-refresh')
})

test('Herstart vangt een synchrone fout én een afgewezen bericht op', async () => {
  for (const asyncFailure of [false, true]) {
    const { chrome, notices, send } = await openMap()
    chrome.runtime.sendMessage = () => {
      const error = new Error('Extension context invalidated.')
      if (asyncFailure) return Promise.reject(error)
      throw error
    }
    await send(request)
    assert.equal(notices.length, 1)
  }
})

test('Een tijdelijke onderbreking laat de eerstvolgende aanvraag gewoon door', async () => {
  const { chrome, replies, notices, send } = await openMap()
  chrome.runtime.sendMessage = async () => {
    throw new Error('Message port closed')
  }
  await send(request)
  assert.equal(replies.pop().result, null)
  chrome.runtime.sendMessage = async () => ({ treinen: [5460] })
  await send(request)
  assert.equal(replies.pop().result.treinen[0], 5460)
  assert.equal(notices.length, 0)
})

test('Een laat antwoord van de vorige extensie bereikt de kaart niet', async () => {
  const { window, chrome, replies, notices, send } = await openMap()
  const { promise, resolve } = Promise.withResolvers()
  chrome.runtime.sendMessage = () => promise
  await send(request)
  delete chrome.runtime.id
  window.dispatchEvent(new Event('focus'))
  resolve({ treinen: [5460] })
  await setImmediate()
  assert.equal(replies.pop().result, null)
  assert.equal(notices.length, 1)
})

test('Een al geopende kaart ontvangt ook de eerste Garmin-index tijdens synchronisatie', async () => {
  const { chrome, replies, send } = await openMap(true)
  chrome.runtime.sendMessage = async () => ({ tracks: [] })
  await send({ type: 'nl3d-catalogue' })
  assert.equal(replies.pop().data.tracks.length, 0)
  const rows = Array.from({ length: 682 }, (_, i) => ({ ref: String(i) }))
  chrome.runtime.sendMessage = async (m) => ({
    tracks: m.refs ? m.refs.map((ref) => ({ ref, lines: [[1, 2]] })) : rows,
  })
  chrome.runtime.onMessage.receive({ type: 'route-update' })
  await setImmediate()
  assert.equal(replies.pop().data.tracks.length, 682)
  await send({ type: 'nl3d-lines', refs: ['681'], request: 7 })
  assert.equal(replies.pop().tracks[0].ref, '681')
})
