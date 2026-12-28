import { useMemo, useState } from 'react'
import { todayKey } from '../coach.js'

const PERIODS = [
  { id: '7', label: '7 días', days: 7 },
  { id: '14', label: '14 días', days: 14 },
  { id: '30', label: '30 días', days: 30 },
]

function buildSeries(daily = {}, dayCount = 7) {
  const now = new Date()
  const points = []
  for (let i = dayCount - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
    const key = todayKey(d)
    const bucket = daily?.[key] || {}
    const inputMin = Math.round(((Number(bucket.input || 0)) / 60) * 10) / 10
    const outputMin =
      Math.round((((Number(bucket.output || 0) + Number(bucket.fluency || 0))) / 60) * 10) / 10
    const shortLabel = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
    points.push({ key, label: shortLabel, inputMin, outputMin })
  }
  return points
}

export default function StrandsFlowChart({ strandsState }) {
  const [periodId, setPeriodId] = useState('7')
  const [hoverIdx, setHoverIdx] = useState(null)

  const period = PERIODS.find((p) => p.id === periodId) || PERIODS[0]
  const points = useMemo(
    () => buildSeries(strandsState?.daily || {}, period.days),
    [strandsState?.daily, period.days],
  )

  const totals = useMemo(() => {
    let input = 0
    let output = 0
    for (const p of points) {
      input += p.inputMin
      output += p.outputMin
    }
    return {
      input: Math.round(input * 10) / 10,
      output: Math.round(output * 10) / 10,
    }
  }, [points])

  const hasData = totals.input > 0 || totals.output > 0
  const maxVal = Math.max(
    1,
    ...points.flatMap((p) => [p.inputMin, p.outputMin]),
  )

  const W = 640
  const H = 180
  const padX = 16
  const padTop = 14
  const padBottom = 26
  const plotW = W - padX * 2
  const plotH = H - padTop - padBottom

  const xOf = (i) =>
    points.length === 1 ? W / 2 : padX + (i * plotW) / (points.length - 1)
  const yOf = (v) => padTop + plotH - (Math.max(0, v) / maxVal) * plotH

  const lineOf = (field) =>
    points.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p[field]).toFixed(1)}`).join(' ')

  const areaOf = (field) => {
    if (!points.length) return ''
    const top = points.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p[field]).toFixed(1)}`).join(' L ')
    const baseY = (padTop + plotH).toFixed(1)
    return `M ${xOf(0).toFixed(1)},${baseY} L ${top} L ${xOf(points.length - 1).toFixed(1)},${baseY} Z`
  }

  const labelIndices = new Set(
    Array.from({ length: Math.min(points.length, 7) }, (_, idx) =>
      points.length <= 7 ? idx : Math.round((idx * (points.length - 1)) / 6),
    ),
  )

  const activePoint = hoverIdx != null && points[hoverIdx] ? points[hoverIdx] : points[points.length - 1]

  return (
    <div className="card glass-surface flow-card glass-reveal glass-reveal-d1">
      <div className="flow-head">
        <div>
          <h3>Flujo real de estudio</h3>
          <p className="muted small">Minutos activos diarios: Input (escucha/lectura) vs Output + Fluidez (producción).</p>
        </div>
        <div className="filters" role="group" aria-label="Período del gráfico">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`pill ${periodId === p.id ? 'pill-active' : ''}`}
              onClick={() => {
                setPeriodId(p.id)
                setHoverIdx(null)
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flow-kpis">
        <span className="flow-kpi">
          <span className="flow-dot flow-dot-in" aria-hidden="true" />
          <span className="muted">Input:</span>
          <strong className="mono">{totals.input} min</strong>
        </span>
        <span className="flow-kpi">
          <span className="flow-dot flow-dot-out" aria-hidden="true" />
          <span className="muted">Output + Fluidez:</span>
          <strong className="mono">{totals.output} min</strong>
        </span>
      </div>

      {!hasData ? (
        <div className="flow-empty">
          <p className="muted small">
            Todavía no hay minutos registrados en estos {period.days} días. Empezá una sesión en <strong>Práctica</strong>, <strong>Oído</strong> o <strong>Habla</strong> para ver tu curva real.
          </p>
        </div>
      ) : (
        <>
          <div className="flow-svg-wrap">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="flow-svg"
              role="img"
              aria-label={`Gráfico de minutos diarios de Input vs Output en los últimos ${period.days} días`}
            >
              <defs>
                <linearGradient id="janulus-in-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1c6b4b" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#1c6b4b" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="janulus-out-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#b83d22" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#b83d22" stopOpacity="0" />
                </linearGradient>
              </defs>

              {[0, 0.5, 1].map((t) => {
                const gy = padTop + plotH * t
                return (
                  <line
                    key={t}
                    x1={padX}
                    x2={W - padX}
                    y1={gy}
                    y2={gy}
                    className="flow-grid-line"
                  />
                )
              })}

              <path d={areaOf('inputMin')} fill="url(#janulus-in-grad)" />
              <path d={areaOf('outputMin')} fill="url(#janulus-out-grad)" />
              <polyline points={lineOf('inputMin')} className="flow-line flow-line-in" />
              <polyline points={lineOf('outputMin')} className="flow-line flow-line-out" />

              {points.map((p, i) => (
                <g key={p.key} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)}>
                  <rect
                    x={xOf(i) - Math.max(8, plotW / (points.length * 2))}
                    y={padTop}
                    width={Math.max(16, plotW / points.length)}
                    height={plotH}
                    fill="transparent"
                  />
                  {(hoverIdx === i || points.length <= 14) && (
                    <>
                      <circle
                        cx={xOf(i)}
                        cy={yOf(p.inputMin)}
                        r={hoverIdx === i ? 4.5 : 2.8}
                        fill="#1c6b4b"
                        className="flow-point"
                      />
                      <circle
                        cx={xOf(i)}
                        cy={yOf(p.outputMin)}
                        r={hoverIdx === i ? 4.5 : 2.8}
                        fill="#b83d22"
                        className="flow-point"
                      />
                    </>
                  )}
                  {labelIndices.has(i) && (
                    <text
                      x={xOf(i)}
                      y={H - 6}
                      textAnchor="middle"
                      className="flow-axis-text"
                    >
                      {p.label}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </div>
          {activePoint && (
            <div className="flow-tooltip">
              <span className="mono muted">{activePoint.key}</span>
              <span>
                Input <strong className="mono accent-green">{activePoint.inputMin}m</strong> · Output+Fluidez{' '}
                <strong className="mono" style={{ color: 'var(--seg-s)' }}>{activePoint.outputMin}m</strong>
              </span>
            </div>
          )}
        </>
      )}
    </div>
  )
}
