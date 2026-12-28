import { describe, expect, test } from 'bun:test'
import { collectSyncEntries, flushDbSync, installAutoDbSync, syncWithLocalDb } from './dbSync.js'

function mockStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    _dump: () => Object.fromEntries(map.entries()),
  }
}

describe('local Blood + bsqlite sync client', () => {
  test('falls back cleanly when local DB server is offline', async () => {
    const store = mockStorage({ 'janulus.game.v1': '{"xp":42}' })
    const res = await syncWithLocalDb(store, async () => {
      throw new Error('ECONNREFUSED')
    })
    expect(res.connected).toBe(false)
    expect(store.getItem('janulus.game.v1')).toBe('{"xp":42}')
  })

  test('seeds empty SQLite DB from localStorage automatically', async () => {
    const store = mockStorage({ 'janulus.game.v1': '{"xp":90}', 'ignored.key': 'x' })
    const calls = []
    const res = await syncWithLocalDb(store, async (url, opts) => {
      calls.push({ url, method: opts?.method || 'GET', body: opts?.body })
      if (url.endsWith('/health')) return { ok: true, json: async () => ({ ok: true, keys: 0 }) }
      if (url.endsWith('/state') && opts?.method === 'GET') {
        return { ok: true, json: async () => ({ ok: true, entries: [] }) }
      }
      return { ok: true, json: async () => ({ ok: true, saved: 1 }) }
    })
    expect(res).toMatchObject({ connected: true, seeded: 1, hydrated: 0 })
    const putBody = JSON.parse(calls.find((c) => c.method === 'PUT').body)
    expect(putBody.entries).toEqual([{ key: 'janulus.game.v1', value: '{"xp":90}' }])
  })

  test('hydrates missing localStorage keys from SQLite and collects allowed keys', async () => {
    const store = mockStorage()
    const res = await syncWithLocalDb(store, async (url) => {
      if (url.endsWith('/health')) return { ok: true, json: async () => ({ ok: true, keys: 1 }) }
      return {
        ok: true,
        json: async () => ({
          ok: true,
          entries: [
            { key: 'janulus.srs.v1', value: '{"a":1}' },
            { key: 'evil.key', value: 'nope' },
          ],
        }),
      }
    })
    expect(res).toMatchObject({ connected: true, hydrated: 1 })
    expect(store.getItem('janulus.srs.v1')).toBe('{"a":1}')
    expect(store.getItem('evil.key')).toBeNull()
    expect(collectSyncEntries(store)).toEqual([{ key: 'janulus.srs.v1', value: '{"a":1}' }])

    const flushed = await flushDbSync(store, async () => ({
      ok: true,
      json: async () => ({ ok: true, saved: 1 }),
    }))
    expect(flushed).toEqual({ ok: true, saved: 1 })
  })

  test('installAutoDbSync captures allowed key changes and skips unrelated keys', async () => {
    const store = mockStorage({ 'janulus.srs.v1': '{}' })
    const sent = []
    const mockFetch = async (url, opts) => {
      if (url.endsWith('/health')) return { ok: true, json: async () => ({ ok: true, keys: 1 }) }
      if (opts?.method === 'PUT') {
        sent.push(JSON.parse(opts.body).entries)
        return { ok: true, json: async () => ({ ok: true, saved: 1 }) }
      }
      return { ok: true, json: async () => ({ ok: true, entries: [{ key: 'janulus.srs.v1', value: '{}' }] }) }
    }
    await syncWithLocalDb(store, mockFetch)
    const cleanup = installAutoDbSync(store, mockFetch)
    try {
      store.setItem('unrelated.temp', 'ignored')
      store.setItem('janulus.errors.v1', '[{"heard":"I want go","better":"I want to go"}]')
      const res = await flushDbSync(store, mockFetch, { onlyPending: true })
      expect(res).toEqual({ ok: true, saved: 1 })
      expect(sent.length).toBe(1)
      expect(sent[0]).toEqual([
        { key: 'janulus.errors.v1', value: '[{"heard":"I want go","better":"I want to go"}]' },
      ])
    } finally {
      cleanup()
    }
  })
})
