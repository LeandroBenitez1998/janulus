import { diffDictation } from './listening.js'

export const PLACEMENT_KEY = 'janulus.placement.v1'

export const SCIENCE_PILLARS = [
  {
    id: 'retrieval',
    name: 'Recuperación activa',
    source: 'Roediger & Karpicke (2006)',
    how: 'En Práctica usás ES → EN y Hueco antes de ver la respuesta.',
  },
  {
    id: 'spacing',
    name: 'Repaso espaciado + entrelazado',
    source: 'Cepeda et al. (2006) · Bjork',
    how: 'Tu cola SRS mezcla frase, vocab, workbook y oído justo antes del olvido.',
  },
  {
    id: 'strands',
    name: 'Las 4 vías de Paul Nation',
    source: 'Nation (2007)',
    how: 'Equilibrio 25% Input · 25% Output · 25% Foco · 25% Fluidez.',
  },
  {
    id: 'output',
    name: 'Producción + contraste L1→L2',
    source: 'Swain (1985) · Ellis',
    how: 'Detectamos trampas típicas del español y reforzamos patrones difíciles.',
  },
]

const L1_TRAPS = [
  {
    re: /\b(?:don't|doesn't|do not|does not) want to\b/i,
    title: 'Negación con do/does',
    tip: 'El auxiliar lleva la -s en 3.ª persona ("doesn\'t want"), nunca el verbo principal.',
  },
  {
    re: /\bdoes\s+\w+\s+(want|need|have|like|prefer|enjoy|tend|seem)\b/i,
    title: 'Pregunta con does',
    tip: 'En preguntas con he/she/it, el verbo vuelve a su forma base (sin -s): "Does she want…?".',
  },
  {
    re: /\bwants? to\b/i,
    title: 'want to + verbo base',
    tip: 'En inglés no se omite "to": decí "I want to buy", nunca "I want buy".',
  },
  {
    re: /\bhave to|has to\b/i,
    title: 'have to vs must',
    tip: '"have to" expresa necesidad externa; su negación "don\'t have to" significa "no hace falta", NO prohibición.',
  },
  {
    re: /\bused to\b/i,
    title: 'used to (hábito pasado)',
    tip: 'No se usa para presente. En negativa/pregunta pierde la -d: "didn\'t use to" / "Did you use to…?".',
  },
  {
    re: /\bgoing to\b/i,
    title: 'be going to',
    tip: 'Siempre lleva el verbo "to be" (am/is/are). En habla rápida suena "gonna".',
  },
  {
    re: /\bwould like to\b/i,
    title: 'would like to (cortesía)',
    tip: 'Evitá "I want" con desconocidos: "I\'d like to…" suena natural y educado.',
  },
  {
    re: /\bshould have|would have|could have|might have\b/i,
    title: 'Modal + have + participio',
    tip: 'Después de "have" va el participio (3.ª columna: spotted, gone, done), no el pasado simple.',
  },
  {
    re: /\bhave already|has already|have just|has just\b/i,
    title: 'Presente perfecto ≠ pasado',
    tip: 'Con "already / just / ever / yet" el inglés conecta con el presente; no agregues "yesterday" ni fecha exacta.',
  },
  {
    re: /\blike\s+\w+ing|enjoy\s+\w+ing|prefer\s+\w+ing\b/i,
    title: 'Verbos + -ing',
    tip: 'Después de enjoy siempre va -ing ("enjoy reading"). Evitá el infinitivo literal del español.',
  },
  {
    re: /\bmore\s+(?:faster|slower|bigger|smaller|taller|shorter|older|younger|harder|easier|happier|funnier|earlier|later|higher|lower|longer|nearer|sooner|smarter|stronger|weaker|richer|poorer|cheaper|warmer|cooler|colder|hotter|brighter|darker|cleaner|dirtier|safer|louder|quieter|quicker|simpler|nicer|better|worse|farther|further)\b/i,
    title: 'Sin doble comparativo',
    tip: 'En inglés no se dice "more faster": elegí "-er" o "more", nunca ambos.',
  },
  {
    re: /\bwas\s+\w+ing|were\s+\w+ing\b/i,
    title: 'Pasado continuo (escena)',
    tip: 'Usalo para la acción en curso cuando otra la interrumpe en pasado simple.',
  },
]

export function detectL1Trap(text) {
  const s = String(text || '')
  for (const trap of L1_TRAPS) {
    if (trap.re.test(s)) return { title: trap.title, tip: trap.tip }
  }
  return null
}

/**
 * Builds a Cloze (fill-the-grammar-slot) representation for a Matrix v2 phrase.
 * Masks the grammatical pattern so the learner retrieves tense, auxiliary, or modal agreement.
 */
export function buildClozePrompt(phrase) {
  if (!phrase || !phrase.text) {
    return { parts: [], answer: '', hint: '' }
  }
  if (phrase.polarity === 'q') {
    const mParts = String(phrase.m_text || '').split(' … ')
    const aux = mParts[0] || ''
    const verb = mParts[1] || ''
    const answer = verb ? `${aux} ${phrase.s_text} ${verb}` : `${aux} ${phrase.s_text}`
    return {
      isQuestion: true,
      parts: [
        { text: '___', blank: true },
        { text: phrase.s_text, blank: false },
        ...(verb ? [{ text: '___', blank: true }] : []),
        { text: `${phrase.a_text}?`, blank: false },
      ],
      answer: verb ? `${aux} … ${verb}` : aux,
      acceptedAnswers: verb ? [`${aux} ${phrase.s_text} ${verb}`, `${aux} ${verb}`] : [aux, answer],
      hint: 'Completá auxiliar/patrón de pregunta',
    }
  }
  return {
    isQuestion: false,
    parts: [
      { text: phrase.s_text, blank: false },
      { text: '___', blank: true },
      { text: phrase.a_text + '.', blank: false },
    ],
    answer: phrase.m_text || '',
    acceptedAnswers: [phrase.m_text || ''],
    hint: phrase.polarity === 'neg' ? 'Completá la forma negativa' : 'Completá el verbo/modal conjugado',
  }
}

/** Checks a learner's cloze attempt against the expected pattern(s). */
export function checkClozeAttempt(userInput, cloze) {
  const raw = String(userInput || '').trim()
  if (!raw) return { empty: true, exact: false, accuracy: 0, tokens: [] }
  const targets = cloze.acceptedAnswers?.length ? cloze.acceptedAnswers : [cloze.answer]
  let best = diffDictation(raw, targets[0])
  for (const t of targets.slice(1)) {
    const candidate = diffDictation(raw, t)
    if (candidate.accuracy > best.accuracy || (candidate.exact && !best.exact)) {
      best = candidate
    }
  }
  return { empty: false, ...best }
}

/** Checks a learner's typed ES -> EN production attempt against the target sentence. */
export function getRecallVerdict(userInput, targetText) {
  const raw = String(userInput || '').trim()
  if (!raw) return { empty: true, exact: false, accuracy: 0, tokens: [], missed: [] }
  return { empty: false, ...diffDictation(raw, targetText) }
}

/** Computes real mastery percentage for a curriculum topic based on SRS items linked to it. */
export function computeTopicMastery(topicId, srs = {}) {
  let seen = 0
  let mastered = 0
  let due = 0
  const now = Date.now()
  for (const entry of Object.values(srs || {})) {
    const tid = entry.meta?.topicId
    if (!tid || tid !== topicId) continue
    seen += 1
    if (entry.status === 'known') mastered += 1
    if (entry.status !== 'new' && (entry.dueAt || 0) <= now) due += 1
  }
  return {
    seen,
    mastered,
    due,
    pct: seen > 0 ? Math.round((mastered / seen) * 100) : 0,
  }
}

/**
 * Computes completion progress for a single workbook topic by checking SRS keys.
 * Counts checkable items (with answer) plus open exercises (without sub-items).
 */
export function computeWorkbookProgress(wbTopic, srs = {}) {
  const exercises = wbTopic?.exercises || []
  let total = 0
  let completed = 0
  let mastered = 0

  for (const ex of exercises) {
    if (ex.items?.length > 0) {
      for (const item of ex.items) {
        const key = `wb:${ex.id}:${item.label ?? 'open'}`
        const entry = srs?.[key]
        total += 1
        if (entry && entry.status !== 'new') completed += 1
        if (entry?.status === 'known') mastered += 1
      }
    } else {
      const key = `wb:${ex.id}:open`
      const entry = srs?.[key]
      total += 1
      if (entry && entry.status !== 'new') completed += 1
      if (entry?.status === 'known') mastered += 1
    }
  }

  return {
    total,
    completed,
    mastered,
    pct: total > 0 ? Math.round((completed / total) * 100) : 0,
    isComplete: total > 0 && completed >= total,
  }
}

/** 15 calibrated diagnostic items (3 per CEFR level A1 -> C1). */
export const PLACEMENT_ITEMS = [
  // A1
  {
    id: 'p-a1-1',
    level: 'A1',
    focus: 'Presente simple (3.ª persona)',
    prompt: 'She ___ to learn English every day.',
    options: ['want', 'wants', 'wanting', 'is want'],
    answer: 1,
    why: 'Con he/she/it en afirmativa se agrega -s al verbo: "She wants to learn".',
  },
  {
    id: 'p-a1-2',
    level: 'A1',
    focus: 'Preguntas con do/does',
    prompt: '___ you have to work tomorrow?',
    options: ['Are', 'Does', 'Do', 'Have'],
    answer: 2,
    why: 'Con "you" y un verbo común en presente simple se usa el auxiliar "Do".',
  },
  {
    id: 'p-a1-3',
    level: 'A1',
    focus: 'Presente continuo',
    prompt: 'Listen! Someone ___ at the door.',
    options: ['knock', 'knocks', 'is knocking', 'are knocking'],
    answer: 2,
    why: 'Acciones que pasan ahora mismo usan be + -ing: "is knocking".',
  },
  // A2
  {
    id: 'p-a2-1',
    level: 'A2',
    focus: 'Negación en pasado simple',
    prompt: 'I ___ to the meeting yesterday because I was sick.',
    options: ["didn't go", "didn't went", "wasn't go", "don't went"],
    answer: 0,
    why: 'Después de "didn\'t" el verbo siempre vuelve a su forma base: "didn\'t go".',
  },
  {
    id: 'p-a2-2',
    level: 'A2',
    focus: 'Planes futuros',
    prompt: 'We already bought the tickets. We ___ to Madrid next Friday.',
    options: ['will fly', 'are going to fly', 'fly to', 'going fly'],
    answer: 1,
    why: 'Para un plan ya decidido antes de hablar se usa "be going to".',
  },
  {
    id: 'p-a2-3',
    level: 'A2',
    focus: 'Hábito pasado (used to)',
    prompt: 'He ___ live in a small town, but now he lives in Buenos Aires.',
    options: ['use to', 'is used to', 'used to', 'uses to'],
    answer: 2,
    why: '"used to + verbo base" expresa un hábito o estado del pasado que ya cambió.',
  },
  // B1
  {
    id: 'p-b1-1',
    level: 'B1',
    focus: 'Presente perfecto vs pasado',
    prompt: 'Have you ___ tried working remotely?',
    options: ['yesterday', 'ever', 'ago', 'last week'],
    answer: 1,
    why: '"ever" se combina con Presente Perfecto para preguntar por experiencias de vida.',
  },
  {
    id: 'p-b1-2',
    level: 'B1',
    focus: 'Don\'t have to vs mustn\'t',
    prompt: 'Tomorrow is a holiday, so we ___ wake up early.',
    options: ["mustn't", "don't have to", "haven't to", "doesn't have to"],
    answer: 1,
    why: '"don\'t have to" significa "no es necesario" (falta de obligación, no prohibición).',
  },
  {
    id: 'p-b1-3',
    level: 'B1',
    focus: 'Doble comparativo',
    prompt: 'The more you speak out loud, ___ confident you feel.',
    options: ['more', 'the most', 'the more', 'very more'],
    answer: 2,
    why: 'Estructura paralela obligatoria: "The + comparativo, the + comparativo".',
  },
  // B2
  {
    id: 'p-b2-1',
    level: 'B2',
    focus: '2.º condicional (hipótesis)',
    prompt: 'If I ___ more free time, I would learn Japanese.',
    options: ['have', 'had', 'would have', 'will have'],
    answer: 1,
    why: 'El segundo condicional usa Past Simple en la cláusula "if" y "would" en el resultado.',
  },
  {
    id: 'p-b2-2',
    level: 'B2',
    focus: 'Voz pasiva continua',
    prompt: 'The final report ___ by the board right now.',
    options: ['is reviewing', 'is being reviewed', 'has reviewing', 'was reviewed now'],
    answer: 1,
    why: 'Pasiva en progreso: "is/are + being + participio pasado".',
  },
  {
    id: 'p-b2-3',
    level: 'B2',
    focus: 'Preferencias (would rather)',
    prompt: "I'd rather ___ at home tonight than go out.",
    options: ['to stay', 'staying', 'stay', 'stayed'],
    answer: 2,
    why: '"would rather" va seguido de infinitivo sin "to": "I\'d rather stay".',
  },
  // C1
  {
    id: 'p-c1-1',
    level: 'C1',
    focus: 'Modales perfectos',
    prompt: 'We ___ the flaw much earlier if we had reviewed the logs.',
    options: ['would spot', 'would have spotted', 'had spotted', 'should spot'],
    answer: 1,
    why: 'Tercer condicional / hipótesis pasada: "would have + participio pasado".',
  },
  {
    id: 'p-c1-2',
    level: 'C1',
    focus: 'Inversión formal',
    prompt: 'Not only ___ the deadline, but she also improved the quality.',
    options: ['she met', 'did she meet', 'she did meet', 'met she'],
    answer: 1,
    why: 'Cuando una oración empieza con "Not only", el sujeto y auxiliar se invierten como en pregunta.',
  },
  {
    id: 'p-c1-3',
    level: 'C1',
    focus: 'Precisión léxica / registro',
    prompt: 'The committee expects every proposal to ___ its core assumptions.',
    options: ['substantiate', 'make true', 'say again', 'put up with'],
    answer: 0,
    why: '"substantiate" (fundamentar con evidencia) es el registro formal exacto en C1.',
  },
]

const LEVEL_PRESET = {
  A1: 'present-simple',
  A2: 'past-simple',
  B1: 'present-perfect',
  B2: 'conditionals',
  C1: 'conditionals-c1',
}

export function scorePlacement(answers = {}) {
  const levels = ['A1', 'A2', 'B1', 'B2', 'C1']
  const byLevel = {}
  const missedFocus = []
  let totalCorrect = 0

  for (const lv of levels) {
    byLevel[lv] = { correct: 0, total: 0 }
  }

  for (const item of PLACEMENT_ITEMS) {
    byLevel[item.level].total += 1
    const picked = answers[item.id]
    if (picked === item.answer) {
      byLevel[item.level].correct += 1
      totalCorrect += 1
    } else {
      missedFocus.push({ level: item.level, focus: item.focus, why: item.why })
    }
  }

  // Recommend the lowest level where learner hasn't achieved >= 2/3 mastery.
  let recommended = 'C1'
  for (const lv of levels) {
    if (byLevel[lv].correct < 2) {
      recommended = lv
      break
    }
  }

  return {
    recommended,
    recommendedPresetId: LEVEL_PRESET[recommended],
    totalCorrect,
    totalItems: PLACEMENT_ITEMS.length,
    pct: Math.round((totalCorrect / PLACEMENT_ITEMS.length) * 100),
    byLevel,
    missedFocus,
    takenAt: Date.now(),
  }
}

export function loadPlacement() {
  try {
    const raw = localStorage.getItem(PLACEMENT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

export function savePlacement(result) {
  try {
    localStorage.setItem(PLACEMENT_KEY, JSON.stringify(result))
  } catch {
    /* almacenamiento no disponible */
  }
}
