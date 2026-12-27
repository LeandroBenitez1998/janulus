import { useMemo } from 'react'
import { formatIeltsText } from '../ieltsFormat.js'

export default function IeltsFormattedDoc({ text, mode = 'doc', scrollable = false }) {
  const blocks = useMemo(() => formatIeltsText(text, mode), [text, mode])

  if (!blocks.length) return null

  return (
    <div className={`ielts-doc ${scrollable ? 'ielts-doc-scroll' : ''}`}>
      {blocks.map((b, i) => {
        if (b.type === 'heading') {
          return <h4 className="ielts-doc-h" key={i}>{b.text}</h4>
        }
        if (b.type === 'question') {
          return (
            <div className="ielts-doc-q" key={i}>
              <span className="ielts-q-num mono">{b.num}</span>
              <span>{b.text}</span>
            </div>
          )
        }
        if (b.type === 'option') {
          return (
            <div className="ielts-doc-opt" key={i}>
              <span className="mono ielts-opt-letter">{b.letter}</span>
              <span>{b.text}</span>
            </div>
          )
        }
        if (b.type === 'bullet') {
          return <p className="ielts-doc-bullet" key={i}>• {b.text}</p>
        }
        if (b.type === 'speaker') {
          return (
            <div className="ielts-speaker-row" key={i}>
              <span className="ielts-speaker-tag mono">{b.speaker}</span>
              <p>{b.text}</p>
            </div>
          )
        }
        if (b.type === 'answer') {
          return (
            <div className="ielts-ans-row" key={i}>
              <span className="ielts-q-num mono">{b.num}</span>
              <div className="ielts-ans-body">
                <strong className="ielts-ans-key">{b.key}</strong>
                {b.note && <span className="muted small"> {b.note}</span>}
              </div>
            </div>
          )
        }
        return <p className="ielts-doc-p" key={i}>{b.text}</p>
      })}
    </div>
  )
}
