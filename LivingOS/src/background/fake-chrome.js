// A stand-in for chrome.storage in node tests: `globalThis.chrome = fakeChrome()`.
// Values are copied in and out, as Chrome does, so a test can't share an object with the store.
function area() {
  const data = {}
  return {
    async get(keys) {
      if (keys == null) return structuredClone(data)
      if (typeof keys === 'string') keys = [keys]
      const out = {}
      if (Array.isArray(keys)) {
        for (const k of keys) if (k in data) out[k] = structuredClone(data[k])
      } else {
        for (const [k, fallback] of Object.entries(keys)) out[k] = k in data ? structuredClone(data[k]) : fallback
      }
      return out
    },
    async set(items) {
      for (const [k, v] of Object.entries(items)) data[k] = structuredClone(v)
    },
    async remove(keys) {
      for (const k of [].concat(keys)) delete data[k]
    },
  }
}

export function fakeChrome() {
  return { storage: { local: area(), session: area() } }
}
