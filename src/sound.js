/**
 * Zero-dependency Web Audio synthesizer with warm marimba/kalimba chimes.
 * Lazy-initializes AudioContext after the first user interaction.
 */

let ctx = null
let enabled = true

export function setSoundEnabled(value) {
  enabled = Boolean(value)
}

export function isSoundEnabled() {
  return enabled
}

function getCtx() {
  if (!enabled || typeof window === 'undefined') return null
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  if (!ctx) ctx = new AC()
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
  return ctx
}

function semitoneRatio(steps) {
  return Math.pow(2, steps / 12)
}

function playTone(audio, { freq, start = 0, duration = 0.22, gain = 0.14, type = 'triangle' }) {
  const t0 = audio.currentTime + start
  const osc = audio.createOscillator()
  const sub = audio.createOscillator()
  const env = audio.createGain()
  const filter = audio.createBiquadFilter()

  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(Math.min(4800, freq * 4.5), t0)

  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  sub.type = 'sine'
  sub.frequency.setValueAtTime(freq * 2, t0)

  const subGain = audio.createGain()
  subGain.gain.setValueAtTime(0.22, t0)

  env.gain.setValueAtTime(0.0001, t0)
  env.gain.exponentialRampToValueAtTime(gain, t0 + 0.009)
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)

  osc.connect(filter)
  sub.connect(subGain)
  subGain.connect(filter)
  filter.connect(env)
  env.connect(audio.destination)

  osc.start(t0)
  sub.start(t0)
  osc.stop(t0 + duration + 0.03)
  sub.stop(t0 + duration + 0.03)
}

export function playTick() {
  const audio = getCtx()
  if (!audio) return
  playTone(audio, { freq: 620, duration: 0.06, gain: 0.06, type: 'sine' })
}

export function playCorrect(combo = 1) {
  const audio = getCtx()
  if (!audio) return
  const shift = semitoneRatio(Math.min(9, Math.max(0, combo - 1)) * 0.5)
  playTone(audio, { freq: 523.25 * shift, start: 0, duration: 0.17, gain: 0.12 })
  playTone(audio, { freq: 659.25 * shift, start: 0.075, duration: 0.24, gain: 0.13 })
}

export function playEasy(combo = 1) {
  const audio = getCtx()
  if (!audio) return
  const shift = semitoneRatio(Math.min(9, Math.max(0, combo - 1)) * 0.5)
  playTone(audio, { freq: 523.25 * shift, start: 0, duration: 0.15, gain: 0.11 })
  playTone(audio, { freq: 659.25 * shift, start: 0.06, duration: 0.18, gain: 0.12 })
  playTone(audio, { freq: 783.99 * shift, start: 0.12, duration: 0.3, gain: 0.14 })
}

export function playWrong() {
  const audio = getCtx()
  if (!audio) return
  playTone(audio, { freq: 220, start: 0, duration: 0.16, gain: 0.1, type: 'triangle' })
  playTone(audio, { freq: 185, start: 0.1, duration: 0.22, gain: 0.09, type: 'sine' })
}

export function playCombo() {
  const audio = getCtx()
  if (!audio) return
  const notes = [523.25, 659.25, 783.99, 1046.5]
  notes.forEach((f, i) => {
    playTone(audio, { freq: f, start: i * 0.065, duration: 0.26, gain: 0.11 })
  })
}

export function playQuest() {
  const audio = getCtx()
  if (!audio) return
  const notes = [587.33, 739.99, 880, 1174.66]
  notes.forEach((f, i) => {
    playTone(audio, { freq: f, start: i * 0.075, duration: 0.32, gain: 0.12 })
  })
}

export function playCelebration() {
  const audio = getCtx()
  if (!audio) return
  const notes = [523.25, 659.25, 783.99, 987.77, 1046.5]
  notes.forEach((f, i) => {
    playTone(audio, { freq: f, start: i * 0.07, duration: i === notes.length - 1 ? 0.55 : 0.28, gain: 0.13 })
  })
}
