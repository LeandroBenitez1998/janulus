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

/** Splits curated "English || Spanish" example text into its two parts. */
export function splitTranslation(raw) {
  const value = String(raw || '')
  const idx = value.indexOf(' || ')
  if (idx === -1) return { text: value.trim(), translation: '' }
  return {
    text: value.slice(0, idx).trim(),
    translation: value.slice(idx + 4).trim(),
  }
}

function findTopLevelComma(part) {
  let depth = 0
  for (let i = 0; i < part.length - 1; i += 1) {
    const ch = part[i]
    if (ch === '(') depth += 1
    else if (ch === ')' && depth > 0) depth -= 1
    else if (ch === ',' && part[i + 1] === ' ' && depth === 0) return i
  }
  return -1
}

/** Splits semicolon-separated examples into scannable "a → b" chips when applicable. */
export function parseExampleChips(raw) {
  const { text } = splitTranslation(raw)
  const cleaned = text.trim().replace(/\.$/, '')
  if (!cleaned || !cleaned.includes(';')) return null
  const parts = cleaned
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length < 2) return null
  return parts.map((part) => {
    const commaIdx = findTopLevelComma(part)
    if (commaIdx > 0 && findTopLevelComma(part.slice(commaIdx + 2)) === -1) {
      return {
        left: part.slice(0, commaIdx).trim(),
        right: part.slice(commaIdx + 2).trim(),
      }
    }
    return { raw: part }
  })
}
