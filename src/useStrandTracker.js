import { useCallback, useEffect, useRef, useState } from 'react'
import { hasActiveCapture } from './activeCapture.js'
import { todayKey } from './coach.js'
import {
  addStrandSeconds,
  IDLE_TIMEOUT_MS,
  loadStrandsState,
  resolveActiveStrand,
  saveStrandsState,
} from './strands.js'

const TICK_MS = 5000

function isMediaPlaying() {
  if (hasActiveCapture()) return true
  if (typeof document === 'undefined') return false
  try {
    if (window.speechSynthesis?.speaking) return true
    const mediaEls = document.querySelectorAll('audio, video')
    for (const el of mediaEls) {
      if (!el.paused && !el.ended) return true
    }
  } catch {
    /* ignore */
  }
  return false
}

/**
 * Tracks real active study time per Paul Nation strand.
 * Counts only while the tab is visible and either the learner interacted
 * within IDLE_TIMEOUT_MS or audio/video/speechSynthesis is actively playing.
 */
export function useStrandTracker(context) {
  const [strandsState, setStrandsState] = useState(loadStrandsState)
  const stateRef = useRef(strandsState)
  const activeStrandRef = useRef(resolveActiveStrand(context))
  const lastInteractionRef = useRef(0)
  const lastTickRef = useRef(0)
  const activeStrand = resolveActiveStrand(context)

  useEffect(() => {
    stateRef.current = strandsState
  }, [strandsState])

  const commitSeconds = useCallback((strand, deltaSec) => {
    if (!strand || deltaSec <= 0) return
    const next = addStrandSeconds(stateRef.current, strand, deltaSec, todayKey(), Date.now())
    if (next === stateRef.current) return
    stateRef.current = next
    saveStrandsState(next)
    setStrandsState(next)
  }, [])

  const flushRef = useRef(() => {})

  useEffect(() => {
    if (activeStrandRef.current !== activeStrand) {
      flushRef.current()
      activeStrandRef.current = activeStrand
      lastTickRef.current = Date.now()
    }
  }, [activeStrand])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return
    lastInteractionRef.current = Date.now()
    lastTickRef.current = Date.now()

    const bump = () => {
      lastInteractionRef.current = Date.now()
    }
    const events = ['pointerdown', 'keydown', 'input', 'scroll', 'touchstart', 'click']
    for (const ev of events) {
      window.addEventListener(ev, bump, { passive: true })
    }

    const flush = () => {
      const now = Date.now()
      const elapsedSec = Math.floor((now - lastTickRef.current) / 1000)
      lastTickRef.current = now
      const strand = activeStrandRef.current
      if (!strand || elapsedSec <= 0) return
      if (document.visibilityState !== 'visible') return
      const idleMs = now - lastInteractionRef.current
      if (idleMs > IDLE_TIMEOUT_MS && !isMediaPlaying()) return
      commitSeconds(strand, elapsedSec)
    }
    flushRef.current = flush

    const timer = window.setInterval(flush, TICK_MS)
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
      else {
        lastTickRef.current = Date.now()
        lastInteractionRef.current = Date.now()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('beforeunload', flush)

    return () => {
      flush()
      window.clearInterval(timer)
      for (const ev of events) {
        window.removeEventListener(ev, bump)
      }
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('beforeunload', flush)
    }
  }, [commitSeconds])

  return { strandsState, activeStrand }
}
