import { beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { initEngine } from './engine.js'
import { formatIeltsText } from './ieltsFormat.js'

beforeAll(async () => {
  await initEngine(readFileSync(resolve(import.meta.dir, 'engine/janulus_engine.wasm')))
})

describe('IELTS editorial text formatter', () => {
  test('parses headings, numbered questions, and prose cleanly', () => {
    const blocks = formatIeltsText(
      'PASSAGE 1\nQuestions 1-5\n1 The programme starts on ______.\nA October\nB November\nThis is a regular reading paragraph about cities.',
      'doc',
    )
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'heading', 'question', 'option', 'option', 'para'])
    expect(blocks[2].num).toBe('1')
  })

  test('parses transcript speaker turns and answer keys', () => {
    const tr = formatIeltsText('Lecturer Welcome everyone to today.\nWoman Thanks for having us.', 'transcript')
    expect(tr[0]).toMatchObject({ type: 'speaker', speaker: 'Lecturer' })
    expect(tr[1]).toMatchObject({ type: 'speaker', speaker: 'Woman' })

    const ans = formatIeltsText('19 B. The boat ride takes twelve hours.\nExtra detail here.', 'answers')
    expect(ans[0]).toMatchObject({ type: 'answer', num: '19', key: 'B' })
    expect(ans[0].note).toContain('Extra detail here.')
  })
})
