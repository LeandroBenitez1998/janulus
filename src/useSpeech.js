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
  const seqRef = useRef(0)
  const pauseTimerRef = useRef(null)

  const clearScheduled = useCallback(() => {
    seqRef.current += 1
    if (pauseTimerRef.current != null) {
      window.clearTimeout(pauseTimerRef.current)
      pauseTimerRef.current = null
    }
  }, [])

  useEffect(() => () => clearScheduled(), [clearScheduled])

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

  const pickVoiceAndLang = useCallback(
    (opts = {}) => {
      if (opts.lang && String(opts.lang).toLowerCase().startsWith('es')) {
        const esVoices = rawVoices.filter((v) => /^es[-_]/i.test(v.lang))
        const chosen =
          esVoices.find(
            (v) =>
              /es[-_](AR|MX|US)/i.test(v.lang) &&
              !/novelty|zarvox|bells|bubbles|cellos|trinoids|whisper|boing/i.test(v.name),
          ) ||
          esVoices[0] ||
          null
        return { chosen, lang: chosen?.lang || opts.lang }
      }
      const chosen = opts.voiceURI
        ? voices.find((v) => v.voiceURI === opts.voiceURI) || activeVoice
        : activeVoice
      return { chosen, lang: chosen?.lang || 'en-US' }
    },
    [rawVoices, voices, activeVoice],
  )

  const speak = useCallback(
    (text, opts = {}) => {
      if (!synth || !text) return
      clearScheduled()
      synth.cancel()
      playRoll()
      const u = new SpeechSynthesisUtterance(text)
      const { chosen, lang } = pickVoiceAndLang(opts)
      u.lang = lang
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
    [synth, clearScheduled, pickVoiceAndLang, rate],
  )

  /** Speaks one word at a time with explicit pauses so macOS voices stay intelligible. */
  const speakSlowWords = useCallback(
    (text, opts = {}) => {
      if (!synth || !text) return
      const words = String(text)
        .trim()
        .split(/\s+/)
        .filter((w) => /[A-Za-z0-9ÁÉÍÓÚáéíóúñÑ]/.test(w))
      if (!words.length) return

      clearScheduled()
      const runId = seqRef.current
      synth.cancel()
      playRoll()

      const { chosen, lang } = pickVoiceAndLang(opts)
      const wordRate = Math.min(opts.rate ?? rate, 0.72)
      const gapMs = opts.gapMs ?? 380
      speakingRef.current = true
      setSpeaking(true)

      const speakNext = (index) => {
        if (runId !== seqRef.current) return
        if (index >= words.length) {
          speakingRef.current = false
          setSpeaking(false)
          opts.onEnd?.()
          return
        }
        const u = new SpeechSynthesisUtterance(words[index])
        u.lang = lang
        if (chosen) u.voice = chosen
        u.rate = wordRate
        u.onend = () => {
          if (runId !== seqRef.current) return
          if (index + 1 >= words.length) {
            speakingRef.current = false
            setSpeaking(false)
            opts.onEnd?.()
            return
          }
          pauseTimerRef.current = window.setTimeout(() => speakNext(index + 1), gapMs)
        }
        u.onerror = () => {
          if (runId !== seqRef.current) return
          speakingRef.current = false
          setSpeaking(false)
          opts.onError?.()
        }
        synth.speak(u)
      }

      speakNext(0)
    },
    [synth, clearScheduled, pickVoiceAndLang, rate],
  )

  /** Speaks several short utterances in order, pausing briefly between them. */
  const speakSequence = useCallback(
    (parts, opts = {}) => {
      if (!synth) return
      const list = (Array.isArray(parts) ? parts : [parts])
        .map((part) => String(part ?? '').trim())
        .filter(Boolean)
      if (!list.length) return

      clearScheduled()
      const runId = seqRef.current
      synth.cancel()
      playRoll()

      const { chosen, lang } = pickVoiceAndLang(opts)
      const pieceRate = opts.rate ?? rate
      const gapMs = opts.gapMs ?? 240
      speakingRef.current = true
      setSpeaking(true)

      const speakNext = (index) => {
        if (runId !== seqRef.current) return
        if (index >= list.length) {
          speakingRef.current = false
          setSpeaking(false)
          opts.onEnd?.()
          return
        }
        const u = new SpeechSynthesisUtterance(list[index])
        u.lang = lang
        if (chosen) u.voice = chosen
        u.rate = pieceRate
        u.onend = () => {
          if (runId !== seqRef.current) return
          if (index + 1 >= list.length) {
            speakingRef.current = false
            setSpeaking(false)
            opts.onEnd?.()
            return
          }
          pauseTimerRef.current = window.setTimeout(() => speakNext(index + 1), gapMs)
        }
        u.onerror = () => {
          if (runId !== seqRef.current) return
          speakingRef.current = false
          setSpeaking(false)
          opts.onError?.()
        }
        synth.speak(u)
      }

      speakNext(0)
    },
    [synth, clearScheduled, pickVoiceAndLang, rate],
  )

  const stop = useCallback(() => {
    clearScheduled()
    if (speakingRef.current) playHold()
    synth?.cancel()
    speakingRef.current = false
    setSpeaking(false)
  }, [synth, clearScheduled])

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
    speakSlowWords,
    speakSequence,
    stop,
    speaking,
  }
}
