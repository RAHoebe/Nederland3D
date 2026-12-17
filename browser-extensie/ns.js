import { readNSKey } from './read-key.js'
const el = (id) => document.getElementById(id)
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
document.querySelector('form').onsubmit = (e) => {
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
