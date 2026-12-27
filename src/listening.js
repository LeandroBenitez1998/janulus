import { invokeJsonSync } from './engine.js'

function baseListeningReq() {
  return {
    op: 'diff',
    text: '',
    attempt: '',
    target: '',
    url: '',
    has_seconds: false,
    seconds: 0,
  }
}

export function normalizeWord(w) {
  return String(w || '')
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[^a-z0-9']/g, '')
}

export function tokenizeWords(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((raw) => ({ raw, norm: normalizeWord(raw) }))
    .filter((t) => t.norm.length > 0)
}

/** Word-level LCS dictation diff executed in Blood/WASM (`janulus_listening`). */
export function diffDictation(userInput, targetText) {
  const res = invokeJsonSync('janulus_listening', {
    ...baseListeningReq(),
    op: 'diff',
    attempt: String(userInput || ''),
    target: String(targetText || ''),
  })
  return {
    exact: res.exact,
    accuracy: res.accuracy,
    tokens: res.tokens,
    missed: res.missed,
  }
}

/** Native connected-speech reduction detector executed in Blood/WASM. */
export function detectConnectedSpeech(text) {
  return invokeJsonSync('janulus_listening', {
    ...baseListeningReq(),
    op: 'connected',
    text: String(text || ''),
  }).hits
}

/**
 * Parses SRT, VTT, bracketed/paren timestamps, or YouTube 2-line transcripts in Blood/WASM.
 * Each cue: { id, start: number | null, end: number | null, text: string }
 */
export function parseTranscript(raw) {
  const cues = invokeJsonSync('janulus_listening', {
    ...baseListeningReq(),
    op: 'transcript',
    text: String(raw || ''),
  }).cues
  return cues.map((c) => ({
    id: c.id,
    start: c.has_start ? c.start : null,
    end: c.has_end ? c.end : null,
    text: c.text,
  }))
}

export function formatSeconds(sec) {
  const has = sec != null && !Number.isNaN(Number(sec))
  return invokeJsonSync('janulus_listening', {
    ...baseListeningReq(),
    op: 'format_sec',
    has_seconds: has,
    seconds: has ? Number(sec) : 0,
  }).value
}

export function parseYouTubeId(url) {
  const res = invokeJsonSync('janulus_listening', {
    ...baseListeningReq(),
    op: 'youtube_id',
    url: String(url || ''),
  })
  return res.found ? res.value : null
}

export const CLIPS_KEY = 'janulus.clips.v1'

export const DEFAULT_CLIPS = [
  {
    id: 'starter-connected-speech',
    title: 'Sample · Connected speech diario (sin video)',
    youtubeUrl: '',
    transcript: [
      "[00:00] I'm going to leave early today because I have to catch the train.",
      "[00:04] Did you get a chance to look at the report?",
      "[00:08] Honestly, I should have told you earlier, but I didn't want to rush it.",
      "[00:13] We're kind of stuck right now, so let me know what you think.",
      "[00:18] Could you give me a quick hand with this before the meeting?",
    ].join('\n'),
    level: 'B1',
  },
]

export function loadClips() {
  try {
    const raw = localStorage.getItem(CLIPS_KEY)
    if (!raw) return DEFAULT_CLIPS
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_CLIPS
  } catch {
    return DEFAULT_CLIPS
  }
}

export function saveClips(clips) {
  try {
    localStorage.setItem(CLIPS_KEY, JSON.stringify(clips))
  } catch {
    /* almacenamiento no disponible */
  }
}
