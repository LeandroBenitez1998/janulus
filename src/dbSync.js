import { BACKUP_KEYS, LAST_BACKUP_KEY } from './backup.js'

const SYNC_KEYS = [...BACKUP_KEYS, LAST_BACKUP_KEY]
const API_BASE = '/api'

let dbAvailable = false
let syncTimer = null
let lastSyncedAt = 0
let autoInstalled = false
const pendingKeys = new Set()

export function collectSyncEntries(storage = localStorage, onlyKeys = null) {
  const keys = onlyKeys ? Array.from(onlyKeys).filter((k) => SYNC_KEYS.includes(k)) : SYNC_KEYS
  const entries = []
  for (const key of keys) {
    try {
      const value = storage.getItem(key)
      if (typeof value === 'string') {
        entries.push({ key, value })
      }
    } catch {
      /* ignore */
    }
  }
  return entries
}

export function getDbSyncStatus() {
  return {
    connected: dbAvailable,
    lastSyncedAt,
    pendingCount: pendingKeys.size,
  }
}

/**
 * Checks the local Blood + bsqlite server (`127.0.0.1:3001` via Vite `/api` proxy).
 * - If offline, falls back cleanly to localStorage with zero errors.
 * - If online and DB is empty while localStorage has progress, seeds SQLite automatically.
 * - If online and localStorage is missing keys that exist in SQLite, hydrates localStorage.
 */
export async function syncWithLocalDb(storage = localStorage, fetchImpl = fetch) {
  try {
    const healthRes = await fetchImpl(`${API_BASE}/health`, { method: 'GET' })
    if (!healthRes.ok) {
      dbAvailable = false
      return { connected: false, hydrated: 0, seeded: 0 }
    }
    const health = await healthRes.json()
    if (!health?.ok) {
      dbAvailable = false
      return { connected: false, hydrated: 0, seeded: 0 }
    }
    dbAvailable = true

    const stateRes = await fetchImpl(`${API_BASE}/state`, { method: 'GET' })
    if (!stateRes.ok) return { connected: true, hydrated: 0, seeded: 0 }
    const payload = await stateRes.json()
    const dbMap = new Map((payload?.entries || []).map((e) => [e.key, e.value]))

    let hydrated = 0
    for (const [key, val] of dbMap.entries()) {
      if (!SYNC_KEYS.includes(key) || typeof val !== 'string') continue
      if (storage.getItem(key) == null) {
        storage.setItem(key, val)
        hydrated += 1
      }
    }

    const localEntries = collectSyncEntries(storage)
    const missingInDb = localEntries.filter((e) => !dbMap.has(e.key) || dbMap.get(e.key) !== e.value)
    let seeded = 0
    if (missingInDb.length > 0 && hydrated === 0) {
      const putRes = await fetchImpl(`${API_BASE}/state`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries: missingInDb }),
      })
      if (putRes.ok) {
        const putJson = await putRes.json()
        seeded = putJson?.saved || missingInDb.length
        lastSyncedAt = Date.now()
      }
    }

    return { connected: true, hydrated, seeded, keys: health.keys || 0 }
  } catch {
    dbAvailable = false
    return { connected: false, hydrated: 0, seeded: 0 }
  }
}

async function sendEntries(entries, fetchImpl = fetch, keepalive = false) {
  if (!entries.length) return { ok: true, saved: 0 }
  try {
    const res = await fetchImpl(`${API_BASE}/state`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entries }),
      ...(keepalive ? { keepalive: true } : {}),
    })
    if (!res.ok) return { ok: false, saved: 0 }
    const json = await res.json()
    dbAvailable = true
    lastSyncedAt = Date.now()
    return { ok: true, saved: json?.saved || entries.length }
  } catch {
    dbAvailable = false
    return { ok: false, saved: 0 }
  }
}

/** Pushes changed `janulus.*` keys to local Blood + bsqlite server (debounced). */
export function scheduleDbSync(storage = localStorage, delayMs = 800, fetchImpl = fetch, key = null) {
  if (key && SYNC_KEYS.includes(key)) pendingKeys.add(key)
  if (!dbAvailable) return
  if (syncTimer) globalThis.clearTimeout(syncTimer)
  syncTimer = globalThis.setTimeout(async () => {
    syncTimer = null
    const keysToPush = pendingKeys.size > 0 ? new Set(pendingKeys) : null
    const entries = collectSyncEntries(storage, keysToPush)
    if (!entries.length) return
    const res = await sendEntries(entries, fetchImpl, false)
    if (res.ok && keysToPush) {
      for (const k of keysToPush) pendingKeys.delete(k)
    }
  }, delayMs)
}

/** Immediate flush to local SQLite server (used on button clicks / page exit). */
export async function flushDbSync(storage = localStorage, fetchImpl = fetch, opts = {}) {
  const { onlyPending = false, keepalive = false } = opts
  if (syncTimer) {
    globalThis.clearTimeout(syncTimer)
    syncTimer = null
  }
  const keysToPush = onlyPending ? new Set(pendingKeys) : null
  if (onlyPending && keysToPush.size === 0) return { ok: dbAvailable, saved: 0 }
  const entries = collectSyncEntries(storage, keysToPush)
  if (!entries.length) return { ok: false, saved: 0 }
  const res = await sendEntries(entries, fetchImpl, keepalive)
  if (res.ok) {
    if (keysToPush) {
      for (const k of keysToPush) pendingKeys.delete(k)
    } else {
      pendingKeys.clear()
    }
  }
  return res
}

/**
 * Installs an automatic write-through watcher on `localStorage.setItem` plus
 * `visibilitychange` / `pagehide` flush so every SRS review, error, workbook draft,
 * streak, XP, quest, and exam result syncs to Blood + bsqlite automatically.
 */
export function installAutoDbSync(storage = localStorage, fetchImpl = fetch) {
  if (autoInstalled && storage === globalThis.localStorage) return () => {}
  const origSetItem = storage.setItem.bind(storage)

  storage.setItem = (key, value) => {
    const strKey = String(key)
    const strVal = String(value)
    const prev = storage.getItem(strKey)
    origSetItem(strKey, strVal)
    if (SYNC_KEYS.includes(strKey) && prev !== strVal) {
      scheduleDbSync(storage, 800, fetchImpl, strKey)
    }
  }

  const onFlush = () => {
    if (dbAvailable && pendingKeys.size > 0) {
      void flushDbSync(storage, fetchImpl, { onlyPending: true, keepalive: true })
    }
  }
  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      onFlush()
    }
  }

  const hasWindow = typeof window !== 'undefined'
  if (hasWindow) {
    window.addEventListener('pagehide', onFlush)
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility)
    }
  }
  if (storage === globalThis.localStorage) autoInstalled = true

  return () => {
    storage.setItem = origSetItem
    if (hasWindow) {
      window.removeEventListener('pagehide', onFlush)
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility)
      }
    }
    if (syncTimer) {
      globalThis.clearTimeout(syncTimer)
      syncTimer = null
    }
    if (storage === globalThis.localStorage) autoInstalled = false
  }
}
