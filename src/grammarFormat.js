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
        text: b.text,
        examples: b.examples,
        notes: (b.notes || []).map((n) => ({ body: n.body, examples: n.examples })),
      }
    }
    return { type: b.kind, text: b.text, examples: b.examples }
  })
}
