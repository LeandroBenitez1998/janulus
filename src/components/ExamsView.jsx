import { useCallback, useEffect, useRef, useState } from 'react'
import { loadIeltsTests } from '../content.js'
import {
  countWords,
  evaluateExamPass,
  evaluateExamWithOllama,
  formatTimer,
  loadExamHistory,
  recordExamResult,
  scoreObjectiveSection,
  STAGE_EXAMS,
} from '../exams.js'
import { checkOllama, loadOllamaModel, loadOllamaUrl, pickDefaultModel, saveOllamaModel } from '../ollama.js'
import { useMic } from '../useMic.js'
import ExamAiCoachCard from './ExamAiCoachCard.jsx'
import IeltsMockRunner from './IeltsMockRunner.jsx'

const EXAM_TABS = [
  { id: 'all', label: 'Etapas (Parciales + Finales)' },
  { id: 'mocks', label: 'Simulacros IELTSforFREE (18)' },
]

const STAGES_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1']
const STAGE_LABELS = {
  A1: 'Etapa A1 · Fundamentos',
  A2: 'Etapa A2 · Fluidez diaria',
  B1: 'Etapa B1 · IELTS Base (Band 6)',
  B2: 'Etapa B2 · Intermedio Alto (Band 6.5–7)',
  C1: 'Etapa C1 · Avanzado (Band 7.5+)',
}

export default function ExamsView({ speech, onExamCompleted, onSaveErrorSrs, onActivityChange }) {
  const [history, setHistory] = useState(loadExamHistory)
  const [viewTab, setViewTab] = useState('all')
  const [moduleTrack, setModuleTrack] = useState('academic')
  const [ieltsTests, setIeltsTests] = useState(null)
  const [activeMock, setActiveMock] = useState(null)
  const [activeExamId, setActiveExamId] = useState(null)
  const [timeLeft, setTimeLeft] = useState(0)
  const [answers, setAnswers] = useState({})
  const [writing, setWriting] = useState('')
  const [speaking, setSpeaking] = useState('')
  const [evaluating, setEvaluating] = useState(false)
  const [result, setResult] = useState(null)
  const [ollamaInfo, setOllamaInfo] = useState({ online: false, models: [], model: loadOllamaModel() || 'qwen3.5:0.8b' })
  const submittingRef = useRef(false)
  const mic = useMic({ lang: 'en-US' })

  const activeExam = STAGE_EXAMS.find((e) => e.id === activeExamId) || null

  useEffect(() => {
    if (activeMock) onActivityChange?.(activeMock.category)
    else if (activeExam && !result) onActivityChange?.('stage')
    else onActivityChange?.(null)
  }, [activeMock, activeExam, result, onActivityChange])

  useEffect(() => {
    return () => onActivityChange?.(null)
  }, [onActivityChange])

  useEffect(() => {
    let alive = true
    checkOllama(loadOllamaUrl()).then((res) => {
      if (!alive) return
      const chosen = res.ok ? pickDefaultModel(res.models, loadOllamaModel()) : loadOllamaModel() || 'qwen3.5:0.8b'
      setOllamaInfo({ online: res.ok, models: res.models || [], model: chosen })
    })
    loadIeltsTests()
      .then((data) => {
        if (alive) setIeltsTests(data)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  const submitExam = useCallback(async (timedOut = false, overrideModel = '') => {
    if (!activeExam || submittingRef.current) return
    submittingRef.current = true
    mic.stop()
    setEvaluating(true)
    if (overrideModel) {
      saveOllamaModel(overrideModel)
      setOllamaInfo((prev) => ({ ...prev, model: overrideModel }))
    }

    const obj = scoreObjectiveSection(activeExam, answers)
    const prod = await evaluateExamWithOllama(activeExam, writing, speaking, overrideModel)
    const passInfo = evaluateExamPass(activeExam, obj.band, prod.band)
    const timeUsedSec = Math.max(0, activeExam.durationSec - timeLeft)

    const fullResult = {
      examId: activeExam.id,
      stage: activeExam.stage,
      targetBand: activeExam.targetBand,
      timedOut,
      timeUsedSec,
      objective: obj,
      productive: prod,
      overallBand: passInfo.overallBand,
      passed: passInfo.passed,
      meetsFloor: passInfo.meetsFloor,
      minFloor: passInfo.minFloor,
      weakSection: passInfo.weakSection,
      writing,
      speaking,
    }

    const updatedHistory = recordExamResult(history, activeExam.id, fullResult)
    setHistory(updatedHistory)
    setResult(fullResult)
    setEvaluating(false)
    submittingRef.current = false
    if (!overrideModel) onExamCompleted?.(fullResult)
  }, [activeExam, answers, history, mic, onExamCompleted, speaking, timeLeft, writing])

  const reevaluateStage = async (model) => {
    if (!activeExam || !result) return
    setEvaluating(true)
    saveOllamaModel(model)
    setOllamaInfo((prev) => ({ ...prev, model }))
    const prod = await evaluateExamWithOllama(activeExam, result.writing, result.speaking, model)
    const passInfo = evaluateExamPass(activeExam, result.objective.band, prod.band)
    const nextResult = {
      ...result,
      productive: prod,
      overallBand: passInfo.overallBand,
      passed: passInfo.passed,
      meetsFloor: passInfo.meetsFloor,
      weakSection: passInfo.weakSection,
    }
    const updatedHistory = recordExamResult(history, activeExam.id, nextResult)
    setHistory(updatedHistory)
    setResult(nextResult)
    setEvaluating(false)
  }

  useEffect(() => {
    if (!activeExam || result || evaluating) return
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer)
          submitExam(true)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [activeExam, evaluating, result, submitExam])

  const startExam = (exam) => {
    mic.stop()
    submittingRef.current = false
    setActiveExamId(exam.id)
    setTimeLeft(exam.durationSec)
    setAnswers({})
    setWriting('')
    setSpeaking('')
    setResult(null)
  }

  const exitExam = () => {
    mic.stop()
    setActiveExamId(null)
    setResult(null)
    setEvaluating(false)
  }

  const changeModel = (m) => {
    saveOllamaModel(m)
    setOllamaInfo((prev) => ({ ...prev, model: m }))
  }

  const isSmallModel = /0\.8b|1b|1\.5b/i.test(ollamaInfo.model || '')
  const writingWords = countWords(writing)

  if (activeMock) {
    return (
      <IeltsMockRunner
        test={activeMock.test}
        category={activeMock.category}
        models={ollamaInfo.models}
        currentModel={ollamaInfo.model}
        speech={speech}
        onSaveErrorSrs={onSaveErrorSrs}
        onClose={() => setActiveMock(null)}
        onCompleted={(info) => {
          const hasBand = typeof info.band === 'number'
          const mockPassed = Boolean(!info.empty && hasBand && info.band >= 6.0)
          if (!info.empty) {
            const mockResult = {
              examId: activeMock.test.id,
              stage: 'IELTS',
              category: activeMock.category,
              overallBand: hasBand ? info.band : null,
              passed: mockPassed,
            }
            const updatedHistory = recordExamResult(history, activeMock.test.id, mockResult)
            setHistory(updatedHistory)
          }
          onExamCompleted?.({
            stage: 'IELTS',
            category: activeMock.category,
            overallBand: hasBand ? info.band : null,
            passed: mockPassed,
            empty: Boolean(info.empty),
          })
        }}
      />
    )
  }

  if (activeExam && !result) {
    const lowTime = timeLeft <= 120
    const criticalTime = timeLeft <= 45
    return (
      <section className="exams-view">
        <div className={`exam-timer-bar card ${criticalTime ? 'timer-crit' : lowTime ? 'timer-warn' : ''}`}>
          <div>
            <span className="mono muted small">{activeExam.stage} · OBJETIVO BAND {activeExam.targetBand.toFixed(1)}</span>
            <h3>{activeExam.title}</h3>
          </div>
          <div className="exam-timer-right">
            <span className="exam-clock mono" aria-live="off">
              {formatTimer(timeLeft)}
            </span>
            <button type="button" className="btn btn-ghost btn-small" onClick={exitExam} disabled={evaluating}>
              Salir
            </button>
          </div>
        </div>

        <article className="card panel-card exam-section">
          <span className="mono muted small">SECCIÓN 1 · READING (T/F/NG &amp; COMPRENSIÓN)</span>
          <h3>{activeExam.reading.title}</h3>
          <p className="exam-passage">{activeExam.reading.passage}</p>
          <div className="exam-q-list">
            {activeExam.reading.questions.map((q, idx) => (
              <div className="exam-q-card" key={q.id}>
                <p className="exam-q-prompt"><strong>{idx + 1}.</strong> {q.prompt}</p>
                <div className="exam-opts">
                  {q.options.map((opt, oi) => (
                    <button
                      key={opt}
                      type="button"
                      className={`pill ${answers[q.id] === oi ? 'pill-active' : ''}`}
                      onClick={() => setAnswers((p) => ({ ...p, [q.id]: oi }))}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="card panel-card exam-section">
          <span className="mono muted small">SECCIÓN 2 · USE OF ENGLISH / GRAMMAR</span>
          <div className="exam-q-list">
            {activeExam.grammar.map((q, idx) => (
              <div className="exam-q-card" key={q.id}>
                <p className="exam-q-prompt"><strong>{idx + 1}.</strong> {q.prompt}</p>
                <div className="exam-opts">
                  {q.options.map((opt, oi) => (
                    <button
                      key={opt}
                      type="button"
                      className={`pill ${answers[q.id] === oi ? 'pill-active' : ''}`}
                      onClick={() => setAnswers((p) => ({ ...p, [q.id]: oi }))}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="card panel-card exam-section">
          <div className="panel-head">
            <span className="mono muted small">SECCIÓN 3 · WRITING</span>
            <span className={`badge ${writingWords >= activeExam.minWords ? 'status-known' : ''}`}>
              {writingWords} / {activeExam.minWords}–{activeExam.maxWords} palabras
            </span>
          </div>
          <p className="small"><strong>Consigna:</strong> {activeExam.writingPrompt}</p>
          <textarea
            className="input wb-textarea"
            rows={6}
            value={writing}
            onChange={(e) => setWriting(e.target.value)}
            placeholder="Escribí tu respuesta en inglés acá… cuidá estructura, conectores y precisión."
          />
        </article>

        <article className="card panel-card exam-section">
          <div className="panel-head">
            <span className="mono muted small">SECCIÓN 4 · SPEAKING</span>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => speech.speak(activeExam.speakingPrompt)}
            >
              Escuchar pregunta
            </button>
          </div>
          <p className="small"><strong>{activeExam.speakingPrompt}</strong></p>
          <div className="actions-row">
            {mic.supported && (
              <button
                type="button"
                className={`btn btn-ghost btn-small ${mic.listening ? 'btn-mic-on' : ''}`}
                onClick={() =>
                  mic.listening
                    ? mic.stop()
                    : mic.start((chunk) => setSpeaking((prev) => `${prev} ${chunk}`.trim()))
                }
              >
                {mic.listening ? '● Grabando… (detener)' : 'Grabar con Mic'}
              </button>
            )}
            <span className="muted mono small">{countWords(speaking)} palabras</span>
          </div>
          {mic.interim && <p className="muted small">Escuchado: «{mic.interim}»</p>}
          {mic.error && <p className="accent-gold small">{mic.error}</p>}
          <textarea
            className="input wb-textarea"
            rows={3}
            value={speaking}
            onChange={(e) => setSpeaking(e.target.value)}
            placeholder="Tu transcripción (o escribí lo que responderías en voz alta)…"
          />
        </article>

        <div className="exam-submit-bar card">
          <span className="muted small">
            {ollamaInfo.online
              ? `Examinador IA listo (${ollamaInfo.model})`
              : 'Ollama apagado: se evaluará con rúbrica automática local.'}
          </span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => submitExam(false)}
            disabled={evaluating}
          >
            {evaluating ? 'Evaluando examen IELTS…' : 'Entregar y evaluar'}
          </button>
        </div>
      </section>
    )
  }

  if (activeExam && result) {
    const rubric = [
      { label: 'Task Achievement', score: result.productive.taskAchievement },
      { label: 'Coherence & Cohesion', score: result.productive.coherence },
      { label: 'Lexical Resource', score: result.productive.lexical },
      { label: 'Grammar Range & Accuracy', score: result.productive.grammar },
    ]
    return (
      <section className="exams-view">
        <div className="card exam-result-hero">
          <div className={`celebration-seal exam-band-seal ${result.passed ? 'band-pass' : 'band-retry'}`}>
            {result.overallBand.toFixed(1)}
          </div>
          <div className="exam-result-meta">
            <span className="mono muted small">
              {result.timedOut ? 'TIEMPO AGOTADO · AUTO-ENTREGADO' : `COMPLETADO EN ${formatTimer(result.timeUsedSec)}`}
            </span>
            <h2>
              {result.passed ? '¡Etapa aprobada!' : 'Buen intento — seguí reforzando'} · Band {result.overallBand.toFixed(1)}
            </h2>
            <p className="muted small">
              Objetivo de esta etapa: Band {result.targetBand.toFixed(1)} · Reading &amp; Grammar: {result.objective.correct}/{result.objective.total} ({result.objective.pct}% · Band {result.objective.band.toFixed(1)}) · Evaluador: {result.productive.source === 'ollama' ? `IA (${result.productive.model})` : 'Rúbrica local'}
            </p>
            {result.minFloor > 0 && !result.meetsFloor && (
              <p className="science-tip-box science-tip-warn">
                <strong>Mínimo por sección no alcanzado:</strong> en los Finales necesitás al menos Band {result.minFloor.toFixed(1)} en cada bloque. Reforzá <strong>{result.weakSection}</strong>.
              </p>
            )}
          </div>
        </div>

        <div className="card panel-card exam-section">
          <h3>Rúbrica IELTS estimada (Writing &amp; Speaking)</h3>
          <div className="exam-rubric-grid">
            {rubric.map((r) => (
              <div className="strand-row" key={r.label}>
                <div className="strand-head">
                  <strong>{r.label}</strong>
                  <span className="mono small">{r.score.toFixed(1)} / 9</span>
                </div>
                <div className="progress-track">
                  <div
                    className={`progress-fill ${r.score >= 6.5 ? 'combo-fill-goal' : r.score >= 5 ? 'combo-fill-mid' : 'combo-fill-low'}`}
                    style={{ width: `${Math.round((r.score / 9) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <p className="small">{result.productive.summaryEs}</p>
        </div>

        <ExamAiCoachCard
          feedback={result.productive}
          models={ollamaInfo.models}
          currentModel={ollamaInfo.model}
          evaluating={evaluating}
          speech={speech}
          onReevaluate={reevaluateStage}
          onSaveErrorSrs={onSaveErrorSrs}
        />

        <div className="actions-row">
          <button type="button" className="btn btn-primary" onClick={() => startExam(activeExam)}>
            Reintentar examen
          </button>
          <button type="button" className="btn btn-ghost" onClick={exitExam}>
            Volver a todos los exámenes
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="exams-view">
      <div className="card docs-hero">
        <div className="coach-eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          <span className="mono">EVALUACIONES · FORMATO IELTS</span>
        </div>
        <h2>Exámenes cronometrados por etapa</h2>
        <p className="muted">
          Al cerrar cada etapa ponés a prueba Reading (T/F/NG), Grammar, Writing y Speaking bajo reloj real. Al entregar, se evalúa con la rúbrica oficial IELTS (4 criterios) usando tu IA local.
        </p>
        <div className="ollama-inline-row">
          <span className={`status-chip ${ollamaInfo.online ? 'status-known' : 'status-learning'}`}>
            {ollamaInfo.online ? `IA conectada: ${ollamaInfo.model}` : 'IA offline (usa rúbrica local)'}
          </span>
          {ollamaInfo.online && ollamaInfo.models.length > 0 && (
            <select
              className="input ollama-select"
              value={ollamaInfo.model}
              onChange={(e) => changeModel(e.target.value)}
              aria-label="Modelo examinador"
            >
              {ollamaInfo.models.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          )}
        </div>
        {ollamaInfo.online && isSmallModel && (
          <p className="science-tip-box science-tip-warn">
            <strong>Aviso honesto:</strong> estás usando <code>{ollamaInfo.model}</code>. Sirve para una orientación rápida, pero para una corrección IELTS confiable elegí un modelo más grande (ej. <code>gemma4:31b-cloud</code> o <code>gpt-oss:20b</code>).
          </p>
        )}
      </div>

      <div className="study-topbar">
        <div className="filters" role="group" aria-label="Tipo de evaluación">
          {EXAM_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`pill ${viewTab === t.id ? 'pill-active' : ''}`}
              onClick={() => setViewTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        {viewTab === 'mocks' && (
          <div className="filters" role="group" aria-label="Rama IELTS">
            <button
              type="button"
              className={`pill ${moduleTrack === 'academic' ? 'pill-active' : ''}`}
              onClick={() => setModuleTrack('academic')}
            >
              Academic
            </button>
            <button
              type="button"
              className={`pill ${moduleTrack === 'general' ? 'pill-active' : ''}`}
              onClick={() => setModuleTrack('general')}
            >
              General Training
            </button>
          </div>
        )}
      </div>

      {viewTab === 'all' ? (
        <div className="stage-groups">
          {STAGES_ORDER.map((stageKey) => {
            const list = STAGE_EXAMS.filter((e) => e.stage === stageKey)
            if (!list.length) return null
            return (
              <div className="stage-group" key={stageKey}>
                <div className="stage-group-head">
                  <h3>{STAGE_LABELS[stageKey]}</h3>
                  <span className="mono muted small">{list.length} evaluación{list.length === 1 ? '' : 'es'}</span>
                </div>
                <div className="exams-grid">
                  {list.map((exam) => {
                    const rec = history?.[exam.id]
                    const isFinal = exam.kind === 'final'
                    return (
                      <article
                        className={`card exam-card ${isFinal ? 'exam-card-final' : 'exam-card-partial'}`}
                        key={exam.id}
                      >
                        <div className="panel-head">
                          <div className="review-meta-row">
                            <span className={`exam-kind-tag ${isFinal ? 'kind-final' : 'kind-partial'}`}>
                              {isFinal ? 'FINAL ESTRICTO' : 'PARCIAL'}
                            </span>
                            <span className="mono muted small">
                              {Math.round(exam.durationSec / 60)} min · Band {exam.targetBand.toFixed(1)}
                            </span>
                          </div>
                          {rec?.bestBand > 0 && (
                            <span className={`status-chip ${rec.passed ? 'status-known' : 'status-learning'}`}>
                              Mejor {rec.bestBand.toFixed(1)}
                            </span>
                          )}
                        </div>
                        <h4>{exam.title}</h4>
                        <p className="muted small">{exam.subtitle}</p>
                        <div className="exam-card-meta mono small">
                          <span>R:{exam.reading.questions.length}</span>
                          <span>G:{exam.grammar.length}</span>
                          <span>W:{exam.minWords}+w</span>
                          <span>S:Mic</span>
                        </div>
                        <button
                          type="button"
                          className={`btn btn-small ${isFinal ? 'btn-exam-final' : 'btn-primary'}`}
                          onClick={() => startExam(exam)}
                        >
                          {rec?.attempts ? 'Rendir de nuevo →' : isFinal ? 'Rendir Final →' : 'Iniciar parcial →'}
                        </button>
                      </article>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      ) : !ieltsTests ? (
        <div className="card panel-card"><p className="muted small">Cargando los 18 simulacros IELTSforFREE…</p></div>
      ) : (
        <div className="stage-groups">
          {[
            { cat: 'listening', accent: 'green', label: 'Listening · Audio nativo MP3', desc: '30 min · 40 preguntas · modo 1 sola pasada + transcripción al final.', items: ieltsTests.listening },
            {
              cat: 'reading',
              accent: 'sky',
              label: `Reading · ${moduleTrack === 'academic' ? 'Academic' : 'General Training'}`,
              desc: '60 min · 3 pasajes reales · clave oficial con explicaciones.',
              items: moduleTrack === 'academic' ? ieltsTests.readingAcademic : ieltsTests.readingGeneral,
            },
            {
              cat: 'writing',
              accent: 'amber',
              label: `Writing · ${moduleTrack === 'academic' ? 'Academic' : 'General Training'}`,
              desc: '60 min · Task 1 + Task 2 · evaluación IA con rúbrica de 4 criterios.',
              items: moduleTrack === 'academic' ? ieltsTests.writingAcademic : ieltsTests.writingGeneral,
            },
            { cat: 'speaking', accent: 'violet', label: 'Speaking · Part 1, 2 y 3', desc: '14 min · grabación con Mic + modelos + devolución IA.', items: ieltsTests.speaking },
          ].map((group) => (
            <div className="stage-group" key={group.cat}>
              <div className="stage-group-head">
                <div>
                  <h3>{group.label}</h3>
                  <p className="muted small">{group.desc}</p>
                </div>
                <span className="badge">{group.items?.length || 0}</span>
              </div>
              <div className="exams-grid exams-grid-3">
                {(group.items || []).map((t, idx) => (
                  <article className={`card exam-card exam-mock-card mock-accent-${group.accent}`} key={t.id}>
                    <div className="panel-head">
                      <span className="mono mock-num">TEST 0{idx + 1}</span>
                      <span className="mono muted small">
                        {t.durationMin} min{t.audioUrl ? ' · MP3' : ''}
                      </span>
                    </div>
                    <h4>{t.title}</h4>
                    <button
                      type="button"
                      className="btn btn-primary btn-small"
                      onClick={() => setActiveMock({ test: t, category: group.cat })}
                    >
                      Abrir simulacro →
                    </button>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
