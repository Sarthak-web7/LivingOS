// Your own Gemini key: cleaning what was pasted, checking it with Google, and what a refusal means.
// Run with: npm test
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { fakeChrome } from '../background/fake-chrome.js'
import { checkKey, cleanKey, readKey, removeKey, saveKey, whyFailed } from './aiKey.js'

beforeEach(() => {
  globalThis.chrome = fakeChrome()
})

const invalid = { error: { code: 400, details: [{ '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason: 'API_KEY_INVALID' }] } }
const reply = (status, body = {}) => async () => ({ ok: status < 300, status, json: async () => body })
const memory = (value) => ({ get: async () => value, put: async (v) => void (value = v), delete: async () => void (value = undefined) })

test('a pasted key loses its spaces, line breaks and quotes', () => {
  assert.equal(cleanKey("  'AIzaTest'\r\n"), 'AIzaTest')
  assert.equal(cleanKey('"AIzaTest"'), 'AIzaTest')
  assert.equal(cleanKey(undefined), '')
})

test('a refusal is the key, the quota, or anything else', () => {
  assert.equal(whyFailed(400, invalid), 'key')
  assert.equal(whyFailed(403, {}), 'key')
  assert.equal(whyFailed(401, null), 'key')
  assert.equal(whyFailed(429, {}), 'quota')
  assert.equal(whyFailed(400, {}), 'offline')
  assert.equal(whyFailed(503, null), 'offline')
})

test('a key is checked without a prompt, in a header and never in the address', async () => {
  let asked
  const why = await checkKey('k1', { fetch: async (url, init) => ((asked = { url, init }), { ok: true, status: 200 }) })
  assert.equal(why, null)
  assert.ok(!asked.url.includes('k1'))
  assert.equal(asked.init.headers['x-goog-api-key'], 'k1')
  assert.equal(asked.init.method ?? 'GET', 'GET')
})

test('a key Google turns down says why; one that is only out of requests is still good', async () => {
  assert.equal(await checkKey('bad', { fetch: reply(400, invalid) }), 'key')
  assert.equal(await checkKey('busy', { fetch: reply(429) }), null)
  assert.equal(await checkKey('k', { fetch: async () => { throw new TypeError('Failed to fetch') } }), 'offline')
})

test('nothing, or text that can’t be a key, is turned down without asking Google', async () => {
  const never = async () => assert.fail('asked')
  for (const bad of ['', 'two words', 'ключ']) assert.equal(await checkKey(bad, { fetch: never }), 'key', bad)
})

test('chrome.storage only ever hears that there is a key, not what it is', async () => {
  const store = memory()
  await saveKey('secret-key', { store })
  assert.equal(await readKey({ store }), 'secret-key')
  assert.deepEqual(await chrome.storage.local.get(null), { ai: { on: true } })
  await removeKey({ store })
  assert.equal(await readKey({ store }), '')
  assert.deepEqual(await chrome.storage.local.get(null), { ai: { on: false } })
})

test('a store that can’t be opened reads as no key', async () => {
  assert.equal(await readKey(), '') // node has no indexedDB
})
