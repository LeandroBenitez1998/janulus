import { describe, expect, test } from 'bun:test'
import {
  BACKUP_STALE_DAYS,
  buildAnkiTsv,
  buildBackupPayload,
  getBackupStatus,
  recordBackupAt,
  restoreBackupPayload,
} from './backup.js'

function mockStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    _dump: () => Object.fromEntries(map.entries()),
  }
}

describe('backup & Anki export', () => {
  test('round-trips known janulus keys and ignores unknown keys', () => {
    const src = mockStorage({
      'janulus.srs.v1': '{"phrase:hi":{"status":"known"}}',
      'janulus.game.v1': '{"xp":120}',
      'janulus.exams.v1': '{"a1-final":{"bestBand":6.0}}',
      'janulus.strands.v1': '{"seconds":{"input":60}}',
      'unrelated.key': 'secret',
    })
    const payload = buildBackupPayload(src)
    expect(payload.data['janulus.srs.v1']).toBeDefined()
    expect(payload.data['janulus.exams.v1']).toBeDefined()
    expect(payload.data['janulus.strands.v1']).toBeDefined()
    expect(payload.data['unrelated.key']).toBeUndefined()

    const dst = mockStorage()
    const count = restoreBackupPayload(JSON.stringify(payload), dst)
    expect(count).toBe(4)
    expect(dst.getItem('janulus.game.v1')).toBe('{"xp":120}')
    expect(dst.getItem('janulus.exams.v1')).toBe('{"a1-final":{"bestBand":6.0}}')
  })

  test('rejects malformed backup JSON', () => {
    expect(() => restoreBackupPayload('{"foo":"bar"}', mockStorage())).toThrow()
  })

  test('exports clean 3-column Anki TSV without tabs inside fields', () => {
    const tsv = buildAnkiTsv({
      'phrase:I want to learn': {
        kind: 'phrase',
        meta: { es: 'yo\tquerer\naprender', text: 'I want to learn', level: 'A1' },
      },
      'vocab:v1': {
        kind: 'vocab',
        meta: { term: 'remote work — trabajo remoto', exampleEn: 'I like remote work.', level: 'B2' },
      },
    })
    const lines = tsv.split('\n')
    expect(lines.length).toBe(2)
    expect(lines[0].split('\t').length).toBe(3)
    expect(lines[0]).toContain('janulus phrase A1')
    expect(lines[1]).toContain('trabajo remoto\tremote work — I like remote work.\tjanulus vocab B2')
  })

  test('tracks weekly backup freshness accurately', () => {
    const DAY = 24 * 60 * 60 * 1000
    const store = mockStorage()
    const now = 1_800_000_000_000

    expect(getBackupStatus(store, now)).toMatchObject({ isStale: true, daysSince: null, label: 'Sin respaldo aún' })

    recordBackupAt(now, store)
    expect(getBackupStatus(store, now)).toMatchObject({ isStale: false, daysSince: 0, label: 'Respaldado hoy' })
    expect(getBackupStatus(store, now + 3 * DAY)).toMatchObject({ isStale: false, daysSince: 3, label: 'Hace 3 días' })
    expect(getBackupStatus(store, now + BACKUP_STALE_DAYS * DAY).isStale).toBe(true)
  })
})
