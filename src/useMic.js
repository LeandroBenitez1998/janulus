import { useCallback, useEffect, useRef, useState } from 'react'
import { beginActiveCapture } from './activeCapture.js'
import { playTally, playWrap } from './sound.js'

/** Browser SpeechRecognition hook (Web Speech API) for speaking practice. */
export function useMic({ lang = 'en-US' } = {}) {
  const Recognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null

  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState(null)
  const recRef = useRef(null)
  const onFinalRef = useRef(null)
  const listeningRef = useRef(false)
  const releaseCaptureRef = useRef(null)

  const releaseCapture = useCallback(() => {
    if (releaseCaptureRef.current) {
      releaseCaptureRef.current()
      releaseCaptureRef.current = null
    }
  }, [])

  const stop = useCallback(() => {
    const wasListening = listeningRef.current
    listeningRef.current = false
    releaseCapture()
    try {
      recRef.current?.stop()
    } catch {
      /* already stopped */
    }
    setListening(false)
    setInterim('')
    if (wasListening) playWrap()
  }, [releaseCapture])

  useEffect(() => {
    return () => {
      listeningRef.current = false
      releaseCapture()
      try {
        recRef.current?.stop()
      } catch {
        /* ignore */
      }
    }
  }, [releaseCapture])

  const start = useCallback(
    (onFinal) => {
      if (!Recognition) {
        setError('Este navegador no soporta dictado por micrófono (usá texto o Chrome/Safari).')
        return
      }
      stop()
      onFinalRef.current = onFinal
      setError(null)
      const rec = new Recognition()
      rec.lang = lang
      rec.continuous = true
      rec.interimResults = true
      rec.onstart = () => {
        listeningRef.current = true
        releaseCapture()
        releaseCaptureRef.current = beginActiveCapture()
        setListening(true)
      }
      rec.onresult = (event) => {
        let finalChunk = ''
        let interimChunk = ''
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || ''
          if (event.results[i].isFinal) finalChunk += `${piece} `
          else interimChunk += piece
        }
        setInterim(interimChunk)
        if (finalChunk.trim()) onFinalRef.current?.(finalChunk.trim())
      }
      rec.onerror = (ev) => {
        listeningRef.current = false
        releaseCapture()
        setError(ev.error === 'not-allowed' ? 'Permiso de micrófono denegado.' : `Mic: ${ev.error}`)
        setListening(false)
      }
      rec.onend = () => {
        const wasListening = listeningRef.current
        listeningRef.current = false
        releaseCapture()
        setListening(false)
        setInterim('')
        if (wasListening) playWrap()
      }
      recRef.current = rec
      try {
        rec.start()
        playTally()
      } catch (err) {
        setError(err?.message || 'No se pudo iniciar el micrófono.')
        setListening(false)
      }
    },
    [Recognition, lang, stop, releaseCapture],
  )

  return {
    supported: Boolean(Recognition),
    listening,
    interim,
    error,
    start,
    stop,
  }
}
