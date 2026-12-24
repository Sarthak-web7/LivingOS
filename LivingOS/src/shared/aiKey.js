// Your own Gemini API key, which turns on the AI features: "Tell LivingOS" and the YouTube video check.
// LivingOS ships without a key. With none saved those two stay off and everything else works.
//
// Storage: the key is in IndexedDB (livingos-ai), which only LivingOS's own pages and worker can open;
// chrome.storage would hand it to the content scripts in every website's process. Local `ai` { on } says
// only that there is one, so the pages and the islands know.
export const MODEL_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest'
export const GET_KEY_URL = 'https://aistudio.google.com/apikey'

const DB = 'livingos-ai'
const STORE = 'keys'
const SLOT = 'gemini'
const CHECK_MS = 10_000

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run(mode, fn) {
  const db = await openDb()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = fn(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

const idb = {
  get: () => run('readonly', (s) => s.get(SLOT)),
  put: (key) => run('readwrite', (s) => s.put(key, SLOT)),
  delete: () => run('readwrite', (s) => s.delete(SLOT)),
}

// The saved key, or '' when there is none.
export async function readKey({ store = idb } = {}) {
  try {
    return (await store.get()) || ''
  } catch {
    return ''
  }
}

export async function saveKey(key, { store = idb } = {}) {
  await store.put(key)
  await chrome.storage.local.set({ ai: { on: true } })
}

export async function removeKey({ store = idb } = {}) {
  await store.delete()
  await chrome.storage.local.set({ ai: { on: false } })
}

// What was pasted, without the spaces, line breaks and quotes that come along from a file.
export function cleanKey(text) {
  return String(text ?? '').trim().replace(/^(['"])(.*)\1$/, '$2').trim()
}

export const keyHeader = (key) => ({ 'x-goog-api-key': key })

// What Google's error answer means: 'key' (not a working key), 'quota' (out of requests for now), or
// 'offline' for anything else, which trying again may fix.
export function whyFailed(status, body) {
  if (status === 429) return 'quota'
  const invalid = body?.error?.details?.some((d) => d.reason === 'API_KEY_INVALID')
  return invalid || status === 401 || status === 403 ? 'key' : 'offline'
}

// Asks Google whether the key works, by reading about the model: no prompt, so it uses nothing up.
// null when it does, else 'key' or 'offline'. One that's only out of requests works.
export async function checkKey(key, { fetch = globalThis.fetch } = {}) {
  if (!/^[\x21-\x7e]+$/.test(key)) return 'key'
  try {
    const res = await fetch(MODEL_URL, { headers: keyHeader(key), signal: AbortSignal.timeout(CHECK_MS) })
    if (res.ok) return null
    const why = whyFailed(res.status, await res.json().catch(() => null))
    return why === 'quota' ? null : why
  } catch {
    return 'offline'
  }
}
