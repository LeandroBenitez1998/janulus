import { useEffect, useRef } from 'react'

const CONFETTI_COLORS = ['#b83d22', '#145b7a', '#1c6b4b', '#d99a26', '#1a1613', '#faf6ef']

function ConfettiCanvas({ burstKey }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    if (!burstKey) return
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) return

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = window.innerWidth
    const h = window.innerHeight
    canvas.width = w * dpr
    canvas.height = h * dpr
    canvas.style.width = `${w}px`
    canvas.style.height = `${h}px`
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const particles = Array.from({ length: 76 }, () => {
      const angle = (Math.random() * Math.PI * 0.9) - Math.PI * 0.95
      const speed = 7 + Math.random() * 11
      return {
        x: w * (0.28 + Math.random() * 0.44),
        y: h * 0.36,
        vx: Math.cos(angle) * speed * (Math.random() < 0.5 ? -1 : 1) * 0.85,
        vy: Math.sin(angle) * speed - Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.28,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        life: 1,
      }
    })

    let raf = 0
    const tick = () => {
      ctx.clearRect(0, 0, w, h)
      let alive = 0
      for (const p of particles) {
        p.x += p.vx
        p.y += p.vy
        p.vy += 0.36
        p.vx *= 0.992
        p.rot += p.vRot
        p.life -= 0.011
        if (p.life <= 0 || p.y > h + 40) continue
        alive += 1
        ctx.save()
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life))
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.fillStyle = p.color
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
        ctx.restore()
      }
      if (alive > 0) raf = requestAnimationFrame(tick)
      else ctx.clearRect(0, 0, w, h)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [burstKey])

  return <canvas ref={canvasRef} className="confetti-canvas" aria-hidden="true" />
}

export default function CelebrationLayer({
  confettiKey,
  pops,
  modal,
  onCloseModal,
}) {
  useEffect(() => {
    if (!modal) return
    const onKey = (ev) => {
      if (ev.key === 'Escape' || ev.key === 'Enter') onCloseModal()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, onCloseModal])

  return (
    <>
      <ConfettiCanvas burstKey={confettiKey} />

      <div className="xp-pop-layer" aria-hidden="true">
        {pops.map((p) => (
          <div key={p.id} className={`xp-pop ${p.tone === 'gold' ? 'xp-pop-gold' : p.tone === 'muted' ? 'xp-pop-muted' : ''}`}>
            <span>{p.text}</span>
            {p.sub && <small>{p.sub}</small>}
          </div>
        ))}
      </div>

      {modal && (
        <div
          className="celebration-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="celebration-title"
          onClick={onCloseModal}
        >
          <div className="celebration-card card beam-card" onClick={(e) => e.stopPropagation()}>
            <span className="border-beam" aria-hidden="true" />
            <div className="celebration-seal" aria-hidden="true">
              {modal.icon || '✦'}
            </div>
            <span className="celebration-eyebrow mono">{modal.eyebrow || 'LOGRO'}</span>
            <h2 id="celebration-title">{modal.title}</h2>
            <p className="celebration-desc">{modal.body}</p>
            {modal.chip && <span className="celebration-chip mono">{modal.chip}</span>}
            <button type="button" className="btn btn-primary celebration-btn" onClick={onCloseModal}>
              Seguir practicando
            </button>
          </div>
        </div>
      )}
    </>
  )
}
