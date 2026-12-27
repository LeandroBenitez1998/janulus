/**
 * Full local backup (JSON) and Anki deck export (TSV) helpers.
 * Zero external dependencies.
 */

export const BACKUP_KEYS = [
  'janulus.srs.v1',
  'janulus.coach.v1',
  'janulus.game.v1',
  'janulus.placement.v1',
  'janulus.errors.v1',
  'janulus.clips.v1',
  'janulus.matrix.v2',
  'janulus.level.v1',
  'janulus.topic.v1',
  'janulus.wb_drafts.v1',
  'janulus.strands.v1',
  'janulus.exams.v1',
  'janulus.ollama.url.v1',
  'janulus.ollama.model.v1',
  'janulus.voice.v1',
  'janulus.rate.v1',
]

export function buildBackupPayload(storage = localStorage) {
  const data = {}
  for (const key of BACKUP_KEYS) {
    try {
      const val = storage.getItem(key)
      if (val != null) data[key] = val
    } catch {
      /* ignore */
    }
  }
  return {
    app: 'janulus-studio',
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  }
}

export function restoreBackupPayload(rawJson, storage = localStorage) {
  const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson
  if (!parsed || typeof parsed !== 'object' || parsed.app !== 'janulus-studio' || !parsed.data) {
    throw new Error('Archivo inválido: no es un backup de Janulus Studio.')
  }
  let restored = 0
  for (const [key, val] of Object.entries(parsed.data)) {
    if (!BACKUP_KEYS.includes(key) || typeof val !== 'string') continue
    storage.setItem(key, val)
    restored += 1
  }
  return restored
}

function escapeTsv(str) {
  return String(str || '').replace(/[\t\r\n]+/g, ' ').trim()
}

/** Generates Anki-compatible TSV lines (Front \t Back \t Tags). */
export function buildAnkiTsv(srs = {}) {
  const rows = []
  for (const [key, entry] of Object.entries(srs || {})) {
    const meta = entry?.meta || {}
    let front = ''
    let back = ''
    if (entry.kind === 'vocab') {
      const [en, es] = String(meta.term || '').split(' — ')
      front = es || meta.term || key
      back = `${en || ''}${meta.exampleEn ? ` — ${meta.exampleEn}` : ''}`.trim()
    } else if (entry.kind === 'wb') {
      front = meta.prompt || key
      back = meta.answer || ''
    } else if (entry.kind === 'listening') {
      front = meta.es || 'Escuchá y transcribí'
      back = meta.text || key.replace(/^listening:/, '')
    } else if (entry.kind === 'speaking') {
      front = meta.prompt || meta.heard || key
      back = meta.text || meta.better || ''
    } else {
      front = meta.es || key
      back = meta.text || key.replace(/^phrase:/, '')
    }
    if (!front || !back) continue
    const tags = ['janulus', entry.kind || 'phrase', meta.level || ''].filter(Boolean).join(' ')
    rows.push(`${escapeTsv(front)}\t${escapeTsv(back)}\t${escapeTsv(tags)}`)
  }
  return rows.join('\n')
}

export function triggerDownload(content, filename, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
