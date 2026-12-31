import { parseExampleChips, splitTranslation } from './grammarFormat.js'

export const GRAMMAR_MASTERY_KEY = 'janulus.grammar.mastery.v1'

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'and', 'or', 'but', 'with', 'for',
  'from', 'by', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'am', 'do',
  'does', 'did', 'have', 'has', 'had', 'i', 'you', 'he', 'she', 'it', 'we', 'they',
  'me', 'him', 'her', 'us', 'them', 'my', 'your', 'his', 'its', 'our', 'their',
  'this', 'that', 'these', 'those', 'there', 'here', 'one', 'two', 'three', 'four',
  'five', 'six', 'ten', 'many', 'much', 'some', 'any', 'no', 'not', 'yes', 'so',
  'if', 'then', 'than', 'when', 'where', 'what', 'which', 'who', 'whom', 'whose',
  'how', 'why', 'can', 'could', 'would', 'should', 'may', 'might', 'must', 'will',
  'shall', 'up', 'out', 'off', 'over', 'under', 'again', 'also', 'too', 'very',
  'just', 'only', 'adj',
])

const TARGET_META_FIELDS = ['text', 'term', 'prompt', 'answer', 'exampleEn', 'en', 'naturalVersion', 'better']

function stripAccents(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function normalizeEnglish(value) {
  return stripAccents(value)
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function tokenizeEnglish(value) {
  const withoutParentheses = String(value || '').replace(/\([^)]*\)/g, ' ')
  const normalized = normalizeEnglish(withoutParentheses)
  if (!normalized) return []
  return normalized.split(' ').filter((token) => token.length >= 2 && !STOP_WORDS.has(token))
}

/** Extracts English tokens from every SRS entry the learner already knows. */
export function buildKnownTokens(srs) {
  const tokens = new Set()
  for (const [key, entry] of Object.entries(srs || {})) {
    if (!entry || entry.status !== 'known') continue
    const meta = entry.meta || {}
    for (const field of TARGET_META_FIELDS) {
      if (meta[field] == null) continue
      let value = String(meta[field])
      if (field === 'term') value = value.split(/\s+[—–-]\s+/)[0]
      for (const token of tokenizeEnglish(value)) tokens.add(token)
    }
    const kind = entry.kind || 'phrase'
    if (kind === 'phrase' && key.startsWith('phrase:')) {
      for (const token of tokenizeEnglish(key.slice('phrase:'.length))) tokens.add(token)
    } else if ((kind === 'listening' || kind === 'speaking') && key.includes(':')) {
      for (const token of tokenizeEnglish(key.slice(key.indexOf(':') + 1))) tokens.add(token)
    }
  }
  return tokens
}

function itemId(sectionId, kind, value) {
  return `${sectionId}:${kind}:${normalizeEnglish(value)}`
}

export function chipItem(sectionId, chip) {
  const rawText = chip.raw || `${chip.left || ''} ${chip.right || ''}`.trim()
  return {
    id: itemId(sectionId, 'chip', rawText),
    text: rawText,
  }
}

export function exampleItemsFromRaw(sectionId, raw) {
  const { text } = splitTranslation(raw)
  if (!text) return []
  const chips = parseExampleChips(text)
  if (!chips) return [{ id: itemId(sectionId, 'example', text), text }]
  return chips.map((chip) => chipItem(sectionId, chip))
}

export function glossaryItem(sectionId, glossary) {
  return {
    id: itemId(sectionId, 'glossary', glossary.key),
    text: glossary.key,
  }
}

export function pairItem(sectionId, pair) {
  const text = `${pair.key || ''} ${pair.text || ''}`.trim()
  return {
    id: itemId(sectionId, 'pair', text),
    text,
  }
}

export function collectRuleItems(sectionId, rule, children = []) {
  const items = new Map()
  const add = (item) => items.set(item.id, item)
  for (const item of exampleItemsFromRaw(sectionId, rule.examples)) add(item)
  for (const note of rule.notes || []) {
    for (const item of exampleItemsFromRaw(sectionId, note.examples)) add(item)
  }
  for (const child of children) {
    if (child.type === 'rule') {
      for (const item of exampleItemsFromRaw(sectionId, child.examples)) add(item)
      for (const note of child.notes || []) {
        for (const item of exampleItemsFromRaw(sectionId, note.examples)) add(item)
      }
    } else if (child.type === 'pair') {
      add(pairItem(sectionId, child))
    }
  }
  return Array.from(items.values())
}

export function isItemKnown(item, manualMastery = {}, knownTokens = new Set()) {
  if (Object.prototype.hasOwnProperty.call(manualMastery, item.id)) {
    return Boolean(manualMastery[item.id])
  }
  for (const token of tokenizeEnglish(item.text)) {
    if (knownTokens.has(token)) return true
  }
  return false
}

export function summarizeMastery(items, manualMastery = {}, knownTokens = new Set()) {
  let known = 0
  for (const item of items) {
    if (isItemKnown(item, manualMastery, knownTokens)) known += 1
  }
  return {
    known,
    total: items.length,
    mastered: items.length > 0 && known === items.length,
  }
}

export function loadGrammarMastery() {
  try {
    const raw = localStorage.getItem(GRAMMAR_MASTERY_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function saveGrammarMastery(mastery) {
  try {
    localStorage.setItem(GRAMMAR_MASTERY_KEY, JSON.stringify(mastery))
  } catch {
    /* almacenamiento no disponible */
  }
}
