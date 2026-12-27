import { beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { initEngine } from './engine.js'
import { formatGrammarBody } from './grammarFormat.js'

beforeAll(async () => {
  await initEngine(readFileSync(resolve(import.meta.dir, 'engine/janulus_engine.wasm')))
})

describe('grammarFormat', () => {
  test('turns wrapped PDF text into subheadings, numbered rules and separated examples', () => {
    const raw = [
      'FORMAS:',
      'Generalmente en inglés el plural se obtiene',
      'añadiendo una -s al singular.',
      '1. Cuando el nombre acaba en -s o -x,',
      'se añade -es. Por ejemplo: bus, buses; box, boxes.',
      '2. Cuando acaba en -f o -fe:',
      'Ahora bien, algunos sustantivos cambian a -ves.',
    ].join('\n')

    const blocks = formatGrammarBody(raw)
    expect(blocks[0]).toEqual({ type: 'subheading', text: 'FORMAS' })
    expect(blocks[1].type).toBe('paragraph')
    expect(blocks[1].text).toContain('añadiendo una -s al singular.')
    expect(blocks[2].type).toBe('rule')
    expect(blocks[2].num).toBe('1')
    expect(blocks[2].examples).toBe('bus, buses; box, boxes.')
    expect(blocks[3].type).toBe('rule')
    expect(blocks[3].notes.length).toBe(1)
  })
})
