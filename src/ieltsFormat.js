import { invokeJsonSync } from './engine.js'

/**
 * Turns raw extracted IELTSforFREE PDF text into structured editorial blocks
 * via Blood/WASM (`janulus_format`).
 */
export function formatIeltsText(raw = '', mode = 'doc') {
  const res = invokeJsonSync('janulus_format', {
    op: 'ielts',
    raw: String(raw || ''),
    mode: String(mode || 'doc'),
  })
  return res.blocks.map((b) => {
    if (b.kind === 'answer') {
      return { type: 'answer', num: b.num, key: b.key, note: b.note }
    }
    if (b.kind === 'speaker') {
      return { type: 'speaker', speaker: b.speaker, text: b.text }
    }
    if (b.kind === 'question') {
      return { type: 'question', num: b.num, text: b.text }
    }
    if (b.kind === 'option') {
      return { type: 'option', letter: b.letter, text: b.text }
    }
    return { type: b.kind, text: b.text }
  })
}
