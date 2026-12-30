import { invokeJsonSync } from './engine.js'

/**
 * Converts raw PDF-extracted Spanish grammar text into clean editorial blocks
 * via Blood/WASM (`janulus_format`).
 */
export function formatGrammarBody(rawBody) {
  const res = invokeJsonSync('janulus_format', {
    op: 'grammar',
    raw: String(rawBody || ''),
    mode: '',
  })
  return res.blocks.map((b) => {
    if (b.kind === 'subheading') {
      return { type: 'subheading', text: b.text }
    }
    if (b.kind === 'rule') {
      return {
        type: 'rule',
        num: b.num,
        depth: b.depth || 0,
        text: b.text,
        examples: b.examples,
        notes: (b.notes || []).map((n) => ({ body: n.body, examples: n.examples })),
      }
    }
    if (b.kind === 'glossary' || b.kind === 'pair') {
      return {
        type: b.kind,
        key: b.key || '',
        text: b.text,
        examples: b.examples || '',
      }
    }
    return { type: b.kind, text: b.text, examples: b.examples }
  })
}

/** Splits semicolon-separated examples into scannable "a → b" chips when applicable. */
export function parseExampleChips(raw) {
  const cleaned = String(raw || '').trim().replace(/\.$/, '')
  if (!cleaned || !cleaned.includes(';')) return null
  const parts = cleaned
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length < 2) return null
  return parts.map((part) => {
    const commaIdx = part.indexOf(', ')
    if (commaIdx > 0 && part.indexOf(', ', commaIdx + 2) === -1) {
      return {
        left: part.slice(0, commaIdx).trim(),
        right: part.slice(commaIdx + 2).trim(),
      }
    }
    return { raw: part }
  })
}
