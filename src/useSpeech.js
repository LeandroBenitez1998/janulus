import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { playHold, playRoll } from './sound.js'
import { filterNaturalVoices, pickBestVoice } from './voices.js'

const VOICE_KEY = 'janulus.voice.v1'
const RATE_KEY = 'janulus.rate.v1'

/** Voz del navegador (Web Speech API) filtrando voces robóticas/novedosas de macOS. */
export function useSpeech() {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null
  const [rawVoices, setRawVoices] = useState([])
  const [savedURI, setSavedURI] = useState(() => {
    try {
      return localStorage.getItem(VOICE_KEY) || ''
    } catch {
      return ''
    }
  })
  const [rate, setRate] = useState(() => {
    try {
      return Number(localStorage.getItem(RATE_KEY)) || 0.92
    } catch {
      return 0.92
    }
  })
  const [speaking, setSpeaking] = useState(false)
  const speakingRef = useRef(false)

  useEffect(() => {
    if (!synth) return
    const load = () => setRawVoices(synth.getVoices())
    load()
    synth.addEventListener?.('voiceschanged', load)
    return () => synth.removeEventListener?.('voiceschanged', load)
  }, [synth])

  const voices = useMemo(() => filterNaturalVoices(rawVoices), [rawVoices])
  const activeVoice = useMemo(() => pickBestVoice(rawVoices, savedURI), [rawVoices, savedURI])
  const voiceURI = activeVoice?.voiceURI || ''

  const speak = useCallback(
    (text, opts = {}) => {
      if (!synth || !text) return
      synth.cancel()
      playRoll()
      const u = new SpeechSynthesisUtterance(text)
      let chosen = null
      if (opts.lang && String(opts.lang).toLowerCase().startsWith('es')) {
        const esVoices = rawVoices.filter((v) => /^es[-_]/i.test(v.lang))
        chosen =
          esVoices.find((v) => /es[-_](AR|MX|US)/i.test(v.lang) && !/novelty|zarvox|bells|bubbles|cellos|trinoids|whisper|boing/i.test(v.name)) ||
          esVoices[0] ||
          null
        u.lang = chosen?.lang || opts.lang
      } else {
        chosen = opts.voiceURI
          ? voices.find((v) => v.voiceURI === opts.voiceURI) || activeVoice
          : activeVoice
        u.lang = chosen?.lang || 'en-US'
      }
      if (chosen) u.voice = chosen
      u.rate = opts.rate ?? rate
      u.onstart = () => {
        speakingRef.current = true
        setSpeaking(true)
      }
      u.onend = () => {
        speakingRef.current = false
        setSpeaking(false)
        opts.onEnd?.()
      }
      u.onerror = () => {
        speakingRef.current = false
        setSpeaking(false)
        opts.onError?.()
      }
      synth.speak(u)
    },
    [synth, rawVoices, voices, activeVoice, rate],
  )

  const stop = useCallback(() => {
    if (speakingRef.current) playHold()
    synth?.cancel()
    speakingRef.current = false
    setSpeaking(false)
  }, [synth])

  const chooseVoice = useCallback((uri) => {
    setSavedURI(uri)
    try {
      localStorage.setItem(VOICE_KEY, uri)
    } catch {
      /* sin almacenamiento */
    }
  }, [])

  const changeRate = useCallback((value) => {
    setRate(value)
    try {
      localStorage.setItem(RATE_KEY, String(value))
    } catch {
      /* sin almacenamiento */
    }
  }, [])

  return {
    supported: Boolean(synth),
    voices,
    voiceURI,
    activeVoiceName: activeVoice?.name || '',
    chooseVoice,
    rate,
    changeRate,
    speak,
    stop,
    speaking,
  }
}
