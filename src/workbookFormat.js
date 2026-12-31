const BLANK_TOKEN_RE = /^_{2,}$/
const BLANK_SPLIT_RE = /(_{2,})/
const DASH_SEP_RE = /\s+[–—−-]\s+/

export function splitPairedAnswer(answer) {
  const parts = String(answer || '')
    .split(DASH_SEP_RE)
    .map((part) => part.trim())
    .filter(Boolean)
  return parts.length > 1 ? parts : null
}

function blankLabel(text) {
  const match = String(text || '').match(/([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+):\s*$/)
  return match ? match[1] : ''
}

/**
 * Si un ítem tiene la misma cantidad de huecos «_____» que de partes en la clave
 * separadas por guion (p. ej. «reads – lee»), devuelve tokens para responder
 * directamente sobre la oración. Si no coincide, devuelve null.
 */
export function getInlineBlanks(item) {
  if (!item?.answer) return null
  const prompt = String(item.prompt || '')
  const rawSegments = prompt.split(BLANK_SPLIT_RE).filter((segment) => segment !== '')
  const blankCount = rawSegments.filter((segment) => BLANK_TOKEN_RE.test(segment)).length
  if (blankCount < 2) return null

  const parts = splitPairedAnswer(item.answer)
  if (!parts || parts.length !== blankCount) return null
  // Claves con etiquetas o viñetas (p. ej. «– Negativa: ... – Interrogativa: ...»)
  // no son respuestas de una sola palabra/frase por hueco.
  if (parts.some((part) => part.includes(':') || /^[–—−-]/.test(part))) return null

  let blankIndex = 0
  let lastText = ''
  const tokens = rawSegments.map((segment) => {
    if (BLANK_TOKEN_RE.test(segment)) {
      const token = { type: 'blank', index: blankIndex, label: blankLabel(lastText) }
      blankIndex += 1
      return token
    }
    lastText = segment
    return { type: 'text', text: segment }
  })
  return { tokens, parts }
}

export function blankKey(id, index) {
  return `${id}::blank${index}`
}

export function joinBlankValues(values) {
  return values
    .map((value) => String(value || '').trim())
    .filter(Boolean)
    .join(' – ')
}
