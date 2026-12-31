import { describe, expect, test } from 'bun:test'
import {
  buildKnownTokens,
  chipItem,
  collectRuleItems,
  exampleItemsFromRaw,
  glossaryItem,
  isItemKnown,
  pairItem,
  summarizeMastery,
  tokenizeEnglish,
} from './grammarMastery.js'

describe('grammar mastery', () => {
  test('matches known SRS vocabulary, phrases and workbook answers across kinds', () => {
    const srs = {
      'vocab:V-15-001': {
        kind: 'vocab',
        status: 'known',
        meta: { term: 'Bus — autobús' },
      },
      'phrase:p1': {
        kind: 'phrase',
        status: 'known',
        meta: { text: 'I like sheep', es: 'Me gustan las ovejas' },
      },
      'wb:e1:a': {
        kind: 'wb',
        status: 'known',
        meta: { prompt: 'child _____', answer: 'children' },
      },
      'vocab:V-1-002': {
        kind: 'vocab',
        status: 'learning',
        meta: { term: 'Glass — vaso' },
      },
    }
    const tokens = buildKnownTokens(srs)
    expect(tokens.has('bus')).toBe(true)
    expect(tokens.has('sheep')).toBe(true)
    expect(tokens.has('children')).toBe(true)
    expect(tokens.has('glass')).toBe(false)

    expect(isItemKnown(chipItem('plurales', { left: 'bus', right: 'buses' }), {}, tokens)).toBe(true)
    expect(isItemKnown(chipItem('plurales', { left: 'glass', right: 'glasses' }), {}, tokens)).toBe(false)
    expect(isItemKnown(glossaryItem('sin', { key: 'sheep' }), {}, tokens)).toBe(true)
    expect(isItemKnown(pairItem('nacionalidad', { key: 'Spain', text: 'Spanish' }), {}, tokens)).toBe(false)
  })

  test('manual mastery overrides automatic SRS matches in both directions', () => {
    const tokens = buildKnownTokens({
      'vocab:1': { kind: 'vocab', status: 'known', meta: { term: 'Bus — autobús' } },
    })
    const item = chipItem('plurales', { left: 'bus', right: 'buses' })
    expect(isItemKnown(item, {}, tokens)).toBe(true)
    expect(isItemKnown(item, { [item.id]: false }, tokens)).toBe(false)
    expect(isItemKnown(item, { [item.id]: true }, tokens)).toBe(true)

    const unknown = chipItem('plurales', { left: 'hero', right: 'heroes' })
    expect(isItemKnown(unknown, {}, tokens)).toBe(false)
    expect(isItemKnown(unknown, { [unknown.id]: true }, tokens)).toBe(true)
  })

  test('aggregates mastery across examples, subrules, notes and pairs', () => {
    const rule = {
      type: 'rule',
      num: '4',
      examples: 'chief, chiefs; roof, roofs.',
      notes: [{ examples: 'shelf, shelves.' }],
    }
    const child = { type: 'rule', num: '4.1', examples: 'leaf, leaves.' }
    const pair = { type: 'pair', key: 'Spain', text: 'Spanish' }
    const items = collectRuleItems('plurales', rule, [child, pair])
    expect(items.map((it) => it.text)).toEqual([
      'chief chiefs',
      'roof roofs',
      'shelf, shelves.',
      'leaf, leaves.',
      'Spain Spanish',
    ])

    const manual = Object.fromEntries(items.map((it) => [it.id, true]))
    expect(summarizeMastery(items, manual, new Set())).toEqual({ known: 5, total: 5, mastered: true })
    expect(summarizeMastery(items, { ...manual, [items[0].id]: false }, new Set())).toEqual({
      known: 4,
      total: 5,
      mastered: false,
    })
    expect(summarizeMastery([], manual, new Set())).toEqual({ known: 0, total: 0, mastered: false })
  })

  test('ignores parentheses and common function words when extracting English tokens', () => {
    expect(tokenizeEnglish('the Irish (los irlandeses)')).toEqual(['irish'])
    expect(tokenizeEnglish('an Englishwoman (un inglés, una inglesa)')).toEqual(['englishwoman'])
    expect(exampleItemsFromRaw('x', 'bus, buses; glass, glasses.')).toHaveLength(2)
  })
})
