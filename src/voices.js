const NOVELTY_VOICES = new Set([
  'albert',
  'bad news',
  'bahh',
  'bells',
  'boing',
  'bubbles',
  'buenas noticias',
  'cellos',
  'deranged',
  'fred',
  'good news',
  'grandma',
  'grandpa',
  'hysterical',
  'jester',
  'junior',
  'kathy',
  'organ',
  'pipe organ',
  'princess',
  'ralph',
  'superstar',
  'trinoids',
  'whisper',
  'wobble',
  'zarvox',
])

const PREFERRED_NAMES = [
  'samantha',
  'ava',
  'allison',
  'nicky',
  'daniel',
  'karen',
  'moira',
  'tessa',
  'serena',
  'oliver',
  'aaron',
  'rishi',
]

function baseName(voice) {
  return String(voice?.name || '')
    .toLowerCase()
    .replace(/\(.*$/, '')
    .replace(/\s*(enhanced|premium|compact|natural|neural)\s*/g, '')
    .trim()
}

export function isNoveltyVoice(voice) {
  const raw = String(voice?.name || '').toLowerCase()
  if (raw.includes('eddy') || raw.includes('flo') || raw.includes('reed') || raw.includes('rocko') || raw.includes('sandy') || raw.includes('shelley')) {
    return true
  }
  return NOVELTY_VOICES.has(baseName(voice))
}

function voiceScore(voice) {
  const raw = String(voice?.name || '').toLowerCase()
  const lang = String(voice?.lang || '').toLowerCase()
  let score = 0

  if (!lang.startsWith('en')) return -1000
  if (isNoveltyVoice(voice)) return -500

  if (raw.includes('premium') || raw.includes('siri') || raw.includes('neural')) score += 60
  else if (raw.includes('enhanced') || raw.includes('natural')) score += 45
  else if (raw.includes('google')) score += 35

  const base = baseName(voice)
  const prefIdx = PREFERRED_NAMES.indexOf(base)
  if (prefIdx !== -1) score += 30 - prefIdx

  if (lang === 'en-us') score += 8
  else if (lang === 'en-gb') score += 6
  else if (lang === 'en-au' || lang === 'en-ie') score += 4

  return score
}

/** Returns clean English voices sorted from most natural to least, excluding novelty voices. */
export function filterNaturalVoices(allVoices = []) {
  const english = allVoices.filter((v) => String(v?.lang || '').toLowerCase().startsWith('en'))
  const clean = english.filter((v) => !isNoveltyVoice(v))
  const list = clean.length ? clean : english
  return list.slice().sort((a, b) => voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name))
}

export function pickBestVoice(allVoices = [], savedURI = '') {
  const clean = filterNaturalVoices(allVoices)
  if (!clean.length) return null
  if (savedURI) {
    const saved = clean.find((v) => v.voiceURI === savedURI)
    if (saved) return saved
  }
  return clean[0]
}
