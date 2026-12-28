import { useEffect, useId, useRef, useState } from 'react'
import { formatTimer } from '../exams.js'
import { playNotch, playQuest, playTick } from '../sound.js'

const PRESETS = [5, 15, 25]
const DEFAULT_PRESET_MIN = 15
const MIN_CUSTOM_MIN = 1
const MAX_CUSTOM_MIN = 180

export default function FocusTimerPill({ onComplete }) {
  const popoverId = useId()
  const wrapRef = useRef(null)
  const endAtRef = useRef(null)
  const onCompleteRef = useRef(onComplete)
  const completedRef = useRef(false)

  const [open, setOpen] = useState(false)
  const [presetMin, setPresetMin] = useState(DEFAULT_PRESET_MIN)
  const [customInput, setCustomInput] = useState(String(DEFAULT_PRESET_MIN))
  const [remainingMs, setRemainingMs] = useState(DEFAULT_PRESET_MIN * 60_000)
  const [running, setRunning] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  // Wall-clock tick keeps accuracy across tab switches and browser throttling.
  useEffect(() => {
    if (!running) return undefined
    const tick = () => {
      if (endAtRef.current == null) return
      const next = Math.max(0, endAtRef.current - Date.now())
      if (next === 0) {
        endAtRef.current = null
        setRemainingMs(0)
        setRunning(false)
        setDone(true)
        if (!completedRef.current) {
          completedRef.current = true
          playQuest()
          onCompleteRef.current?.(presetMin)
        }
        return
      }
      setRemainingMs((prev) =>
        Math.ceil(prev / 1000) === Math.ceil(next / 1000) ? prev : next,
      )
    }
    tick()
    const id = window.setInterval(tick, 250)
    return () => window.clearInterval(id)
  }, [running, presetMin])

  // Close popover on outside click or Escape.
  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const totalMs = presetMin * 60_000
  const remainingSec = Math.ceil(remainingMs / 1000)
  const isIdle = !running && !done && remainingMs === totalMs
  const isPaused = !running && !done && remainingMs < totalMs && remainingMs > 0
  const progressPct = Math.min(
    100,
    Math.max(0, ((totalMs - remainingMs) / Math.max(1, totalMs)) * 100),
  )
  const formatted = formatTimer(remainingSec)

  const applyMinutes = (mins) => {
    const safe = Math.min(MAX_CUSTOM_MIN, Math.max(MIN_CUSTOM_MIN, Math.round(mins)))
    endAtRef.current = null
    completedRef.current = false
    setPresetMin(safe)
    setCustomInput(String(safe))
    setRemainingMs(safe * 60_000)
    setRunning(false)
    setDone(false)
    playNotch()
  }

  const handleSelectPreset = (mins) => {
    applyMinutes(mins)
  }

  const handleApplyCustom = (e) => {
    e.preventDefault()
    const parsed = Number(customInput)
    if (!Number.isFinite(parsed) || parsed <= 0) return
    applyMinutes(parsed)
  }

  const handleToggleRun = () => {
    if (running) {
      const next =
        endAtRef.current != null
          ? Math.max(0, endAtRef.current - Date.now())
          : remainingMs
      endAtRef.current = null
      setRemainingMs(next)
      setRunning(false)
      playTick()
      return
    }
    const baseMs = done || remainingMs <= 0 ? totalMs : remainingMs
    completedRef.current = false
    endAtRef.current = Date.now() + baseMs
    setRemainingMs(baseMs)
    setDone(false)
    setRunning(true)
    playTick()
  }

  const handleReset = () => {
    endAtRef.current = null
    completedRef.current = false
    setRunning(false)
    setDone(false)
    setRemainingMs(totalMs)
    playTick()
  }

  const pillClass = [
    'hud-pill',
    'hud-focus',
    running ? 'hud-focus-running' : '',
    isPaused ? 'hud-focus-paused' : '',
    done ? 'hud-focus-done' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const ariaLabel = running
    ? `Temporizador de foco activo: ${formatted} restantes`
    : done
      ? 'Bloque de foco terminado'
      : isPaused
        ? `Temporizador de foco en pausa: ${formatted} restantes`
        : 'Abrir temporizador de foco'

  return (
    <div className="hud-focus-wrap" ref={wrapRef}>
      <button
        type="button"
        className={pillClass}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={ariaLabel}
        title={
          running
            ? `Foco activo (${presetMin} min)`
            : done
              ? '¡Bloque listo!'
              : isPaused
                ? 'Foco en pausa'
                : 'Temporizador de foco (5 / 15 / 25 min)'
        }
      >
        {done ? (
          <>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
            <span>Listo</span>
          </>
        ) : running || isPaused ? (
          <>
            <span className="hud-focus-dot" aria-hidden="true" />
            <span className="mono hud-focus-time">{formatted}</span>
          </>
        ) : (
          <>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="13" r="8" />
              <path d="M12 9v4l2.5 1.5" />
              <path d="M9 2h6" />
            </svg>
            <span>Foco</span>
          </>
        )}
      </button>

      {open && (
        <div
          id={popoverId}
          className="focus-popover"
          role="dialog"
          aria-label="Temporizador de foco"
        >
          <div className="focus-popover-head">
            <span className="focus-popover-title">Bloque de foco</span>
            <span className="mono focus-popover-clock">{formatted}</span>
          </div>

          <div className="focus-presets" role="group" aria-label="Duración">
            {PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                className={`focus-preset ${presetMin === mins ? 'focus-preset-active' : ''}`}
                aria-pressed={presetMin === mins}
                onClick={() => handleSelectPreset(mins)}
              >
                {mins} min
              </button>
            ))}
          </div>

          <form className="focus-custom-row" onSubmit={handleApplyCustom}>
            <label className="focus-custom-lbl" htmlFor={`${popoverId}-custom`}>
              Minutos
            </label>
            <input
              id={`${popoverId}-custom`}
              type="number"
              min={MIN_CUSTOM_MIN}
              max={MAX_CUSTOM_MIN}
              inputMode="numeric"
              className="focus-custom-input mono"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              aria-label="Minutos personalizados"
            />
            <button type="submit" className="focus-custom-btn">
              Fijar
            </button>
          </form>

          <div className="focus-actions">
            <button
              type="button"
              className="btn btn-primary focus-btn-main"
              onClick={handleToggleRun}
            >
              {running ? 'Pausar' : done ? 'Repetir' : isPaused ? 'Seguir' : 'Iniciar'}
            </button>
            <button
              type="button"
              className="btn btn-ghost focus-btn-reset"
              onClick={handleReset}
              disabled={isIdle}
            >
              Reiniciar
            </button>
          </div>

          {done && (
            <p className="focus-done-note" role="status" aria-live="polite">
              ¡Bloque listo! Descansá 2–5 min.
            </p>
          )}

          <div className="focus-progress-track" aria-hidden="true">
            <div
              className={`focus-progress-fill ${done ? 'focus-progress-done' : ''}`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
