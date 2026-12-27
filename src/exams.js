import { chatOllama, loadOllamaModel, loadOllamaUrl } from './ollama.js'

export const EXAMS_KEY = 'janulus.exams.v1'

export const STAGE_EXAMS = [
  {
    id: 'stage-a1',
    stage: 'A1',
    kind: 'final',
    targetBand: 4.0,
    minSectionBand: 3.0,
    title: 'Final Etapa A1 · Fundamentos',
    subtitle: 'Presente simple, rutinas, Reading corto, Writing y Speaking (mín. 3.0/sección).',
    durationSec: 10 * 60,
    minWords: 45,
    maxWords: 85,
    reading: {
      title: 'A Morning Routine',
      passage:
        'Lucas wakes up at 6:30 a.m. every weekday because he wants to study English before work. He does not drink coffee in the morning; instead, he drinks green tea and reads two pages of a short book. At 8:00 a.m., he takes the bus to his office in the city center. After lunch, he usually practices speaking out loud for fifteen minutes.',
      questions: [
        {
          id: 'a1-r1',
          prompt: 'Lucas drinks coffee every morning. (True / False / Not Given)',
          options: ['True', 'False', 'Not Given'],
          answer: 1,
        },
        {
          id: 'a1-r2',
          prompt: 'Why does Lucas wake up at 6:30 a.m.?',
          options: ['To catch an early train', 'To study English before work', 'To cook dinner'],
          answer: 1,
        },
        {
          id: 'a1-r3',
          prompt: 'Lucas lives very far from the bus stop. (True / False / Not Given)',
          options: ['True', 'False', 'Not Given'],
          answer: 2,
        },
      ],
    },
    grammar: [
      {
        id: 'a1-g1',
        prompt: 'She ___ to save some money every month.',
        options: ['want', 'wants', 'wanting', 'is want'],
        answer: 1,
      },
      {
        id: 'a1-g2',
        prompt: '___ he have to work on Saturdays?',
        options: ['Do', 'Is', 'Does', 'Have'],
        answer: 2,
      },
      {
        id: 'a1-g3',
        prompt: "They ___ need to buy any milk today.",
        options: ["doesn't", "don't", "aren't", "isn't"],
        answer: 1,
      },
    ],
    writingPrompt:
      'Describe your typical weekday routine in 35–70 words. Mention at least one thing you want to do or need to do every day.',
    speakingPrompt:
      'IELTS Part 1: Do you study or work? What do you usually do in the morning?',
  },
  {
    id: 'a1-partial-a',
    stage: 'A1',
    kind: 'partial',
    targetBand: 4.0,
    minSectionBand: 0,
    title: 'Parcial A1-A · Reading & Gramática',
    subtitle: 'Chequeo rápido distinto (sin repetir textos del Final).',
    durationSec: 6 * 60,
    minWords: 20,
    maxWords: 50,
    reading: {
      title: 'Weekend Market',
      passage:
        'Every Saturday morning, Sara walks to the local market with her brother. She buys fresh fruit, bread, and eggs for the week. They never take the car because parking is difficult near the square.',
      questions: [
        {
          id: 'a1p-r1',
          prompt: 'Sara goes to the market on Sunday. (True / False / Not Given)',
          options: ['True', 'False', 'Not Given'],
          answer: 1,
        },
        {
          id: 'a1p-r2',
          prompt: 'Why do they walk instead of driving?',
          options: ['They do not own a car', 'Parking is difficult near the square', 'The market closes early'],
          answer: 1,
        },
      ],
    },
    grammar: [
      {
        id: 'a1p-g1',
        prompt: 'My sister ___ coffee in the evening.',
        options: ["doesn't drink", "don't drink", "doesn't drinks", "not drink"],
        answer: 0,
      },
      {
        id: 'a1p-g2',
        prompt: '___ your friends live near here?',
        options: ['Does', 'Do', 'Are', 'Is'],
        answer: 1,
      },
    ],
    writingPrompt: 'Write 20–50 words describing what you usually buy at the supermarket.',
    speakingPrompt: 'IELTS Part 1: Do you enjoy shopping for food? Why or why not?',
  },
  {
    id: 'a1-partial-b',
    stage: 'A1',
    kind: 'partial',
    targetBand: 4.0,
    minSectionBand: 0,
    title: 'Parcial A1-B · Producción oral y escrita',
    subtitle: 'Enfocado en armar frases completas sin traducir palabra por palabra.',
    durationSec: 7 * 60,
    minWords: 35,
    maxWords: 70,
    reading: {
      title: 'Evening Class',
      passage:
        'Tomas studies English online twice a week after dinner. At first he felt shy when speaking, but now he records short voice notes every day to build confidence.',
      questions: [
        {
          id: 'a1pb-r1',
          prompt: 'Tomas studies English in the morning. (True / False / Not Given)',
          options: ['True', 'False', 'Not Given'],
          answer: 1,
        },
      ],
    },
    grammar: [
      {
        id: 'a1pb-g1',
        prompt: 'I want ___ English more fluently this year.',
        options: ['speak', 'to speak', 'speaking', 'spoke'],
        answer: 1,
      },
      {
        id: 'a1pb-g2',
        prompt: 'Can she ___ early tomorrow?',
        options: ['gets up', 'to get up', 'get up', 'getting up'],
        answer: 2,
      },
    ],
    writingPrompt: 'Write 35–70 words about your hobbies and when you usually practice them.',
    speakingPrompt: 'IELTS Part 1: What do you like to do in your free time? Do you do it alone or with friends?',
  },
  {
    id: 'stage-a2',
    stage: 'A2',
    kind: 'final',
    targetBand: 5.0,
    minSectionBand: 4.0,
    title: 'Final Etapa A2 · Fluidez diaria',
    subtitle: 'Pasado, futuro, Reading T/F/NG, Writing y Speaking (mín. 4.0/sección).',
    durationSec: 12 * 60,
    minWords: 70,
    maxWords: 120,
    reading: {
      title: 'Changing Commutes',
      passage:
        'Five years ago, Elena used to drive forty minutes to her office every day. Traffic was always heavy, and she felt exhausted before her first meeting. Last year, her company decided to offer hybrid work. Now, Elena only goes to the office twice a week and works from home on the other days. She says she is going to use the extra time to finish her English course.',
      questions: [
        {
          id: 'a2-r1',
          prompt: 'Elena still drives to the office five days a week. (True / False / Not Given)',
          options: ['True', 'False', 'Not Given'],
          answer: 1,
        },
        {
          id: 'a2-r2',
          prompt: 'What is Elena planning to do with the time she saves?',
          options: ['Buy a new car', 'Finish her English course', 'Look for a different job'],
          answer: 1,
        },
        {
          id: 'a2-r3',
          prompt: 'Her company increased employees’ salaries last year. (True / False / Not Given)',
          options: ['True', 'False', 'Not Given'],
          answer: 2,
        },
      ],
    },
    grammar: [
      {
        id: 'a2-g1',
        prompt: "I ___ go to the cinema yesterday because I was busy.",
        options: ["didn't", "didn't went", "wasn't", "don't"],
        answer: 0,
      },
      {
        id: 'a2-g2',
        prompt: 'Look at the dark clouds. It ___ rain soon.',
        options: ['will to', 'is going to', 'going to', 'rains'],
        answer: 1,
      },
      {
        id: 'a2-g3',
        prompt: 'We ___ live near the beach, but now we live in the city.',
        options: ['use to', 'used to', 'are used to', 'uses to'],
        answer: 1,
      },
    ],
    writingPrompt:
      'Write 60–110 words comparing a habit you used to have in the past with what you do now, and explain one plan you are going to start next month.',
    speakingPrompt:
      'IELTS Part 1: Tell me about your hometown. How has it changed in the last few years?',
  },
  {
    id: 'a2-partial-a',
    stage: 'A2',
    kind: 'partial',
    targetBand: 5.0,
    minSectionBand: 0,
    title: 'Parcial A2-A · Pasado y planes futuros',
    subtitle: 'Distintos textos y preguntas antes del Final A2.',
    durationSec: 8 * 60,
    minWords: 45,
    maxWords: 85,
    reading: {
      title: 'A Weekend Trip',
      passage:
        'Last month, Diego and Ana took an early train to the mountains. Although it rained on Saturday afternoon, they spent Sunday hiking near the lake and eating homemade bread. Next summer, they are going to return with two friends.',
      questions: [
        {
          id: 'a2p-r1',
          prompt: 'The weather was sunny throughout the whole weekend. (True / False / Not Given)',
          options: ['True', 'False', 'Not Given'],
          answer: 1,
        },
        {
          id: 'a2p-r2',
          prompt: 'How did Diego and Ana travel to the mountains?',
          options: ['By bus', 'By train', 'By car'],
          answer: 1,
        },
      ],
    },
    grammar: [
      {
        id: 'a2p-g1',
        prompt: 'While I ___ dinner, my phone rang.',
        options: ['cooked', 'was cooking', 'am cooking', 'cook'],
        answer: 1,
      },
      {
        id: 'a2p-g2',
        prompt: 'Did you ___ to work in Buenos Aires?',
        options: ['used', 'use', 'using', 'uses'],
        answer: 1,
      },
    ],
    writingPrompt: 'Write 45–85 words about a trip or weekend you enjoyed recently.',
    speakingPrompt: 'IELTS Part 1: Do you prefer travelling by train, bus, or plane? Why?',
  },
  {
    id: 'stage-b1',
    stage: 'B1',
    kind: 'final',
    targetBand: 6.0,
    minSectionBand: 5.0,
    title: 'Final Etapa B1 · IELTS Base (Band 6)',
    subtitle: 'Presente perfecto, modales, T/F/NG, Writing y Cue Card (mín. 5.0/sección).',
    durationSec: 15 * 60,
    minWords: 110,
    maxWords: 160,
    reading: {
      title: 'The Power of Short Daily Practice',
      passage:
        'Recent studies on adult language learning suggest that practicing for twenty focused minutes every day outperforms a single three-hour session once a week. The reason is neurological: sleep consolidates newly retrieved memories, so returning to a structure after a short gap forces the brain to rebuild the pathway. However, researchers also warn that passive reading alone creates an illusion of competence without improving spontaneous speech.',
      questions: [
        {
          id: 'b1-r1',
          prompt: 'One three-hour weekly session is more effective than daily practice. (True / False / Not Given)',
          options: ['True', 'False', 'Not Given'],
          answer: 1,
        },
        {
          id: 'b1-r2',
          prompt: 'What role does sleep play according to the passage?',
          options: ['It replaces vocabulary study', 'It consolidates newly retrieved memories', 'It prevents fatigue during exams'],
          answer: 1,
        },
        {
          id: 'b1-r3',
          prompt: 'Passive reading alone is sufficient to develop fluent speaking. (True / False / Not Given)',
          options: ['True', 'False', 'Not Given'],
          answer: 1,
        },
      ],
    },
    grammar: [
      {
        id: 'b1-g1',
        prompt: 'Have you ___ given a presentation in English?',
        options: ['yesterday', 'ever', 'ago', 'last year'],
        answer: 1,
      },
      {
        id: 'b1-g2',
        prompt: "Tomorrow is Sunday, so we ___ attend the meeting.",
        options: ["mustn't", "don't have to", "haven't to", "shouldn't to"],
        answer: 1,
      },
      {
        id: 'b1-g3',
        prompt: 'The more you listen to real speakers, ___ natural your rhythm becomes.',
        options: ['more', 'the most', 'the more', 'much more'],
        answer: 2,
      },
    ],
    writingPrompt:
      'Write 90–140 words: Some people think studying online is better than studying in a traditional classroom. To what extent do you agree or disagree? Give at least one reason and one example.',
    speakingPrompt:
      'IELTS Part 2 (Cue Card): Describe a skill you learned recently. Say what it is, how you practiced it, and why it is useful to you.',
  },
  {
    id: 'stage-b2',
    stage: 'B2',
    kind: 'final',
    targetBand: 7.0,
    minSectionBand: 6.0,
    title: 'Final Etapa B2 · IELTS Band 6.5–7.0',
    subtitle: 'Reading académico, condicionales/pasiva y Task 2 (mín. 6.0/sección).',
    durationSec: 18 * 60,
    minWords: 160,
    maxWords: 220,
    reading: {
      title: 'Automation and Modern Workplaces',
      passage:
        'As artificial intelligence tools are increasingly integrated into office workflows, economists remain divided about long-term employment outcomes. While critics argue that routine analytical tasks will be replaced rapidly, others emphasize that productivity gains have historically created entirely new roles requiring judgment, empathy, and domain expertise. Nevertheless, both sides agree that workers who continually adapt their skills are far less vulnerable to disruption.',
      questions: [
        {
          id: 'b2-r1',
          prompt: 'All economists agree that AI will eliminate most office jobs. (True / False / Not Given)',
          options: ['True', 'False', 'Not Given'],
          answer: 1,
        },
        {
          id: 'b2-r2',
          prompt: 'Which quality do both groups consider essential for workers?',
          options: ['Working longer hours', 'Continually adapting their skills', 'Moving to larger cities'],
          answer: 1,
        },
        {
          id: 'b2-r3',
          prompt: 'Historically, productivity gains have sometimes generated new kinds of jobs. (True / False / Not Given)',
          options: ['True', 'False', 'Not Given'],
          answer: 0,
        },
      ],
    },
    grammar: [
      {
        id: 'b2-g1',
        prompt: 'If the team ___ earlier, the delay would have been avoided.',
        options: ['had tested', 'tested', 'would test', 'has tested'],
        answer: 0,
      },
      {
        id: 'b2-g2',
        prompt: 'The revised policy ___ by the board at the moment.',
        options: ['is reviewing', 'is being reviewed', 'has reviewing', 'was reviewed now'],
        answer: 1,
      },
      {
        id: 'b2-g3',
        prompt: "I'd rather ___ the data first than rush into a decision.",
        options: ['to verify', 'verifying', 'verify', 'verified'],
        answer: 2,
      },
    ],
    writingPrompt:
      'IELTS Task 2 (130–190 words): Remote work offers greater flexibility, but some managers believe it reduces collaboration. Discuss both views and give your own opinion.',
    speakingPrompt:
      'IELTS Part 3: How do you think artificial intelligence will change education and work over the next decade?',
  },
  {
    id: 'full-mock',
    stage: 'C1',
    kind: 'final',
    targetBand: 7.5,
    minSectionBand: 6.5,
    title: 'Simulacro Rápido C1 · Band Check',
    subtitle: 'Reading inferencial, estructuras C1, Essay Task 2 y Speaking (mín. 6.5/sección).',
    durationSec: 22 * 60,
    minWords: 180,
    maxWords: 260,
    reading: {
      title: 'Urban Density and Sustainability',
      passage:
        'Compact urban planning is frequently promoted as an effective strategy for reducing carbon emissions, primarily because shorter commuting distances encourage walking and public transit. Yet critics caution that high density alone does not guarantee sustainability; without affordable housing, shaded green corridors, and reliable infrastructure, dense cities can inadvertently amplify heat stress and social inequality. Consequently, urban success depends less on raw population density than on coordinated long-term design.',
      questions: [
        {
          id: 'fm-r1',
          prompt: 'According to the author, high population density automatically guarantees sustainability. (True / False / Not Given)',
          options: ['True', 'False', 'Not Given'],
          answer: 1,
        },
        {
          id: 'fm-r2',
          prompt: 'What does the word "inadvertently" most closely mean in context?',
          options: ['Deliberately', 'Unintentionally', 'Quickly'],
          answer: 1,
        },
        {
          id: 'fm-r3',
          prompt: 'Coordinated long-term design is more decisive than density alone. (True / False / Not Given)',
          options: ['True', 'False', 'Not Given'],
          answer: 0,
        },
        {
          id: 'fm-r4',
          prompt: 'Most cities have already solved affordable housing shortages. (True / False / Not Given)',
          options: ['True', 'False', 'Not Given'],
          answer: 2,
        },
      ],
    },
    grammar: [
      {
        id: 'fm-g1',
        prompt: 'Not only ___ the core deadline, but they also cut operating costs.',
        options: ['they met', 'did they meet', 'they did meet', 'met they'],
        answer: 1,
      },
      {
        id: 'fm-g2',
        prompt: 'Every policy proposal must ___ its claims with verifiable data.',
        options: ['substantiate', 'put up with', 'get over', 'come across'],
        answer: 0,
      },
      {
        id: 'fm-g3',
        prompt: 'We ___ overlooked that trade-off if we had rushed the launch.',
        options: ['would have', 'should', 'had', 'will have'],
        answer: 0,
      },
    ],
    writingPrompt:
      'IELTS Writing Task 2 (150–230 words): Governments should invest more heavily in public transport than in building new roads for private cars. To what extent do you agree or disagree? Support your view with clear arguments and examples.',
    speakingPrompt:
      'IELTS Part 3: Should governments prioritize economic growth or environmental protection when the two seem to conflict?',
  },
]

const CONNECTORS = [
  'because',
  'although',
  'however',
  'therefore',
  'moreover',
  'furthermore',
  'consequently',
  'for example',
  'for instance',
  'whereas',
  'while',
  'instead',
  'meanwhile',
  'firstly',
  'secondly',
  'finally',
  'in addition',
  'nevertheless',
  'despite',
]

function roundHalfBand(val) {
  const clamped = Math.max(2.0, Math.min(9.0, Number(val) || 4.0))
  return Math.round(clamped * 2) / 2
}

export function scoreObjectiveSection(exam, answers = {}) {
  const items = [...(exam?.reading?.questions || []), ...(exam?.grammar || [])]
  let correct = 0
  const breakdown = items.map((q) => {
    const picked = answers[q.id]
    const ok = picked === q.answer
    if (ok) correct += 1
    return { id: q.id, ok, picked, expected: q.answer }
  })
  const pct = items.length ? Math.round((correct / items.length) * 100) : 0
  // Map % to an indicative IELTS Band scale (3.0 -> 8.5)
  const band = roundHalfBand(2.5 + (pct / 100) * 6.0)
  return { correct, total: items.length, pct, band, breakdown }
}

export function countWords(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length
}

/** Deterministic rubric fallback when Ollama is offline or unavailable. */
export function scoreTextHeuristic(text, minWords = 60, maxWords = 180) {
  const raw = String(text || '').trim()
  const words = raw.split(/\s+/).filter(Boolean)
  const wc = words.length
  if (wc < 10) {
    return {
      taskAchievement: 2.5,
      coherence: 2.5,
      lexical: 2.5,
      grammar: 2.5,
      band: 2.5,
      wordCount: wc,
      connectorHits: [],
      summaryEs: `Texto muy breve (${wc} palabras). Intentá llegar al menos a ${minWords} palabras para una evaluación realista.`,
      corrections: [],
      upgradedWriting: '',
      source: 'local',
    }
  }
  const lower = raw.toLowerCase()
  const connectorHits = CONNECTORS.filter((c) => lower.includes(c))
  const uniqueRatio = new Set(words.map((w) => w.toLowerCase().replace(/[^a-z']/g, ''))).size / wc
  const sentences = raw.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean).length
  const lenScore = wc >= minWords && wc <= maxWords * 1.25 ? 6.5 : wc >= minWords * 0.7 ? 5.5 : 4.5
  const cohScore = Math.min(8.0, 4.0 + connectorHits.length * 0.7 + (sentences >= 3 ? 0.5 : 0))
  const lexScore = Math.min(8.0, 4.0 + (uniqueRatio > 0.65 ? 2.0 : uniqueRatio > 0.52 ? 1.2 : 0.6))
  const graScore = Math.min(7.5, 4.5 + (sentences >= 4 ? 1.0 : 0.4) + (connectorHits.length >= 2 ? 0.5 : 0))
  const band = roundHalfBand((lenScore + cohScore + lexScore + graScore) / 4)

  return {
    taskAchievement: roundHalfBand(lenScore),
    coherence: roundHalfBand(cohScore),
    lexical: roundHalfBand(lexScore),
    grammar: roundHalfBand(graScore),
    band,
    wordCount: wc,
    connectorHits,
    summaryEs: `Evaluación automática local (${wc} palabras, ${connectorHits.length} conectores). Conectá Ollama (recomendado: gemma4/gpt-oss) para corrección detallada de gramática y estilo.`,
    corrections: [],
    upgradedWriting: '',
    source: 'local',
  }
}

export function buildIeltsEvalPrompt(exam, writingText, speakingText) {
  const system =
    'You are a strict, fair IELTS Examiner evaluating a Spanish speaker. Return ONLY valid JSON.'
  const user = [
    `Exam stage: ${exam.stage} (Target Band ${exam.targetBand}).`,
    `Writing prompt (${exam.minWords}-${exam.maxWords} words): ${exam.writingPrompt}`,
    `Learner writing:\n${writingText || '(empty)'}`,
    `Speaking prompt: ${exam.speakingPrompt}`,
    `Learner speaking transcript:\n${speakingText || '(empty)'}`,
    `Return STRICT JSON with this exact shape:`,
    `{`,
    `  "taskAchievement": 6.0,`,
    `  "coherence": 6.0,`,
    `  "lexical": 6.0,`,
    `  "grammar": 5.5,`,
    `  "band": 6.0,`,
    `  "summaryEs": "2-3 sentences in neutral Spanish explaining strengths and the #1 priority to gain +0.5 band",`,
    `  "corrections": [{ "original": "...", "better": "...", "whyEs": "..." }],`,
    `  "upgradedWriting": "concise Band +1 rewrite of the learner's writing"`,
    `}`,
    `Use half-band increments (0.5) between 2.0 and 9.0. Maximum 4 corrections.`,
  ].join('\n')
  return { system, messages: [{ role: 'user', content: user }] }
}

export function parseIeltsEvalJson(raw, fallback) {
  const text = String(raw || '').trim()
  const unfenced = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  const candidates = [unfenced]
  const start = unfenced.indexOf('{')
  const end = unfenced.lastIndexOf('}')
  if (start !== -1 && end > start) candidates.push(unfenced.slice(start, end + 1))

  for (const cand of candidates) {
    try {
      const obj = JSON.parse(cand)
      if (!obj || typeof obj !== 'object') continue
      const ta = roundHalfBand(obj.taskAchievement ?? fallback.taskAchievement)
      const co = roundHalfBand(obj.coherence ?? fallback.coherence)
      const lx = roundHalfBand(obj.lexical ?? fallback.lexical)
      const gr = roundHalfBand(obj.grammar ?? fallback.grammar)
      const band = roundHalfBand(obj.band ?? (ta + co + lx + gr) / 4)
      const corrections = Array.isArray(obj.corrections)
        ? obj.corrections
            .filter((c) => c && (c.original || c.better))
            .slice(0, 4)
            .map((c) => ({
              original: String(c.original || '').trim(),
              better: String(c.better || '').trim(),
              whyEs: String(c.whyEs || '').trim(),
            }))
        : []
      return {
        taskAchievement: ta,
        coherence: co,
        lexical: lx,
        grammar: gr,
        band,
        wordCount: fallback.wordCount,
        connectorHits: fallback.connectorHits,
        summaryEs: String(obj.summaryEs || fallback.summaryEs).trim(),
        corrections,
        upgradedWriting: String(obj.upgradedWriting || '').trim(),
        source: 'ollama',
      }
    } catch {
      /* try next candidate */
    }
  }
  return fallback
}

export async function evaluateExamWithOllama(exam, writingText, speakingText, overrideModel = '') {
  const fallback = scoreTextHeuristic(
    `${writingText || ''} ${speakingText || ''}`.trim(),
    exam.minWords,
    exam.maxWords,
  )
  const url = loadOllamaUrl()
  const model = overrideModel || loadOllamaModel() || 'qwen3.5:0.8b'
  try {
    const req = buildIeltsEvalPrompt(exam, writingText, speakingText)
    const raw = await chatOllama({
      baseUrl: url,
      model,
      system: req.system,
      messages: req.messages,
      temperature: 0.25,
      jsonMode: true,
      maxTokens: 700,
    })
    const parsed = parseIeltsEvalJson(raw, fallback)
    return parsed.source === 'ollama' ? { ...parsed, model } : { ...parsed, model: null }
  } catch {
    return { ...fallback, model: null }
  }
}

/**
 * Generates an AI coaching debrief for ANY IELTS mock (including Reading & Listening)
 * telling the learner concretely what to fix next.
 */
export async function evaluateMockCoach({
  category,
  title,
  userResponse = '',
  reference = '',
  questionsContext = '',
  overrideModel = '',
}) {
  const url = loadOllamaUrl()
  const model = overrideModel || loadOllamaModel() || 'qwen3.5:0.8b'
  const fallback = {
    source: 'local',
    model: null,
    summaryEs:
      category === 'listening'
        ? 'Revisá la transcripción completa y subrayá las frases donde perdiste el hilo por velocidad o signpost words (however, actually, instead).'
        : category === 'reading'
          ? 'Compará tus respuestas con la clave oficial y anotá los sinónimos usados entre el texto y la pregunta.'
          : 'Revisá la respuesta modelo y elegí 3 expresiones concretas para llevar a tu Matriz Janulus o SRS.',
    corrections: [],
    nextSteps: [
      'Anotá tus 3 errores principales y pasalos a la cola SRS.',
      'Rehacelo en modo activo (sin mirar la clave) en 48 horas.',
      'Sumá las frases clave a tu matriz para decirlas en voz alta.',
    ],
  }

  try {
    const system =
      'You are an experienced IELTS coach for Spanish speakers. Give concrete, honest, actionable advice in neutral Spanish. Return ONLY valid JSON.'
    const user = [
      `Mock section: ${category.toUpperCase()} — ${title}.`,
      questionsContext ? `Questions / tasks excerpt:\n${String(questionsContext).slice(0, 2400)}` : '',
      `Learner answers/text:\n${String(userResponse || '(no answers typed)').slice(0, 4000)}`,
      `Official key / reference:\n${String(reference || '').slice(0, 6000)}`,
      `Return STRICT JSON:`,
      `{`,
      `  "summaryEs": "2-3 concrete sentences in Spanish diagnosing what went well and the #1 error pattern to fix",`,
      `  "corrections": [{ "original": "mistake or gap", "better": "correct version or strategy", "whyEs": "short explanation in Spanish" }],`,
      `  "nextSteps": ["3 short concrete study actions in Spanish"]`,
      `}`,
      `Maximum 4 corrections and exactly 3 nextSteps.`,
    ].join('\n')

    const raw = await chatOllama({
      baseUrl: url,
      model,
      system,
      messages: [{ role: 'user', content: user }],
      temperature: 0.3,
      jsonMode: true,
      maxTokens: 600,
    })
    const unfenced = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
    const start = unfenced.indexOf('{')
    const end = unfenced.lastIndexOf('}')
    const obj = JSON.parse(start !== -1 && end > start ? unfenced.slice(start, end + 1) : unfenced)
    const corrections = Array.isArray(obj.corrections)
      ? obj.corrections
          .filter((c) => c && (c.original || c.better))
          .slice(0, 4)
          .map((c) => ({
            original: String(c.original || '').trim(),
            better: String(c.better || '').trim(),
            whyEs: String(c.whyEs || '').trim(),
          }))
      : []
    const nextSteps = Array.isArray(obj.nextSteps)
      ? obj.nextSteps.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 3)
      : fallback.nextSteps

    return {
      source: 'ollama',
      model,
      summaryEs: String(obj.summaryEs || fallback.summaryEs).trim(),
      corrections,
      nextSteps: nextSteps.length ? nextSteps : fallback.nextSteps,
    }
  } catch {
    return fallback
  }
}

export function combineBand(objectiveBand, productiveBand) {
  return roundHalfBand(objectiveBand * 0.45 + productiveBand * 0.55)
}

/**
 * Evaluates pass/fail enforcing per-section minimum floor for strict Final exams,
 * preventing a strong Reading from masking a weak Writing/Speaking.
 */
export function evaluateExamPass(exam, objectiveBand, productiveBand) {
  const overallBand = combineBand(objectiveBand, productiveBand)
  const target = Number(exam?.targetBand || 5.0)
  const minFloor = Number(exam?.minSectionBand || 0)
  const minAchieved = Math.min(objectiveBand, productiveBand)
  const meetsOverall = overallBand >= Math.max(3.5, target - 0.5)
  const meetsFloor = minFloor <= 0 || minAchieved >= minFloor
  return {
    overallBand,
    meetsOverall,
    meetsFloor,
    minFloor,
    weakSection: objectiveBand < minFloor ? 'Reading & Grammar' : productiveBand < minFloor ? 'Writing & Speaking' : null,
    passed: meetsOverall && meetsFloor,
  }
}

export function formatTimer(seconds) {
  const s = Math.max(0, Math.floor(seconds))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

export function loadExamHistory() {
  try {
    const raw = localStorage.getItem(EXAMS_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function recordExamResult(prevHistory, examId, result) {
  const prev = prevHistory?.[examId] || { attempts: 0, bestBand: 0, history: [] }
  const nextEntry = {
    ...result,
    at: Date.now(),
  }
  const next = {
    ...(prevHistory || {}),
    [examId]: {
      attempts: (prev.attempts || 0) + 1,
      bestBand: Math.max(prev.bestBand || 0, result.overallBand || 0),
      lastBand: result.overallBand || 0,
      passed: Boolean(prev.passed || result.passed),
      lastAt: nextEntry.at,
      history: [nextEntry, ...(prev.history || [])].slice(0, 10),
    },
  }
  try {
    localStorage.setItem(EXAMS_KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
  return next
}
