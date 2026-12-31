import { DEFAULT_PRESET_ID, getPreset } from './presets.js'

export const MATRIX_V2_KEY = 'janulus.matrix.v2'
export const LEGACY_MATRIX_KEY = 'janulus.matrix.v1'
export const LEVEL_KEY = 'janulus.level.v1'
export const LAST_TOPIC_KEY = 'janulus.topic.v1'

export function createMatrixFromPreset(presetId = DEFAULT_PRESET_ID) {
  const p = getPreset(presetId)
  return {
    presetId: p.id,
    polarities: [...p.polarities],
    subjects: p.subjects.map((s) => ({ ...s })),
    patterns: p.patterns.map((pt) => ({ ...pt })),
    actions: p.actions.map((a) => ({ ...a })),
  }
}

export const DEFAULT_MATRIX_V2 = createMatrixFromPreset(DEFAULT_PRESET_ID)

function migrateLegacyMatrix(raw) {
  try {
    const parsed = JSON.parse(raw)
    if (!parsed?.subjects?.length || !parsed?.actions?.length) return null
    const base = createMatrixFromPreset(DEFAULT_PRESET_ID)
    return {
      ...base,
      subjects: parsed.subjects.map((s) => ({
        text: s.text || '',
        es: s.es || '',
        first: String(s.text || '').trim().toLowerCase() === 'i',
        third: Boolean(s.third),
      })),
      actions: parsed.actions.map((a) => ({ text: a.text || '', es: a.es || '' })),
    }
  } catch {
    return null
  }
}

export function loadMatrixV2() {
  try {
    const raw = localStorage.getItem(MATRIX_V2_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed?.subjects?.length && parsed?.patterns?.length && parsed?.actions?.length) {
        return {
          ...parsed,
          polarities: parsed.polarities?.length ? parsed.polarities : ['aff', 'neg', 'q'],
        }
      }
    }
    const legacy = localStorage.getItem(LEGACY_MATRIX_KEY)
    if (legacy) {
      const migrated = migrateLegacyMatrix(legacy)
      if (migrated) {
        saveMatrixV2(migrated)
        return migrated
      }
    }
    return DEFAULT_MATRIX_V2
  } catch {
    return DEFAULT_MATRIX_V2
  }
}

export function saveMatrixV2(matrix) {
  try {
    localStorage.setItem(MATRIX_V2_KEY, JSON.stringify(matrix))
  } catch {
    /* almacenamiento no disponible */
  }
}

export function addChunkToMatrix(matrix, { en, es }) {
  const cleanEn = String(en || '').trim()
  if (!cleanEn) return { matrix, added: false }
  const exists = matrix.actions.some((a) => a.text.trim().toLowerCase() === cleanEn.toLowerCase())
  if (exists) return { matrix, added: false }
  return {
    added: true,
    matrix: {
      ...matrix,
      actions: [...matrix.actions, { text: cleanEn, es: String(es || '').trim() }],
    },
  }
}

export function loadActiveLevel() {
  try {
    const v = localStorage.getItem(LEVEL_KEY)
    return ['A1', 'A2', 'B1', 'B2', 'C1'].includes(v) ? v : 'A1'
  } catch {
    return 'A1'
  }
}

export function saveActiveLevel(level) {
  try {
    localStorage.setItem(LEVEL_KEY, level)
  } catch {
    /* almacenamiento no disponible */
  }
}

export function loadLastTopic() {
  try {
    return localStorage.getItem(LAST_TOPIC_KEY) || ''
  } catch {
    return ''
  }
}

export function saveLastTopic(topicId) {
  try {
    localStorage.setItem(LAST_TOPIC_KEY, topicId)
  } catch {
    /* almacenamiento no disponible */
  }
}

/** PRNG determinista: la misma semilla produce el mismo mazo. */
export function shuffle(items, seed = 0) {
  const rand = mulberry32(seed)
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

/** Normalización flexible para comparar respuestas del Workbook del usuario contra la clave. */
export function normalizeAnswer(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[“”"]/g, '')
    .replace(/[.,;:!?¡¿()]/g, ' ')
    .replace(/[\p{Pd}−~∼]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function expandParentheticalVariants(text) {
  const match = String(text).match(/\(([^)]+)\)/)
  if (!match) return [String(text)]
  const withSuffix = String(text).replace(match[0], match[1])
  const without = String(text).replace(match[0], '')
  return [...new Set([...expandParentheticalVariants(withSuffix), ...expandParentheticalVariants(without)])]
}

export function checkAnswer(userInput, expected) {
  const u = normalizeAnswer(userInput)
  if (!u || !expected) return { match: false, empty: !u }
  const expectedVariants = String(expected)
    .split(/\s*\/\s*|\s+o\s+/i)
    .flatMap(expandParentheticalVariants)
    .map(normalizeAnswer)
    .filter(Boolean)
  const expNorm = normalizeAnswer(expected)
  if (u === expNorm || expectedVariants.includes(u)) return { match: true, empty: false }
  return { match: false, empty: false }
}

function mulberry32(a) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
