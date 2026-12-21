// Your uploaded wallpaper, kept in IndexedDB on this computer. One image at a time: a new upload
// replaces it. Kept out of chrome.storage so the live data reads every page makes stay small.
import { fitWithin, MAX_UPLOAD_WIDTH } from '../shared/wallpaper.js'

const DB = 'livingos'
const STORE = 'wallpaper'
const KEY = 'upload'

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

export async function loadUpload() {
  const blob = await run('readonly', (s) => s.get(KEY))
  return blob instanceof Blob ? blob : null
}

// Forgets your photo. The file you picked is still on your computer, so there's no asking first.
export async function removeUpload() {
  await run('readwrite', (s) => s.delete(KEY))
}

export async function saveUpload(file) {
  const blob = await shrinkImage(file)
  await run('readwrite', (s) => s.put(blob, KEY))
}

// Anything wider than 2560 px comes down to that width. Throws if the file isn't a readable image.
export async function shrinkImage(file, maxW = MAX_UPLOAD_WIDTH) {
  const bitmap = await createImageBitmap(file)
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height, maxW)
    const canvas = new OffscreenCanvas(width, height)
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high' // the default skips detail when Chrome draws on the CPU: moiré
    ctx.drawImage(bitmap, 0, 0, width, height)
    return await canvas.convertToBlob({ type: 'image/webp', quality: 0.86 })
  } finally {
    bitmap.close()
  }
}
