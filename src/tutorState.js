export function deriveTutorState({ micListening, busy, speaking, feedback, lastError }) {
  if (micListening) return 'listening'
  if (busy) return 'thinking'
  if (speaking) return 'speaking'
  if (feedback && !lastError) {
    const errCount = (feedback.topErrors?.length || 0) + (feedback.spanishCalques?.length || 0)
    return errCount > 0 ? 'correcting' : 'celebrating'
  }
  return 'idle'
}
