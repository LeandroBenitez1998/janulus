import { useEffect, useRef, useState } from 'react'
import {
  countWords,
  evaluateExamWithOllama,
  evaluateMockCoach,
  formatTimer,
} from '../exams.js'
import { saveOllamaModel } from '../ollama.js'
import { useMic } from '../useMic.js'
import ExamAiCoachCard from './ExamAiCoachCard.jsx'
import IeltsFormattedDoc from './IeltsFormattedDoc.jsx'

export default function IeltsMockRunner({
  test,
  category,
  models = [],
  currentModel = 'qwen3.5:0.8b',
  speech,
  onSaveErrorSrs,
  onClose,
  onCompleted,
}) {
  const [timeLeft, setTimeLeft] = useState((test.durationMin || 30) * 60)
  const [passageIdx, setPassageIdx] = useState(0)
  const [submitted, setSubmitted] = useState(false)
  const [singlePlay, setSinglePlay] = useState(true)
  const [audioPlayed, setAudioPlayed] = useState(false)
  const [audioError, setAudioError] = useState(false)
  const [userAnswers, setUserAnswers] = useState('')
  const [writing1, setWriting1] = useState('')
  const [writing2, setWriting2] = useState('')
  const [speakingNotes, setSpeakingNotes] = useState('')
  const [aiEval, setAiEval] = useState(null)
  const [evaluating, setEvaluating] = useState(false)
  const audioRef = useRef(null)
  const submitDoneRef = useRef(false)
  const mic = useMic({ lang: 'en-US' })

  const isEmptySubmission = () => {
    if (category === 'writing') return countWords(`${writing1} ${writing2}`) === 0
    if (category === 'speaking') return countWords(speakingNotes) === 0
    return !userAnswers.trim()
  }

  const buildCompactKey = () => {
    if (Array.isArray(test.answers) && test.answers.length > 0) {
      return test.answers.map((a) => `${a.num}. ${a.answer}`).join(' | ')
    }
    return test.answersRaw || test.transcript?.slice(0, 2000) || ''
  }

  const runAiEvaluation = async (overrideModel = '') => {
    if (isEmptySubmission()) {
      const emptyFeedback = {
        source: 'local',
        model: null,
        band: null,
        summaryEs: 'No ingresaste respuestas ni texto para evaluar. Completá el simulacro antes de pedir devolución o puntaje.',
        corrections: [],
        nextSteps: [
          'Respondé las preguntas o redactá tu respuesta antes de entregar.',
          'Revisá la clave oficial o los modelos solo después de intentar.',
          'Usá el temporizador real para entrenar presión de examen.',
        ],
      }
      setAiEval(emptyFeedback)
      return emptyFeedback
    }
    setEvaluating(true)
    if (overrideModel) saveOllamaModel(overrideModel)
    let res
    if (category === 'writing' || category === 'speaking') {
      const evalExam = {
        stage: 'IELTS',
        targetBand: 6.5,
        minWords: category === 'writing' ? 400 : 60,
        maxWords: category === 'writing' ? 600 : 250,
        writingPrompt: [test.task1, test.task2].filter(Boolean).join('\n\n') || test.title,
        speakingPrompt: [test.part1, test.part2, test.part3].filter(Boolean).join('\n\n') || test.title,
      }
      res = await evaluateExamWithOllama(
        evalExam,
        category === 'writing'
          ? `[TASK 1]\n${writing1}\n\n[TASK 2]\n${writing2}`.trim()
          : '',
        category === 'speaking' ? speakingNotes : '',
        overrideModel,
      )
    } else {
      const qCtx =
        category === 'listening'
          ? (test.questionsText || '').slice(0, 2400)
          : (test.passages || []).join('\n\n').slice(0, 2400)
      res = await evaluateMockCoach({
        category,
        title: test.title,
        userResponse: userAnswers,
        questionsContext: qCtx,
        reference: buildCompactKey(),
        overrideModel,
      })
    }
    setAiEval(res)
    setEvaluating(false)
    return res
  }

  const handlePlayOnce = () => {
    const el = audioRef.current
    if (!el) return
    if (singlePlay && audioPlayed) return
    el.play().catch(() => setAudioError(true))
    setAudioPlayed(true)
  }

  const handleSubmit = async () => {
    if (submitDoneRef.current) return
    submitDoneRef.current = true
    mic.stop()
    setSubmitted(true)
    const empty = isEmptySubmission()
    const res = await runAiEvaluation()
    onCompleted?.({
      band: empty ? null : (res?.band ?? null),
      empty,
      title: test.title,
    })
  }

  const handleSubmitRef = useRef(handleSubmit)
  useEffect(() => {
    handleSubmitRef.current = handleSubmit
  })

  useEffect(() => {
    if (submitted) return
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer)
          handleSubmitRef.current()
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [submitted])

  const lowTime = timeLeft <= 180
  const criticalTime = timeLeft <= 60
  const skillClass = `mock-skill-${category}`

  return (
    <section className={`exams-view ${skillClass}`}>
      <div className={`exam-timer-bar card ${criticalTime ? 'timer-crit' : lowTime ? 'timer-warn' : ''}`}>
        <div>
          <span className="mono muted small">
            SIMULACRO OFICIAL · {category.toUpperCase()}
            {test.module === 'general' ? ' · GENERAL TRAINING' : test.module === 'academic' ? ' · ACADEMIC' : ''}
          </span>
          <h3>{test.title}</h3>
        </div>
        <div className="exam-timer-right">
          <span className="exam-clock mono">{formatTimer(timeLeft)}</span>
          <button type="button" className="btn btn-ghost btn-small" onClick={onClose}>
            Salir
          </button>
        </div>
      </div>

      {category === 'listening' && (
        <article className="card exam-paper exam-section">
          <div className="panel-head">
            <div>
              <span className="mono muted small">CUADERNILLO · LISTENING</span>
              <h3>Audio nativo (MP3) + hoja de preguntas</h3>
            </div>
            <label className="third-check speak-toggle small">
              <input
                type="checkbox"
                checked={singlePlay}
                onChange={(e) => setSinglePlay(e.target.checked)}
                disabled={submitted}
              />
              Modo real (1 sola pasada)
            </label>
          </div>
          {test.audioUrl && !audioError ? (
            <div className="mock-audio-box">
              {singlePlay && !submitted ? (
                <div className="actions-row">
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    onClick={handlePlayOnce}
                    disabled={audioPlayed}
                  >
                    {audioPlayed ? 'Reproduciendo (sin pausa en examen real)' : '▶ Iniciar audio (1 sola pasada)'}
                  </button>
                  <audio
                    ref={audioRef}
                    src={test.audioUrl}
                    preload="none"
                    onError={() => setAudioError(true)}
                  />
                </div>
              ) : (
                <audio
                  ref={audioRef}
                  src={test.audioUrl}
                  controls
                  preload="none"
                  className="mock-audio-el"
                  onError={() => setAudioError(true)}
                />
              )}
              <a href={test.audioUrl} target="_blank" rel="noreferrer" className="link-btn small">
                Abrir MP3 en nueva pestaña ↗
              </a>
            </div>
          ) : (
            <p className="science-tip-box science-tip-warn">
              No se pudo cargar el MP3 remoto. Al entregar vas a ver la transcripción completa para practicar lectura/shadowing.
            </p>
          )}
          <IeltsFormattedDoc text={test.questionsText} mode="doc" scrollable />
          {!submitted && (
            <div className="answer-sheet-box">
              <span className="mono muted small">TU HOJA DE RESPUESTAS (1–40)</span>
              <textarea
                className="input wb-textarea"
                rows={4}
                value={userAnswers}
                onChange={(e) => setUserAnswers(e.target.value)}
                placeholder="Ej: 1. October 15, 2. B, 3. True…"
              />
            </div>
          )}
        </article>
      )}

      {category === 'reading' && (
        <article className="card exam-paper exam-section">
          <div className="panel-head">
            <div>
              <span className="mono muted small">CUADERNILLO · READING</span>
              <h3>Textos y preguntas</h3>
            </div>
            <div className="filters">
              {(test.passages || []).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`pill ${passageIdx === idx ? 'pill-active' : ''}`}
                  onClick={() => setPassageIdx(idx)}
                >
                  Passage {idx + 1}
                </button>
              ))}
            </div>
          </div>
          <IeltsFormattedDoc text={test.passages?.[passageIdx] || ''} mode="doc" scrollable />
          {!submitted && (
            <div className="answer-sheet-box">
              <span className="mono muted small">TU HOJA DE RESPUESTAS (1–40)</span>
              <textarea
                className="input wb-textarea"
                rows={4}
                value={userAnswers}
                onChange={(e) => setUserAnswers(e.target.value)}
                placeholder="Ej: 1. FALSE, 2. TRUE, 3. NOT GIVEN…"
              />
            </div>
          )}
        </article>
      )}

      {category === 'writing' && (
        <div className="wb-list">
          <article className="card exam-paper exam-section">
            <div className="panel-head">
              <div>
                <span className="mono muted small">WRITING · TASK 1</span>
                <h3>Mínimo 150 palabras</h3>
              </div>
              <span className={`badge ${countWords(writing1) >= 150 ? 'status-known' : ''}`}>
                {countWords(writing1)} / 150+ pal.
              </span>
            </div>
            {test.requiresVisual && (
              <p className="science-tip-box science-tip-warn">
                Aviso honesto: el PDF fuente de este Task 1 menciona un gráfico o tabla que no viene embebido como imagen. Podés practicar la estructura (overview + comparaciones) o enfocarte en el Task 2.
              </p>
            )}
            <IeltsFormattedDoc text={test.task1} mode="doc" />
            <textarea
              className="input wb-textarea exam-writing-area"
              rows={7}
              value={writing1}
              onChange={(e) => setWriting1(e.target.value)}
              placeholder="Redactá tu Task 1 cuidando resumen general (overview), precisión y conectores…"
            />
          </article>
          <article className="card exam-paper exam-section">
            <div className="panel-head">
              <div>
                <span className="mono muted small">WRITING · TASK 2</span>
                <h3>Mínimo 250 palabras</h3>
              </div>
              <span className={`badge ${countWords(writing2) >= 250 ? 'status-known' : ''}`}>
                {countWords(writing2)} / 250+ pal.
              </span>
            </div>
            <IeltsFormattedDoc text={test.task2} mode="doc" />
            <textarea
              className="input wb-textarea exam-writing-area"
              rows={10}
              value={writing2}
              onChange={(e) => setWriting2(e.target.value)}
              placeholder="Estructurá introducción, 2 párrafos de desarrollo con ejemplos y conclusión clara…"
            />
          </article>
        </div>
      )}

      {category === 'speaking' && (
        <div className="wb-list">
          {['part1', 'part2', 'part3'].map((pk) =>
            test[pk] ? (
              <article className="card exam-paper exam-section" key={pk}>
                <div className="panel-head">
                  <h3>{pk.replace('part', 'Part ')}</h3>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => speech.speak(test[pk].slice(0, 260))}
                  >
                    Escuchar consigna
                  </button>
                </div>
                <IeltsFormattedDoc text={test[pk]} mode="doc" />
              </article>
            ) : null,
          )}
          <article className="card exam-paper exam-section">
            <div className="actions-row">
              {mic.supported && (
                <button
                  type="button"
                  className={`btn btn-ghost btn-small ${mic.listening ? 'btn-mic-on' : ''}`}
                  onClick={() =>
                    mic.listening
                      ? mic.stop()
                      : mic.start((chunk) => setSpeakingNotes((p) => `${p} ${chunk}`.trim()))
                  }
                >
                  {mic.listening ? '● Grabando… (detener)' : 'Grabar con Mic'}
                </button>
              )}
              <span className="muted mono small">{countWords(speakingNotes)} palabras</span>
            </div>
            <textarea
              className="input wb-textarea exam-writing-area"
              rows={5}
              value={speakingNotes}
              onChange={(e) => setSpeakingNotes(e.target.value)}
              placeholder="Tu transcripción (o notas) para recibir devolución concreta de IA…"
            />
          </article>
        </div>
      )}

      {!submitted ? (
        <div className="exam-submit-bar card">
          <span className="muted small">
            Al entregar vas a recibir <strong>devolución de IA</strong> + clave oficial y {category === 'listening' ? 'transcripción completa' : 'modelos'}.
          </span>
          <button type="button" className="btn btn-primary" onClick={handleSubmit}>
            Entregar y evaluar con IA
          </button>
        </div>
      ) : (
        <div className="wb-list">
          <ExamAiCoachCard
            feedback={aiEval}
            models={models}
            currentModel={currentModel}
            evaluating={evaluating}
            speech={speech}
            onReevaluate={runAiEvaluation}
            onSaveErrorSrs={onSaveErrorSrs}
          />

          {(test.answersRaw || test.models) && (
            <article className="card exam-paper exam-section">
              <h3>{test.answersRaw ? 'Clave oficial y explicaciones' : 'Respuestas modelo'}</h3>
              <IeltsFormattedDoc
                text={test.answersRaw || test.models}
                mode={test.answersRaw ? 'answers' : 'doc'}
                scrollable
              />
            </article>
          )}
          {test.transcript && (
            <article className="card exam-paper exam-section">
              <h3>Transcripción completa del audio</h3>
              <IeltsFormattedDoc text={test.transcript} mode="transcript" scrollable />
            </article>
          )}
          <div className="actions-row">
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Volver a Exámenes
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
