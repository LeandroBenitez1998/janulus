/**
 * Converts raw PDF-extracted Spanish grammar text into clean, scannable editorial blocks:
 *   - { type: 'subheading', text }
 *   - { type: 'rule', num, text, examples }
 *   - { type: 'note', text }
 *   - { type: 'paragraph', text }
 */

const SUBHEAD_RE = /^[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9\s/(),–-]{2,48}:?$/
const RULE_RE = /^(\d{1,2})\s*([.\-)])\s*(.+)$/
const NOTE_START_RE = /^(Ahora bien|Sin embargo|En cambio|Ojo|Nota|Atención|Importante|También es|No obstante)\b/i
const EXAMPLE_SPLIT_RE = /\b(Por ejemplo\s*:|Por ej\.\s*:|Ejs?\.\s*:|Ej\.\s*)/i

function joinWrapped(lines) {
  let out = ''
  for (const raw of lines) {
    const s = raw.trim()
    if (!s) continue
    if (!out) {
      out = s
    } else if (out.endsWith('-') && /^[a-záéíóúñ]/.test(s)) {
      out = out.slice(0, -1) + s
    } else {
      out = `${out} ${s}`
    }
  }
  return out
    .replace(/\s+/g, ' ')
    .replace(/\bPor ejemplo:(\S)/gi, 'Por ejemplo: $1')
    .replace(/\bEj\.:(\S)/gi, 'Ej.: $1')
    .trim()
}

function splitExamples(text) {
  const m = text.match(EXAMPLE_SPLIT_RE)
  if (!m || m.index == null) return { body: text, examples: '' }
  const body = text.slice(0, m.index).trim()
  const rest = text.slice(m.index + m[0].length).trim()
  if (!body || !rest) return { body: text, examples: '' }
  return { body, examples: rest }
}

function isLikelySubheading(line) {
  const s = line.trim()
  if (!s || s.length > 52) return false
  if (/^\d/.test(s)) return false
  if (!SUBHEAD_RE.test(s)) return false
  const letters = s.replace(/[^A-ZÁÉÍÓÚÑ]/g, '')
  return letters.length >= 4
}

export function formatGrammarBody(rawBody) {
  const lines = String(rawBody || '').replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let buffer = []
  let currentRule = null

  const flushBuffer = () => {
    if (!buffer.length) return
    const text = joinWrapped(buffer)
    buffer = []
    if (!text) return

    if (currentRule) {
      if (!currentRule.text) {
        currentRule.text = text
      } else {
        currentRule.extra.push(text)
      }
      return
    }

    const { body, examples } = splitExamples(text)
    if (NOTE_START_RE.test(text)) {
      blocks.push({ type: 'note', text: body, examples })
    } else {
      blocks.push({ type: 'paragraph', text: body, examples })
    }
  }

  const flushRule = () => {
    flushBuffer()
    if (!currentRule) return
    const fullBody = [currentRule.text, ...currentRule.extra].filter(Boolean).join(' ')
    const { body, examples } = splitExamples(currentRule.text)
    const extraNotes = currentRule.extra.map((t) => splitExamples(t))
    blocks.push({
      type: 'rule',
      num: currentRule.num,
      text: body || fullBody,
      examples,
      notes: extraNotes,
    })
    currentRule = null
  }

  for (const rawLine of lines) {
    const s = rawLine.trim()
    if (!s) {
      if (currentRule) {
        flushRule()
      } else {
        flushBuffer()
      }
      continue
    }

    if (isLikelySubheading(s)) {
      flushRule()
      blocks.push({ type: 'subheading', text: s.replace(/:$/, '') })
      continue
    }

    const mRule = s.match(RULE_RE)
    if (mRule) {
      flushRule()
      currentRule = {
        num: mRule[1],
        text: '',
        extra: [],
      }
      buffer.push(mRule[3])
      continue
    }

    // Break an "Ahora bien, ..." or "Sin embargo, ..." continuation out of a long rule
    if (currentRule && NOTE_START_RE.test(s) && buffer.length > 0) {
      const doneText = joinWrapped(buffer)
      buffer = []
      if (!currentRule.text) currentRule.text = doneText
      else currentRule.extra.push(doneText)
      buffer.push(s)
      continue
    }

    // Keep short table-like lines separated when they contain double spaces or arrow/colon pairs
    if (/\s{2,}/.test(rawLine) && buffer.length > 0) {
      flushBuffer()
    }

    buffer.push(s)
  }

  flushRule()
  return blocks
}
