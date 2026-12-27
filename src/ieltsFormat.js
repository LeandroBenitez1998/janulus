/**
 * Turns raw extracted IELTSforFREE PDF text into structured editorial blocks
 * so passages, questions, scripts, and answer keys read like a printed booklet
 * instead of a raw <pre> dump.
 */

const HEADING_RE =
  /^(?:PASSAGE\s+\d+|SECTION\s+\d+|PART\s+\d+|TASK\s+\d+|Reading Passage \d+|Questions\s+\d+\s*[-–to]+\s*\d+|The questions|MODEL ANSWERS|ANSWERS|TRANSCRIPT|Part \d+:.*|Task \d+:.*|[A-Z][A-Z0-9\s,'\-:()]{6,70})$/

const SPEAKER_RE = /^([A-Z][a-zA-Z]{1,18}(?:\s+\d{1,2})?)\s{1,}(.+)$/
const KNOWN_SPEAKERS = new Set([
  'Man', 'Woman', 'Narrator', 'Interviewer', 'Candidate', 'Student', 'Lecturer',
  'Tutor', 'Guide', 'Agent', 'Receptionist', 'Officer', 'Manager', 'Doctor',
  'Speaker', 'Host', 'Guest', 'Caller', 'Customer', 'Assistant', 'Mark', 'Anna',
  'Sarah', 'John', 'David', 'Emma', 'Claire', 'Tom', 'Peter', 'Lisa', 'Sam',
])

const ANSWER_LINE_RE = /^(\d{1,2}(?:\s+and\s+\d{1,2})?)\s+([^\n.]{1,36}?)\.\s*(.+)$/

export function formatIeltsText(raw = '', mode = 'doc') {
  const lines = String(raw || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  const blocks = []
  let para = []

  const flushPara = () => {
    if (!para.length) return
    blocks.push({ type: 'para', text: para.join(' ') })
    para = []
  }

  for (const line of lines) {
    if (mode === 'answers') {
      const ma = line.match(ANSWER_LINE_RE)
      if (ma && ma[2].split(/\s+/).length <= 5) {
        flushPara()
        blocks.push({
          type: 'answer',
          num: ma[1],
          key: ma[2].trim(),
          note: ma[3].trim(),
        })
        continue
      }
      if (blocks.length && blocks[blocks.length - 1].type === 'answer' && !/^\d{1,2}\s/.test(line)) {
        blocks[blocks.length - 1].note = `${blocks[blocks.length - 1].note} ${line}`.trim()
        continue
      }
    }

    if (mode === 'transcript') {
      const ms = line.match(SPEAKER_RE)
      if (ms && KNOWN_SPEAKERS.has(ms[1].split(' ')[0])) {
        flushPara()
        blocks.push({ type: 'speaker', speaker: ms[1], text: ms[2].trim() })
        continue
      }
      const colonSpeaker = line.match(/^([A-Z][a-zA-Z ]{1,20}):\s+(.+)$/)
      if (colonSpeaker && KNOWN_SPEAKERS.has(colonSpeaker[1].split(' ')[0])) {
        flushPara()
        blocks.push({ type: 'speaker', speaker: colonSpeaker[1], text: colonSpeaker[2].trim() })
        continue
      }
    }

    if (HEADING_RE.test(line) && line.length < 95) {
      flushPara()
      blocks.push({ type: 'heading', text: line })
      continue
    }

    const qMatch = line.match(/^(\d{1,2})\s+(.+)$/)
    if (qMatch && (line.includes('___') || line.endsWith('?') || line.length < 130)) {
      flushPara()
      blocks.push({ type: 'question', num: qMatch[1], text: qMatch[2] })
      continue
    }

    if (/^[A-H]\s{1,}\S/.test(line) && line.length < 110) {
      flushPara()
      blocks.push({ type: 'option', letter: line[0], text: line.slice(1).trim() })
      continue
    }

    if (/^[•\-*]\s+/.test(line)) {
      flushPara()
      blocks.push({ type: 'bullet', text: line.replace(/^[•\-*]\s+/, '') })
      continue
    }

    para.push(line)
    if (para.join(' ').length > 420 && /[.!?]["”']?$/.test(line)) {
      flushPara()
    }
  }
  flushPara()
  return blocks
}
