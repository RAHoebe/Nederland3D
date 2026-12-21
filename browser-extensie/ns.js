import { readNSKey } from './read-key.js'
if (window.top !== window && (await chrome.runtime.sendMessage({ garmin: 'frame' })) !== true)
  throw new Error('Open via Nederland3D.')
document.querySelector('main').hidden = false
const el = (id) => document.getElementById(id)
function switchPane(train) {
  el('nsForm').hidden = !train
  el('garminForm').hidden = train
  el('nsPane').setAttribute('aria-pressed', String(train))
  el('garminPane').setAttribute('aria-pressed', String(!train))
}
el('nsPane').onclick = () => switchPane(true)
el('garminPane').onclick = () => switchPane(false)
const media = window.matchMedia('(prefers-color-scheme: dark)')
const applyTheme = () => document.documentElement.classList.toggle('dark', media.matches)
applyTheme()
media.addEventListener('change', applyTheme)
window.addEventListener('message', (e) => {
  if (e.source === window.parent && window.parent !== window && e.data?.type === 'nederland3d-options') {
    document.documentElement.classList.toggle('dark', e.data.dark === true)
    if (e.data.tab) switchPane(e.data.tab === 'ns')
  }
})
const status = (text) => (el('status').textContent = text)
const local = chrome.storage.local
await local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
const present = !!(await local.get('ns')).ns
el('forget').hidden = !present
status(present ? 'NS-sleutel opgeslagen op dit apparaat.' : 'Nog geen NS-sleutel opgeslagen.')
async function save(key) {
  el('key').value = ''
  if (!key || !/^[\w-]{8,160}$/.test(key)) return status('Geen geldige NS-sleutel gevonden.')
  const controls = document.querySelectorAll('input, button')
  controls.forEach((c) => (c.disabled = true))
  status('Sleutel controleren bij NS…')
  try {
    const response = await fetch('https://gateway.apiportal.ns.nl/virtual-train-api/api/vehicle', {
      headers: { 'Ocp-Apim-Subscription-Key': key },
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(14000),
    })
    if (!response.ok || !Array.isArray((await response.json()).payload?.treinen)) throw new Error()
    await local.set({ ns: key })
    el('forget').hidden = false
    status('NS-sleutel gecontroleerd en lokaal bewaard. Je kunt terug naar de kaart.')
  } catch {
    status('Bewaren mislukt. Controleer de sleutel en de verbinding met NS.')
  } finally {
    controls.forEach((c) => (c.disabled = false))
  }
}
el('key').form.onsubmit = (e) => {
  e.preventDefault()
  save(el('key').value.trim())
}
el('file').onchange = async (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  try {
    await save(file.size < 64000 && readNSKey(await file.text()))
  } catch {
    status('Kan bestand niet lezen.')
  }
}
el('forget').onclick = async () => {
  await local.remove('ns')
  el('forget').hidden = true
  status('De NS-sleutel is uit de extensie verwijderd.')
}

const call = (garmin, values = {}) => chrome.runtime.sendMessage({ garmin, ...values })
const gStatus = (text) => (el('gStatus').textContent = text)
async function options(init = false) {
  const { settings: c, status, busy } = await call('status')
  el('gForget').hidden = !c
  el('gSave').disabled = busy
  el('gPause').hidden = !busy
  if (init) {
    el('gGrant').hidden = true
    const files = new Set()
    const { requestedMap } = await chrome.storage.session.get('requestedMap')
    if (requestedMap) files.add(requestedMap)
    if (c) files.add(c.file)
    const select = el('gFile')
    select.replaceChildren(new Option('Open eerst ⚙ naast Garmin op de kaart', ''))
    for (const path of files) select.add(new Option(decodeURI(path).slice(8), path))
    if (c) {
      select.value = c.file
      el('gGrant').hidden = !requestedMap || requestedMap === c.file
      if (!el('gGrant').hidden) {
        el('gGrant').textContent = 'Toegang verplaatsen naar ' + decodeURI(requestedMap).slice(8)
        el('gGrant').onclick = async () => {
          const result = await call('toegang', { file: requestedMap })
          if (!result?.ok) return gStatus(result?.error || 'Kan toegang niet wijzigen.')
          select.value = requestedMap
          el('gGrant').hidden = true
          gStatus('Kaart gekoppeld. De opgeslagen tracks zijn beschikbaar.')
        }
      }
      el('gKey').placeholder = 'Sleutel bewaard · laat leeg voor behoud'
      el('gSince').value = c.since
      el('gLimit').value = c.limit
      el('gOpen').checked = c.onOpen !== false
      el('gAuto').checked = c.auto
      el('gColor').value = c.color
      el('gPreset').value = c.color
      el('gWidth').value = c.width
    } else if (files.size === 1) select.selectedIndex = 1
  }
  gStatus(c ? status || 'Verbonden met Garmin.' : 'Nog geen Garmin-account verbonden.')
  if (busy) setTimeout(() => options(), 1500)
}
el('gPreset').onchange = (e) => {
  if (e.target.value) el('gColor').value = e.target.value
}
el('gColor').oninput = () => (el('gPreset').value = '')
el('gImport').onchange = async (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  const text = file.size < 100000 ? await file.text() : ''
  const key = text.match(/GCDC_[a-zA-Z0-9._+\/=~-]+/)?.[0]
  el('gKey').value = key || ''
  gStatus(key ? 'Sleutel gevonden. Kies Bewaren en bijwerken.' : 'Geen Garmin-sleutel gevonden.')
}
el('gForm').onsubmit = async (e) => {
  e.preventDefault()
  el('gSave').disabled = true
  const key = el('gKey').value.trim()
  el('gKey').value = ''
  gStatus('Koppeling controleren…')
  const result = await call('bewaar', {
    key,
    file: el('gFile').value,
    color: el('gColor').value,
    width: el('gWidth').value,
    since: el('gSince').value,
    limit: Number(el('gLimit').value),
    auto: el('gAuto').checked,
    onOpen: el('gOpen').checked,
  }).catch(() => null)
  if (!result?.ok) {
    el('gSave').disabled = false
    return gStatus(result?.error || 'Extensie niet beschikbaar.')
  }
  await options(true)
}
el('gForget').onclick = async () => {
  await call('wis')
  el('gKey').value = ''
  el('gKey').placeholder = 'Garmin Connect Personal API key'
  await options(true)
}
await options(true)

el('gPause').onclick = async () => {
  await call('stop')
  await options()
}
