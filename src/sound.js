/**
 * Sound effects from React Bits Sound Lab (https://reactbits.dev/tools/sound-lab).
 * The runtime renders each recipe with an OfflineAudioContext and caches the buffer,
 * so there are no audio files to ship and no external dependencies beyond React Bits' runtime.
 */

import { playSound, preloadSound, setSoundMuted } from './sounds/react-bits-sound.js'
import { RECIPES } from './sounds/recipes.js'

let enabled = true
let warmed = false

const CORE_SOUNDS = [
  'pebble',
  'felt',
  'tab',
  'notch',
  'advance',
  'fill',
  'bloom',
  'crest',
  'shrug',
  'glimmer',
  'breeze',
  'sweep',
  'tally',
  'wrap',
  'roll',
  'hold',
]

export function setSoundEnabled(value) {
  enabled = Boolean(value)
  setSoundMuted(!enabled)
}

export function isSoundEnabled() {
  return enabled
}

function play(name) {
  if (!enabled || typeof window === 'undefined') return
  const recipe = RECIPES[name]
  if (!recipe) return
  playSound(recipe).catch(() => {})
  warmUp()
}

function warmUp() {
  if (warmed || typeof window === 'undefined') return
  warmed = true
  const preload = () => {
    for (const name of CORE_SOUNDS) {
      const recipe = RECIPES[name]
      if (!recipe) continue
      try {
        preloadSound(recipe)
      } catch {
        /* audio unavailable */
      }
    }
  }
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(preload, { timeout: 1500 })
  } else {
    window.setTimeout(preload, 250)
  }
}

// Tap
export function playTick() {
  play('pebble')
}

export function playFelt() {
  play('felt')
}

// Select / Navigate
export function playNotch() {
  play('notch')
}

export function playTab() {
  play('tab')
}

export function playAdvance() {
  play('advance')
}

// Type
export function playFill() {
  play('fill')
}

export function playErase() {
  play('erase')
}

// Feedback
export function playCorrect(combo = 1) {
  void combo
  play('bloom')
}

export function playEasy(combo = 1) {
  void combo
  play('crest')
}

export function playWrong() {
  play('shrug')
}

export function playShake() {
  play('shake')
}

// Notify / Progress / Delight
export function playCombo() {
  play('glimmer')
}

export function playUpgrade() {
  play('upgrade')
}

export function playQuest() {
  play('summit')
}

export function playTreasure() {
  play('treasure')
}

export function playCelebration() {
  play('confetti')
}

export function playStreak() {
  play('streak')
}

export function playPulse() {
  play('pulse')
}

export function playOrbit() {
  play('orbit')
}

// Motion
export function playBreeze() {
  play('breeze')
}

export function playSweep() {
  play('sweep')
}

// Media
export function playTally() {
  play('tally')
}

export function playWrap() {
  play('wrap')
}

export function playRoll() {
  play('roll')
}

export function playHold() {
  play('hold')
}

// Toggle
export function playClasp() {
  play('clasp')
}

export function playUnclasp() {
  play('unclasp')
}
