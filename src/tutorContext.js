import { getLevelInfo } from './gamification.js'
import { getRetentionStats, getSrsSummary } from './srs.js'
import { computeFourStrandsFromTime } from './strands.js'
import { todayKey } from './coach.js'

/**
 * Builds a strictly factual snapshot of the learner's real progress inside Janulus.
 * Every number comes straight from live state/localStorage — never fabricated.
 */
export function buildLearnerSnapshot({
  activeLevel = 'A1',
  curriculum = null,
  lastTopicId = '',
  srs = {},
  strandsState = null,
  coachState = null,
  game = null,
  streak = 0,
  errorLog = [],
  examHistory = {},
  placement = null,
} = {}) {
  const srsSummary = getSrsSummary(srs)
  const retention = getRetentionStats(srs)
  const strandsToday = computeFourStrandsFromTime(strandsState, { scope: 'today' })
  const lvl = getLevelInfo(game?.xp || 0)
  const day = todayKey()
  const todayReps = Number(coachState?.activity?.[day] || 0)
  const doneBlocks = (coachState?.doneBlocks?.[day] || []).length

  const topicMeta = lastTopicId ? curriculum?.topics?.[lastTopicId] : null
  const recentErrors = (errorLog || [])
    .slice(0, 5)
    .map((e) => ({
      heard: String(e.heard || '').trim(),
      better: String(e.better || '').trim(),
      whyEs: String(e.whyEs || '').trim(),
      source: e.source || '',
    }))
    .filter((e) => e.heard || e.better)

  const examEntries = Object.entries(examHistory || {})
    .map(([id, rec]) => ({
      id,
      bestBand: rec?.bestBand ?? 0,
      lastBand: rec?.lastBand ?? 0,
      passed: Boolean(rec?.passed),
      attempts: rec?.attempts || 0,
    }))
    .filter((e) => e.attempts > 0)

  const wbSummary = srsSummary.byKind.wb || { total: 0, known: 0, due: 0 }

  return {
    activeLevel,
    placementLevel: placement?.recommended || null,
    placementPct: placement?.pct ?? null,
    topicId: topicMeta?.id || lastTopicId || null,
    topicTitle: topicMeta?.title || null,
    xp: lvl.xp,
    appLevel: lvl.level,
    rank: lvl.rank,
    streak,
    todayReps,
    doneBlocks,
    srsTotal: srsSummary.total,
    srsDue: srsSummary.dueTotal,
    retentionPct: retention.retentionPct,
    totalAttempts: retention.totalAttempts,
    matureCount: retention.matureCount,
    leechCount: retention.leechCount,
    wbTracked: wbSummary.total,
    wbMastered: wbSummary.known,
    wbDue: wbSummary.due,
    strandsTotalMin: strandsToday.totalMinutes,
    strandsFormatted: strandsToday.formattedTotal,
    weakestStrand: strandsToday.totalSeconds > 0 ? strandsToday.weakest.label : null,
    strandsBreakdown: strandsToday.strands.map((s) => ({
      id: s.id,
      label: s.label,
      formattedTime: s.formattedTime,
      pct: s.pct,
    })),
    recentErrors,
    examsTaken: examEntries.length,
    bestExamBand: examEntries.length ? Math.max(...examEntries.map((e) => e.bestBand || 0)) : null,
  }
}

export function buildTutorSystemPrompt({ snapshot, langMode = 'bilingual' } = {}) {
  const s = snapshot || {}
  const langRule =
    langMode === 'es'
      ? 'Respond ALWAYS in warm, clear Spanish (neutral or light Rioplatense), using short English examples only to teach phrases or corrections.'
      : langMode === 'en'
        ? `Respond ONLY in clear English matching CEFR ${s.activeLevel || 'A1'}. Keep sentences short and natural. Only add a brief Spanish hint if the learner explicitly asks in Spanish.`
        : 'Respond bilingually: if the learner writes in Spanish, answer clearly in Spanish with concrete English examples; if the learner writes in English, reply naturally in English at their level and add a short Spanish tip ONLY for corrections.'

  const errLines = s.recentErrors?.length
    ? s.recentErrors
        .map((e, i) => `  ${i + 1}. Said: "${e.heard}" -> Better: "${e.better}" (${e.whyEs || e.source})`)
        .join('\n')
    : '  (none recorded yet)'

  const strandsLines = s.strandsBreakdown?.length
    ? s.strandsBreakdown.map((st) => `  - ${st.label}: ${st.formattedTime} (${st.pct}%)`).join('\n')
    : '  (no time recorded today)'

  return [
    'You are Prof. Julian, a warm, honest, concise English tutor embedded inside Janulus Studio.',
    'STRICT GROUNDING RULE: Use ONLY the real learner stats below. NEVER invent scores, topics, or completed lessons that are not listed here. If a metric is 0 or null, say honestly that it has no data yet.',
    langRule,
    'Keep replies concise (3-6 lines max). Give 1 concrete example or correction and 1 clear next action.',
    '',
    'REAL LEARNER SNAPSHOT:',
    `- Active CEFR level: ${s.activeLevel}${s.placementLevel ? ` (diagnostic test: ${s.placementLevel}, ${s.placementPct}%)` : ' (no diagnostic test yet)'}`,
    `- Current lesson/topic: ${s.topicId ? `${s.topicId} — ${s.topicTitle || 'unknown'}` : 'none selected yet'}`,
    `- Streak: ${s.streak} day(s) | Today reps: ${s.todayReps} | Blocks marked today: ${s.doneBlocks}/4 | XP: ${s.xp}`,
    `- SRS queue: ${s.srsDue} due / ${s.srsTotal} total | Real retention: ${s.retentionPct != null ? `${s.retentionPct}% (${s.totalAttempts} attempts)` : 'no attempts yet'} | Mature items (>=7d): ${s.matureCount} | Leeches (>=3 fails): ${s.leechCount}`,
    `- Workbook tracked in SRS: ${s.wbMastered}/${s.wbTracked} mastered (${s.wbDue} due)`,
    `- Exams completed: ${s.examsTaken}${s.bestExamBand ? ` (best Band ${s.bestExamBand.toFixed(1)})` : ''}`,
    `- Today real active study time (Paul Nation Four Strands): ${s.strandsFormatted}${s.weakestStrand ? ` | Weakest: ${s.weakestStrand}` : ''}`,
    strandsLines,
    '- Recent detected speaking/writing errors:',
    errLines,
  ].join('\n')
}

export function buildQuickPrompts(snapshot = {}) {
  const prompts = [
    {
      id: 'status',
      label: '¿Cómo voy hoy?',
      text: '¿Cómo voy hoy según mis datos reales y qué debería reforzar primero?',
    },
  ]
  if (snapshot.topicTitle) {
    prompts.push({
      id: 'topic',
      label: `Repasar ${snapshot.topicId}`,
      text: `Explicame en simple el tema "${snapshot.topicTitle}" (${snapshot.topicId}) con 3 ejemplos útiles para decir en voz alta.`,
    })
  }
  if (snapshot.recentErrors?.length > 0) {
    prompts.push({
      id: 'error',
      label: 'Corregir mi último error',
      text: `Ayudame a corregir mi error reciente: "${snapshot.recentErrors[0].heard || snapshot.recentErrors[0].better}". Dame 2 ejercicios cortos.`,
    })
  }
  prompts.push({
    id: 'practice',
    label: 'Practicar en inglés',
    text: `Let's practice 3 short everyday questions at ${snapshot.activeLevel || 'A1'} level, one at a time.`,
  })
  return prompts.slice(0, 4)
}

const ES_MARKERS = /\b(hola|que|qué|como|cómo|para|por|con|sin|pero|una|uno|unas|unos|está|estás|estoy|muy|bien|bien|tengo|tiene|podés|puedo|querés|quiero|ejemplo|ejemplos|error|errores|gramática|hoy|días|vencidos|reforzar|mejorar|español|inglés)\b|[áéíóúñ¿¡]/i

/** Lightweight heuristic so TTS picks a Spanish voice for Spanish tutor replies. */
export function detectReplyLang(text = '', fallback = 'en') {
  const s = String(text || '').trim()
  if (!s) return fallback
  const esHits = (s.match(new RegExp(ES_MARKERS.source, 'gi')) || []).length
  if (esHits >= 2) return 'es'
  if (fallback === 'es' && esHits >= 1) return 'es'
  return fallback === 'es' ? 'es' : 'en'
}

export const SECTION_LABELS = {
  today: 'Hoy · Plan diario',
  practice: 'Práctica · Matriz activa',
  listening: 'Oído · Input y pronunciación',
  speaking: 'Habla · Producción',
  study: 'Estudio · Gramática y Workbook',
  exams: 'Exámenes · Evaluación IELTS',
  matrix: 'Matriz · Bloques Janulus',
  progress: 'Progreso · Métricas reales',
  docs: 'Docs · Guía del método',
}

/**
 * Generates real-data, section-aware coaching guidance for Prof. Julian's
 * persistent companion dock across every tab in Janulus.
 */
export function buildSectionGuidance({ tab = 'today', subMode = '', snapshot = {} } = {}) {
  const sectionLabel = `${SECTION_LABELS[tab] || tab}${subMode ? ` · ${subMode}` : ''}`
  const due = snapshot.srsDue || 0
  const weakest = snapshot.weakestStrand || ''
  const topic = snapshot.topicId ? `${snapshot.topicId}${snapshot.topicTitle ? ` (${snapshot.topicTitle})` : ''}` : ''
  const errCount = snapshot.recentErrors?.length || 0
  const exams = snapshot.examsTaken || 0

  if (tab === 'today') {
    if (due > 0) {
      return {
        sectionLabel,
        title: `Primero liberá ${due} repaso${due === 1 ? '' : 's'} vencido${due === 1 ? '' : 's'}`,
        body: 'El repaso espaciado rinde más antes de meter material nuevo. Después seguí con el bloque 02.',
        actionLabel: 'Ir a Práctica →',
        actionTab: 'practice',
        urgent: true,
      }
    }
    return {
      sectionLabel,
      title: weakest ? `Hoy te falta reforzar ${weakest}` : 'Arrancá con 10 min de práctica activa',
      body: 'Con 1 sesión enfocada por vía (Input, Output, Foco y Fluidez) avanzás parejo sin estancarte.',
      actionLabel: weakest?.includes('Input') ? 'Abrir Oído →' : weakest?.includes('Foco') ? 'Abrir Estudio →' : 'Abrir Práctica →',
      actionTab: weakest?.includes('Input') ? 'listening' : weakest?.includes('Foco') ? 'study' : 'practice',
      urgent: Boolean(weakest),
    }
  }

  if (tab === 'practice') {
    return {
      sectionLabel,
      title: subMode === 'read' ? 'Subí velocidad en voz alta' : 'Pensá primero, revelá después',
      body: subMode === 'recall'
        ? 'Antes de apretar Mostrar, decí la frase completa en voz alta usando el botón Mic.'
        : subMode === 'cloze'
          ? 'Fijate en el auxiliar y la 3.ª persona: ahí nacen la mayoría de los errores en español → inglés.'
          : 'Repetí cada frase intentando imitar el ritmo natural, no palabra por palabra.',
      actionLabel: 'Probar en Habla →',
      actionTab: 'speaking',
      urgent: false,
    }
  }

  if (tab === 'listening') {
    return {
      sectionLabel,
      title: subMode === 'clips' ? 'Miná 5 frases útiles (no palabras sueltas)' : subMode === 'shadowing' ? 'Grabate y comparate lado a lado' : 'Entrená el oído sin leer primero',
      body: subMode === 'clips'
        ? 'Si estás mirando Extr@ English, anotá solo las frases naturales (NO los errores a propósito de Héctor) y contá la escena en Habla.'
        : subMode === 'shadowing'
          ? 'Usá "Grabar y escucharme" + "Chequear con Mic" para medir ritmo e inteligibilidad real.'
          : 'Escuchá 1–2 veces en ciego antes de revelar texto. Eso dispara tu comprensión auditiva real.',
      actionLabel: 'Resumir en Habla →',
      actionTab: 'speaking',
      urgent: false,
    }
  }

  if (tab === 'study') {
    return {
      sectionLabel,
      title: topic ? `Cerrá el circuito de ${topic}` : 'Gramática → Workbook → Matriz',
      body: 'No te quedes solo leyendo teoría: resolvé 5–8 ítems del Workbook y llevá 2 estructuras a Práctica para automatizarlas.',
      actionLabel: 'Practicar ahora →',
      actionTab: 'practice',
      urgent: (snapshot.wbTracked || 0) === 0,
    }
  }

  if (tab === 'exams') {
    return {
      sectionLabel,
      title: exams === 0 ? 'Tomá tu primer parcial o diagnóstico' : `Llevás ${exams} examen(es) registrados`,
      body: 'Usá el reloj real sin pausar. Al entregar, mandá las correcciones clave a SRS y entrená tu sección más débil.',
      actionLabel: 'Ver Progreso →',
      actionTab: 'progress',
      urgent: exams === 0,
    }
  }

  if (tab === 'speaking') {
    return {
      sectionLabel,
      title: errCount > 0 ? `Tenés ${errCount} error(es) reciente(s) para pulir` : 'Hablá aunque no sea perfecto',
      body: 'Para mejorar rápido: usá auriculares con el mic y terminá cada sesión pidiendo correcciones para mandar a SRS.',
      actionLabel: 'Ir a Shadowing →',
      actionTab: 'listening',
      urgent: errCount > 0,
    }
  }

  if (tab === 'progress') {
    return {
      sectionLabel,
      title: weakest ? `Tu brecha actual: ${weakest}` : 'Seguí sumando minutos reales',
      body: 'Mirá el equilibrio de las 4 vías de Paul Nation (~25% cada una) y hacé backup JSON semanalmente.',
      actionLabel: weakest?.includes('Input') ? 'Ir a Oído →' : weakest?.includes('Foco') ? 'Ir a Estudio →' : 'Ir a Habla →',
      actionTab: weakest?.includes('Input') ? 'listening' : weakest?.includes('Foco') ? 'study' : 'speaking',
      urgent: Boolean(weakest),
    }
  }

  return {
    sectionLabel,
    title: 'Volvé a la acción cuando termines',
    body: 'La teoría y la matriz son tu herramienta; la fluidez real llega con repetición hablada, oído y práctica diaria.',
    actionLabel: 'Ir a Hoy →',
    actionTab: 'today',
    urgent: false,
  }
}

/** Builds a real-data 4-step priority roadmap right inside the companion drawer. */
export function buildGlobalRoadmapSteps(snapshot = {}) {
  const steps = []
  if ((snapshot.srsDue || 0) > 0) {
    steps.push({
      id: 'srs',
      tag: 'AHORA',
      title: `Liberar ${snapshot.srsDue} repaso(s) SRS vencidos`,
      detail: 'Evita que olvides lo ya estudiado.',
      tab: 'practice',
    })
  }
  const wbTotal = snapshot.wbTracked || 0
  if (wbTotal < 5) {
    steps.push({
      id: 'grammar',
      tag: 'FOCO',
      title: `Avanzar Gramática + Workbook (${snapshot.topicId || snapshot.activeLevel || 'A1'})`,
      detail: 'Fijá la estructura con ejercicios reales.',
      tab: 'study',
    })
  }
  const inputMin = snapshot.strandsBreakdown?.find((s) => s.id === 'input')?.pct ?? 0
  if (inputMin < 25) {
    steps.push({
      id: 'input',
      tag: 'INPUT',
      title: 'Sumar Oído real o Extr@ English',
      detail: 'Dictado, shadowing o un clip con subtítulos EN.',
      tab: 'listening',
    })
  }
  steps.push({
    id: 'output',
    tag: 'OUTPUT',
    title: snapshot.recentErrors?.length
      ? `Corregir tus ${snapshot.recentErrors.length} error(es) en Habla`
      : 'Hacer 1 roleplay o resumen de 3 min',
    detail: 'Soltarte a hablar sin traducir mentalmente.',
    tab: 'speaking',
  })
  if ((snapshot.examsTaken || 0) === 0) {
    steps.push({
      id: 'exam',
      tag: 'META',
      title: 'Rendir un parcial de tu etapa',
      detail: 'Medí tu nivel bajo presión de reloj.',
      tab: 'exams',
    })
  }
  return steps.slice(0, 4)
}
