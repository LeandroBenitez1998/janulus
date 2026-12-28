import { useCallback, useEffect, useRef, useState } from 'react'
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

  const stop = useCallback(() => {
    const wasListening = listeningRef.current
    listeningRef.current = false
    try {
      recRef.current?.stop()
    } catch {
      /* already stopped */
    }
    setListening(false)
    setInterim('')
    if (wasListening) playWrap()
  }, [])

  useEffect(() => {
    return () => {
      listeningRef.current = false
      try {
        recRef.current?.stop()
      } catch {
        /* ignore */
      }
    }
  }, [])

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
        setError(ev.error === 'not-allowed' ? 'Permiso de micrófono denegado.' : `Mic: ${ev.error}`)
        setListening(false)
      }
      rec.onend = () => {
        const wasListening = listeningRef.current
        listeningRef.current = false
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
    [Recognition, lang, stop],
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
