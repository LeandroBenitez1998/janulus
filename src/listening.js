const CONNECTED_PATTERNS = [
  { re: /\bwant to\b/i, written: 'want to', spoken: 'wanna', tip: 'En habla rápida suele sonar /ˈwɑːnə/ (no aplica con wants to).' },
  { re: /\bgoing to\b/i, written: 'going to', spoken: 'gonna', tip: 'Cuando expresa futuro/intención suele reducirse a /ˈɡənə/.' },
  { re: /\bhave to\b/i, written: 'have to', spoken: 'hafta', tip: 'La v se ensordece ante la t: suena /ˈhæftə/.' },
  { re: /\bgot to\b/i, written: 'got to', spoken: 'gotta', tip: 'Flap T + reducción: /ˈɡɑːtə/.' },
  { re: /\bshould have\b/i, written: 'should have', spoken: 'shoulda', tip: 'Forma débil de have: /ˈʃʊdə/.' },
  { re: /\bwould have\b/i, written: 'would have', spoken: 'woulda', tip: 'Forma débil de have: /ˈwʊdə/.' },
  { re: /\bcould have\b/i, written: 'could have', spoken: 'coulda', tip: 'Forma débil de have: /ˈkʊdə/.' },
  { re: /\bmight have\b/i, written: 'might have', spoken: 'mighta', tip: 'Forma débil de have: /ˈmaɪtə/.' },
  { re: /\bmust have\b/i, written: 'must have', spoken: 'musta', tip: 'Forma débil de have: /ˈmʌstə/.' },
  { re: /\bdid you\b/i, written: 'did you', spoken: 'didja', tip: 'Asimilación d + y → /ˈdɪdʒə/.' },
  { re: /\bwould you\b/i, written: 'would you', spoken: 'wouldja', tip: 'Asimilación d + y → /ˈwʊdʒə/.' },
  { re: /\bcould you\b/i, written: 'could you', spoken: 'couldja', tip: 'Asimilación d + y → /ˈkʊdʒə/.' },
  { re: /\bdo you\b/i, written: 'do you', spoken: 'd’ya / jə', tip: 'En preguntas rápidas se comprime: /dʒə/.' },
  { re: /\bkind of\b/i, written: 'kind of', spoken: 'kinda', tip: 'of se reduce a schwa /ə/: /ˈkaɪndə/.' },
  { re: /\bsort of\b/i, written: 'sort of', spoken: 'sorta', tip: 'of se reduce a schwa /ə/: /ˈsɔːrtə/.' },
  { re: /\bout of\b/i, written: 'out of', spoken: 'outta', tip: 'Enlace consonante + vocal: /ˈaʊtə/.' },
  { re: /\ba lot of\b/i, written: 'a lot of', spoken: 'a lotta', tip: 'Flap T + schwa: /ə ˈlɑːtə/.' },
  { re: /\bdon't know\b/i, written: "don't know", spoken: 'dunno', tip: 'Muy común en inglés conversacional: /dəˈnoʊ/.' },
  { re: /\blet me\b/i, written: 'let me', spoken: 'lemme', tip: 'Se funde la t en la m: /ˈlɛmi/.' },
  { re: /\bgive me\b/i, written: 'give me', spoken: 'gimme', tip: 'Se elide la v: /ˈɡɪmi/.' },
  { re: /\bto the\b/i, written: 'to the', spoken: 't’the', tip: 'to se reduce a /tə/ y pasa rápido hacia the.' },
  { re: /\bfor the\b/i, written: 'for the', spoken: 'fer the', tip: 'for en posición átona suele sonar /fər/.' },
  { re: /\bused to\b/i, written: 'used to', spoken: 'yusta', tip: 'La d se asimila con t: /ˈjuːstə/.' },
  { re: /\bare you\b/i, written: 'are you', spoken: 'arya / ya', tip: 'are se debilita a /ər/ antes de you.' },
]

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

/**
 * Word-level LCS diff between typed dictation and target phrase.
 * Returns { exact, accuracy, tokens: [{ word, status: 'ok' | 'missing' | 'extra' }], missed }.
 */
export function diffDictation(userInput, targetText) {
  const user = tokenizeWords(userInput)
  const target = tokenizeWords(targetText)
  if (!target.length) {
    return { exact: false, accuracy: 0, tokens: [], missed: [] }
  }

  const m = target.length
  const n = user.length
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0))
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (target[i].norm === user[j].norm) dp[i][j] = dp[i + 1][j + 1] + 1
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }

  const tokens = []
  let i = 0
  let j = 0
  let matched = 0
  const missed = []
  while (i < m && j < n) {
    if (target[i].norm === user[j].norm) {
      tokens.push({ word: target[i].raw, status: 'ok' })
      matched += 1
      i += 1
      j += 1
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      tokens.push({ word: target[i].raw, status: 'missing' })
      missed.push(target[i].raw)
      i += 1
    } else {
      tokens.push({ word: user[j].raw, status: 'extra' })
      j += 1
    }
  }
  while (i < m) {
    tokens.push({ word: target[i].raw, status: 'missing' })
    missed.push(target[i].raw)
    i += 1
  }
  while (j < n) {
    tokens.push({ word: user[j].raw, status: 'extra' })
    j += 1
  }

  const accuracy = Math.round((matched / m) * 100)
  const exact = matched === m && n === m
  return { exact, accuracy, tokens, missed }
}

export function detectConnectedSpeech(text) {
  const s = String(text || '')
  const hits = []
  for (const pat of CONNECTED_PATTERNS) {
    if (pat.re.test(s)) {
      hits.push({ written: pat.written, spoken: pat.spoken, tip: pat.tip })
    }
  }
  return hits
}

function parseTimestamp(str) {
  const cleaned = String(str || '').trim().replace(',', '.')
  const parts = cleaned.split(':').map(Number)
  if (parts.some((p) => Number.isNaN(p))) return null
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  if (parts.length === 2) return parts[0] * 60 + parts[1]
  return null
}

/**
 * Parses SRT, VTT, bracketed timestamps (`[01:12] text`), or plain lines into cues.
 * Each cue: { id, start: number | null, end: number | null, text: string }
 */
export function parseTranscript(raw) {
  const text = String(raw || '').replace(/\r\n/g, '\n').trim()
  if (!text) return []

  // SRT / VTT blocks containing "-->"
  if (text.includes('-->')) {
    const blocks = text.replace(/^WEBVTT[^\n]*\n+/i, '').split(/\n{2,}/)
    const cues = []
    for (const block of blocks) {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
      const timeIdx = lines.findIndex((l) => l.includes('-->'))
      if (timeIdx === -1) continue
      const [startStr, endStr] = lines[timeIdx].split('-->').map((s) => s.trim().split(' ')[0])
      const body = lines
        .slice(timeIdx + 1)
        .join(' ')
        .replace(/<[^>]+>/g, '')
        .trim()
      if (!body) continue
      cues.push({
        id: `cue-${cues.length + 1}`,
        start: parseTimestamp(startStr),
        end: parseTimestamp(endStr),
        text: body,
      })
    }
    if (cues.length) return cues
  }

  // Plain lines: supports "[mm:ss] text", "mm:ss text", and YouTube 2-line copy-paste ("mm:ss\ntext")
  const cues = []
  let pendingStart = null
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  for (const line of lines) {
    const standaloneTime = line.match(/^([([])?(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)([)\]])?$/)
    if (standaloneTime) {
      pendingStart = parseTimestamp(standaloneTime[2])
      continue
    }
    const m = line.match(/^([([])?(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)([)\]])?\s*[-–]?\s*(.+)$/)
    if (m) {
      pendingStart = null
      cues.push({
        id: `cue-${cues.length + 1}`,
        start: parseTimestamp(m[2]),
        end: null,
        text: m[4].trim(),
      })
    } else {
      cues.push({
        id: `cue-${cues.length + 1}`,
        start: pendingStart,
        end: null,
        text: line,
      })
      pendingStart = null
    }
  }
  return cues
}

export function formatSeconds(sec) {
  if (sec == null || Number.isNaN(sec)) return '--:--'
  const total = Math.max(0, Math.floor(sec))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function parseYouTubeId(url) {
  const s = String(url || '').trim()
  if (!s) return null
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s
  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube(?:-nocookie)?\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
  ]
  for (const re of patterns) {
    const m = s.match(re)
    if (m) return m[1]
  }
  return null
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
