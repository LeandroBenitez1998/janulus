import { useCallback, useEffect, useRef, useState } from 'react'
import { diffDictation } from './listening.js'
import {
  loadAutoReviewEnabled,
  recordErrors,
  requestAutoMistakeReview,
  saveAutoReviewEnabled,
} from './ollama.js'

const normalize = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Automatic, non-blocking mistake reviewer grounded in the Blood WASM diff
 * and explained by local Ollama.
 * Strictly honest: voice shadowing passes speech-to-text transcripts, not raw audio.
 */
export function useAutoCoach({ activeLevel = '' } = {}) {
  const [enabled, setEnabled] = useState(() => loadAutoReviewEnabled())
  const [status, setStatus] = useState('idle') // idle | loading | ready | offline
  const [review, setReview] = useState(null)
  const [visible, setVisible] = useState(false)

  const reqIdRef = useRef(0)
  const lastKeyRef = useRef('')
  const timerRef = useRef(null)

  useEffect(
    () => () => {
      if (timerRef.current != null) window.clearTimeout(timerRef.current)
    },
    [],
  )

  const toggleEnabled = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev
      saveAutoReviewEnabled(next)
      if (!next) {
        reqIdRef.current += 1
        if (timerRef.current != null) window.clearTimeout(timerRef.current)
        setVisible(false)
        setStatus('idle')
      }
      return next
    })
  }, [])

  const dismiss = useCallback(() => {
    reqIdRef.current += 1
    if (timerRef.current != null) window.clearTimeout(timerRef.current)
    setVisible(false)
  }, [])

  const reportMistake = useCallback(
    ({ expected, heard, source = 'practica', level = '' } = {}) => {
      const exp = String(expected || '').trim()
      const hrd = String(heard || '').trim()
      if (!exp || !hrd) return
      if (normalize(exp) === normalize(hrd)) return

      const dedupeKey = `${source}::${normalize(exp)}::${normalize(hrd)}`
      if (dedupeKey === lastKeyRef.current) return
      lastKeyRef.current = dedupeKey

      const diff = diffDictation(hrd, exp)
      if (diff.exact) return

      const missing = (diff.missed || []).filter(Boolean)
      const extra = (diff.tokens || [])
        .filter((t) => t?.status === 'extra' && t?.word)
        .map((t) => t.word)
      const lvl = level || activeLevel

      // Always persist the real mistake even when automatic AI review is paused.
      if (!enabled) {
        const parts = []
        if (missing.length) parts.push(`Faltó: ${missing.join(', ')}.`)
        if (extra.length) parts.push(`Sobró: ${extra.join(', ')}.`)
        recordErrors(
          [
            {
              heard: hrd,
              better: exp,
              whyEs: parts.join(' ') || 'Revisar diferencia (Auto IA pausada).',
            },
          ],
          lvl,
          source,
        )
        return
      }
      const reqId = (reqIdRef.current += 1)
      if (timerRef.current != null) window.clearTimeout(timerRef.current)

      setReview({
        expected: exp,
        heard: hrd,
        source,
        level: lvl,
        accuracy: diff.accuracy,
        missing,
        extra,
        whyEs: '',
        tipEs: '',
        better: exp,
      })
      setStatus('loading')
      setVisible(true)

      timerRef.current = window.setTimeout(async () => {
        try {
          const res = await requestAutoMistakeReview({
            expected: exp,
            heard: hrd,
            source,
            level: lvl,
            missing,
            extra,
          })
          if (reqId !== reqIdRef.current) return

          if (!res.ok) {
            recordErrors(
              [
                {
                  heard: hrd,
                  better: exp,
                  whyEs: res.offline
                    ? 'Guardado sin análisis IA (Ollama offline).'
                    : 'No se pudo obtener explicación automática.',
                },
              ],
              lvl,
              source,
            )
            setStatus('offline')
            return
          }

          recordErrors(
            [
              {
                heard: hrd,
                better: exp,
                whyEs: [res.whyEs, res.tipEs].filter(Boolean).join(' '),
              },
            ],
            lvl,
            source,
          )
          setReview({
            expected: exp,
            heard: hrd,
            source,
            level: lvl,
            accuracy: diff.accuracy,
            missing,
            extra,
            model: res.model || '',
            whyEs: res.whyEs,
            tipEs: res.tipEs,
            better: exp,
          })
          setStatus('ready')
        } catch {
          if (reqId !== reqIdRef.current) return
          recordErrors(
            [{ heard: hrd, better: exp, whyEs: 'Guardado sin análisis IA (error de red).' }],
            lvl,
            source,
          )
          setStatus('offline')
        }
      }, 220)
    },
    [enabled, activeLevel],
  )

  return {
    enabled,
    status,
    review,
    visible,
    toggleEnabled,
    dismiss,
    reportMistake,
  }
}
