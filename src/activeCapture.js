/**
 * Tiny ref-counted registry of active microphone / MediaRecorder captures so
 * the Paul Nation strand tracker keeps counting during uninterrupted speaking.
 */

let activeCaptures = 0

export function beginActiveCapture() {
  activeCaptures += 1
  let closed = false
  return () => {
    if (closed) return
    closed = true
    activeCaptures = Math.max(0, activeCaptures - 1)
  }
}

export function hasActiveCapture() {
  return activeCaptures > 0
}
