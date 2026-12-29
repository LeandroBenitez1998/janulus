export const OLLAMA_URL_KEY = 'janulus.ollama.url.v1'
export const OLLAMA_MODEL_KEY = 'janulus.ollama.model.v1'
export const ERRORS_KEY = 'janulus.errors.v1'
export const AUTO_REVIEW_KEY = 'janulus.auto_review.v1'
export const DEFAULT_OLLAMA_URL = '/ollama'

const PREFERRED_MODELS = ['qwen3.5:0.8b', 'gemma4:e4b', 'gemma4:e2b', 'gemma4:latest', 'gemma4', 'qwen2.5:3b', 'llama3.2:3b']

export function loadOllamaUrl() {
  try {
    return localStorage.getItem(OLLAMA_URL_KEY) || DEFAULT_OLLAMA_URL
  } catch {
    return DEFAULT_OLLAMA_URL
  }
}

export function saveOllamaUrl(url) {
  try {
    localStorage.setItem(OLLAMA_URL_KEY, String(url || DEFAULT_OLLAMA_URL).trim())
  } catch {
    /* almacenamiento no disponible */
  }
}

export function loadOllamaModel() {
  try {
    return localStorage.getItem(OLLAMA_MODEL_KEY) || ''
  } catch {
    return ''
  }
}

export function saveOllamaModel(model) {
  try {
    localStorage.setItem(OLLAMA_MODEL_KEY, String(model || '').trim())
  } catch {
    /* almacenamiento no disponible */
  }
}

export function loadAutoReviewEnabled() {
  try {
    const raw = localStorage.getItem(AUTO_REVIEW_KEY)
    if (raw === null) return true
    return raw !== '0' && raw !== 'false'
  } catch {
    return true
  }
}

export function saveAutoReviewEnabled(enabled) {
  try {
    localStorage.setItem(AUTO_REVIEW_KEY, enabled ? '1' : '0')
  } catch {
    /* almacenamiento no disponible */
  }
}

export function loadErrorLog() {
  try {
    const raw = localStorage.getItem(ERRORS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function recordErrors(errors, level = '', source = 'roleplay') {
  if (!Array.isArray(errors) || !errors.length) return loadErrorLog()
  const now = Date.now()
  const prev = loadErrorLog()
  const incoming = errors
    .filter((e) => e && (e.heard || e.better))
    .map((e) => ({
      id: `err-${now}-${Math.random().toString(36).slice(2, 6)}`,
      heard: String(e.heard || '').trim(),
      better: String(e.better || '').trim(),
      whyEs: String(e.whyEs || '').trim(),
      level,
      source,
      at: now,
    }))
  const next = [...incoming, ...prev].slice(0, 120)
  try {
    localStorage.setItem(ERRORS_KEY, JSON.stringify(next))
  } catch {
    /* almacenamiento no disponible */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('janulus:errors-updated', { detail: next }))
  }
  return next
}

export function removeErrorById(id) {
  const prev = loadErrorLog()
  const next = prev.filter((e) => e?.id !== id)
  if (next.length === prev.length) return prev
  try {
    localStorage.setItem(ERRORS_KEY, JSON.stringify(next))
  } catch {
    /* almacenamiento no disponible */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('janulus:errors-updated', { detail: next }))
  }
  return next
}

const isCloudModel = (name) => /[-:]cloud$/i.test(String(name || ''))

export function pickDefaultModel(models, saved = '') {
  const names = (models || []).map((m) => (typeof m === 'string' ? m : m?.name)).filter(Boolean)
  if (!names.length) return saved || 'qwen3.5:0.8b'
  const locals = names.filter((n) => !isCloudModel(n))
  const pool = locals.length ? locals : names
  if (saved && pool.includes(saved)) return saved
  for (const pref of PREFERRED_MODELS) {
    const exact = pool.find((n) => n === pref)
    if (exact) return exact
    const starts = pool.find((n) => n.startsWith(pref))
    if (starts) return starts
  }
  return pool[0]
}

function normalizeBase(baseUrl) {
  return String(baseUrl || DEFAULT_OLLAMA_URL).replace(/\/+$/, '')
}

export async function checkOllama(baseUrl = DEFAULT_OLLAMA_URL) {
  const base = normalizeBase(baseUrl)
  try {
    const res = await fetch(`${base}/api/tags`, { method: 'GET' })
    if (!res.ok) {
      return { ok: false, models: [], error: `HTTP ${res.status} en ${base}` }
    }
    const data = await res.json()
    const models = (data?.models || []).map((m) => m.name).filter(Boolean)
    return { ok: true, models, error: null }
  } catch (err) {
    return {
      ok: false,
      models: [],
      error: err?.message || 'No se pudo conectar con Ollama en tu Mac.',
    }
  }
}

export async function chatOllama({
  baseUrl = DEFAULT_OLLAMA_URL,
  model,
  messages,
  system = '',
  temperature = 0.6,
  jsonMode = false,
  maxTokens,
}) {
  const base = normalizeBase(baseUrl)
  const payload = {
    model,
    stream: false,
    think: false,
    options: { temperature, num_predict: maxTokens || (jsonMode ? 450 : 120) },
    messages: system ? [{ role: 'system', content: system }, ...messages] : messages,
  }
  if (jsonMode) payload.format = 'json'

  let res = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  // Retry without `think` for older/non-thinking Ollama models that reject the field.
  if (!res.ok && res.status === 400) {
    const firstErr = await res.text().catch(() => '')
    if (/think/i.test(firstErr)) {
      delete payload.think
      res = await fetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
    } else {
      throw new Error(`Ollama (${res.status}): ${firstErr.slice(0, 180) || 'error al generar respuesta'}`)
    }
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Ollama (${res.status}): ${detail.slice(0, 180) || 'error al generar respuesta'}`)
  }
  const data = await res.json()
  return String(data?.message?.content || '').trim()
}

export function buildRoleplaySystem({ scene, level, targetPatterns }) {
  const patterns = (targetPatterns || []).filter(Boolean).join(', ')
  return [
    `You are a friendly native English conversation partner practicing with a Spanish speaker.`,
    `Scene: ${scene.title}. Context: ${scene.context}.`,
    `Target CEFR level: ${level}.`,
    patterns ? `Gently create openings for the learner to use these patterns: ${patterns}.` : '',
    `Rules:`,
    `- Reply ONLY in natural English, 1 to 3 short sentences.`,
    `- Do NOT correct grammar or lecture during the conversation.`,
    `- End with one simple follow-up question to keep the learner talking.`,
  ]
    .filter(Boolean)
    .join('\n')
}

export function buildRoleplayFeedbackMessages({ level, targetPatterns, transcript }) {
  const convo = transcript
    .map((m) => `${m.role === 'user' ? 'LEARNER' : 'PARTNER'}: ${m.content}`)
    .join('\n')
  const system =
    'You are an English coach for Spanish speakers. Analyze ONLY the LEARNER lines and return STRICT JSON.'
  const user = [
    `Target CEFR level: ${level}.`,
    targetPatterns?.length ? `Target patterns: ${targetPatterns.join(', ')}.` : '',
    `Conversation:\n${convo}`,
    `Return ONLY valid JSON with this exact shape:`,
    `{`,
    `  "summaryEs": "1-2 sentences in neutral Spanish summarizing fluency and clarity",`,
    `  "naturalVersion": "best single rewritten version of the learner's main message in natural English",`,
    `  "c1Version": "more precise C1 version of that same idea",`,
    `  "topErrors": [`,
    `    { "heard": "exact learner phrase", "better": "corrected English", "whyEs": "short reason in Spanish" }`,
    `  ],`,
    `  "usedPatterns": ["patterns from the target list that the learner actually used"]`,
    `}`,
    `Include at most 3 items in topErrors. If there are no errors, return [].`,
  ]
    .filter(Boolean)
    .join('\n')

  return { system, messages: [{ role: 'user', content: user }] }
}

export function buildRetellFeedbackMessages({ level, storyTitle, storyText, learnerRetell }) {
  const system =
    'You are an English coach for Spanish speakers evaluating a story retelling. Return STRICT JSON.'
  const user = [
    `CEFR level: ${level}.`,
    `Original story (${storyTitle}):\n${storyText}`,
    `Learner retelling:\n${learnerRetell}`,
    `Return ONLY valid JSON with this exact shape:`,
    `{`,
    `  "whatWorkedEs": "short encouragement in Spanish on what was clear and accurate",`,
    `  "spanishCalques": [{ "heard": "literal translation", "better": "natural English", "whyEs": "why in Spanish" }],`,
    `  "naturalVersion": "a clear, natural English version of the learner's retelling",`,
    `  "c1Version": "a concise C1 rewrite of the key idea",`,
    `  "topErrors": [{ "heard": "phrase", "better": "correction", "whyEs": "short reason in Spanish" }]`,
    `}`,
    `At most 3 items in topErrors and spanishCalques.`,
  ].join('\n')

  return { system, messages: [{ role: 'user', content: user }] }
}

const SOURCE_LABELS = {
  practica: 'practice attempt',
  dictado: 'dictation attempt',
  shadowing: 'speech-to-text shadowing transcript (NOT raw audio)',
  srs: 'spaced-repetition recall attempt',
  workbook: 'workbook grammar exercise attempt',
}

export function buildAutoMistakeMessages({
  expected,
  heard,
  source = 'practica',
  level = '',
  missing = [],
  extra = [],
}) {
  const isVoiceTranscript = source === 'shadowing'
  const system = isVoiceTranscript
    ? 'You are a concise, honest English coach for Spanish speakers. You ONLY see a speech-to-text transcript, NOT raw audio. Never invent phonetic claims about vowels or accents you cannot hear; explain ONLY the listed missing/extra words in simple neutral Spanish. Never call prepositions or articles "pronouns".'
    : 'You are a concise, accurate English coach for Spanish speakers. Explain ONLY the listed missing/extra words in simple neutral Spanish. Never invent grammar rules or call words like "to" or "the" pronouns. Be direct and accurate.'
  const user = [
    level ? `CEFR level: ${level}.` : '',
    `Context: ${SOURCE_LABELS[source] || source}.`,
    `Target (exact correct sentence): ${String(expected || '').trim()}`,
    `Learner wrote/said: ${String(heard || '').trim()}`,
    `Exact missing words: ${missing?.length ? missing.join(', ') : 'none'}.`,
    `Exact extra words: ${extra?.length ? extra.join(', ') : 'none'}.`,
    `Return ONLY valid JSON with this exact shape:`,
    `{`,
    `  "whyEs": "1 short accurate sentence in neutral Spanish naming the missing or extra words and why they are needed",`,
    `  "tipEs": "1 short practical tip in Spanish to remember it"`,
    `}`,
  ]
    .filter(Boolean)
    .join('\n')
  return { system, messages: [{ role: 'user', content: user }] }
}

const stripQuotes = (s) => String(s || '').trim().replace(/^["«“]+|["»”]+$/g, '').trim()

export function parseAutoMistakeJson(raw, fallbackBetter = '') {
  const text = String(raw || '').trim()
  if (!text) return null
  const unfenced = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  const candidates = [unfenced]
  const start = unfenced.indexOf('{')
  const end = unfenced.lastIndexOf('}')
  if (start !== -1 && end > start) candidates.push(unfenced.slice(start, end + 1))
  for (const cand of candidates) {
    try {
      const obj = JSON.parse(cand)
      if (obj && typeof obj === 'object') {
        return {
          whyEs: asText(obj.whyEs),
          tipEs: asText(obj.tipEs),
          better: stripQuotes(obj.better) || stripQuotes(fallbackBetter),
          rawFallback: false,
        }
      }
    } catch {
      /* continue */
    }
  }
  return {
    whyEs: unfenced.slice(0, 220),
    tipEs: '',
    better: stripQuotes(fallbackBetter),
    rawFallback: true,
  }
}

export async function requestAutoMistakeReview({
  expected,
  heard,
  source = 'practica',
  level = '',
  missing = [],
  extra = [],
}) {
  const baseUrl = loadOllamaUrl()
  const health = await checkOllama(baseUrl)
  if (!health.ok) {
    return { ok: false, offline: true, error: health.error || 'Ollama offline' }
  }
  const model = pickDefaultModel(health.models, loadOllamaModel())
  const { system, messages } = buildAutoMistakeMessages({
    expected,
    heard,
    source,
    level,
    missing,
    extra,
  })
  const raw = await chatOllama({
    baseUrl,
    model,
    system,
    messages,
    temperature: 0.1,
    jsonMode: true,
    maxTokens: 140,
  })
  const parsed = parseAutoMistakeJson(raw, expected)
  if (!parsed) return { ok: false, offline: false, error: 'Respuesta vacía del modelo' }
  return { ok: true, model, ...parsed }
}

function asText(val) {
  if (val == null) return ''
  if (Array.isArray(val)) return val.map((v) => String(v || '').trim()).filter(Boolean).join(' · ')
  if (typeof val === 'object') return JSON.stringify(val)
  return String(val).trim()
}

function normalizeErrorList(list) {
  if (!Array.isArray(list)) return []
  return list
    .filter((item) => item && typeof item === 'object')
    .slice(0, 3)
    .map((item) => ({
      heard: asText(item.heard),
      better: asText(item.better),
      whyEs: asText(item.whyEs),
    }))
    .filter((e) => e.heard || e.better || e.whyEs)
}

export function parseFeedbackJson(raw) {
  const text = String(raw || '').trim()
  if (!text) return null
  const unfenced = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  const candidates = [unfenced]
  const start = unfenced.indexOf('{')
  const end = unfenced.lastIndexOf('}')
  if (start !== -1 && end > start) {
    candidates.push(unfenced.slice(start, end + 1))
  }
  for (const cand of candidates) {
    try {
      const obj = JSON.parse(cand)
      if (obj && typeof obj === 'object') {
        return {
          summaryEs: asText(obj.summaryEs || obj.whatWorkedEs),
          whatWorkedEs: asText(obj.whatWorkedEs || obj.summaryEs),
          naturalVersion: asText(obj.naturalVersion),
          c1Version: asText(obj.c1Version),
          topErrors: normalizeErrorList(obj.topErrors),
          spanishCalques: normalizeErrorList(obj.spanishCalques),
          usedPatterns: Array.isArray(obj.usedPatterns)
            ? obj.usedPatterns.map(asText).filter(Boolean)
            : [],
        }
      }
    } catch {
      /* try next candidate */
    }
  }
  return {
    summaryEs: text,
    whatWorkedEs: text,
    naturalVersion: '',
    c1Version: '',
    topErrors: [],
    spanishCalques: [],
    usedPatterns: [],
    rawFallback: true,
  }
}
