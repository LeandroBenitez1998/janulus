import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import './BranchedMenu.css'

const PAD = 6
const MARK = 16

const toSet = (open) => new Set(Array.isArray(open) ? open : open >= 0 ? [open] : [])

function ChevronIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

export default function BranchedMenu({
  items = [],
  defaultOpen = 0,
  defaultActive = '',
  active: controlledActive,
  openIndices,
  onSelect,
  onToggle,
  color = '#181411',
  accentColor = '#b83d22',
  lineColor = '#d8cfc0',
  width = 280,
  rowHeight = 36,
  indent = 32,
  trunk = 12,
  radius = 9,
  lineWidth = 1.5,
  fontSize = 13.5,
  drawDuration = 380,
  foldDuration = 280,
  className = '',
  ariaLabel = 'Menú de secciones',
}) {
  const [internalOpen, setInternalOpen] = useState(() => toSet(defaultOpen))
  const [internalActive, setInternalActive] = useState(() => {
    if (defaultActive) return defaultActive
    const first = items.find((it, i) => it.children && toSet(defaultOpen).has(i))
    return first?.children?.[0]?.value ?? ''
  })
  const navRef = useRef(null)
  const heads = useRef([])
  const markerRef = useRef(null)
  const latest = useRef({ onSelect, onToggle })

  useLayoutEffect(() => {
    latest.current = { onSelect, onToggle }
  })

  const openSet = useMemo(
    () => (openIndices !== undefined ? toSet(openIndices) : internalOpen),
    [openIndices, internalOpen],
  )
  const active = controlledActive !== undefined ? controlledActive : internalActive

  const activeSection = items.findIndex((it) => it.children?.some((kid) => kid.value === active))
  const markerShown = activeSection >= 0 && openSet.has(activeSection)

  useLayoutEffect(() => {
    const place = (glide) => {
      const m = markerRef.current
      const el = heads.current[activeSection]
      if (!m) return
      const on = markerShown && el
      if (!glide) m.style.transition = 'none'
      if (on) m.style.top = `${el.offsetTop + (el.offsetHeight - MARK) / 2}px`
      m.toggleAttribute('data-on', Boolean(on))
      if (!glide) {
        void m.offsetHeight
        m.style.transition = ''
      }
    }
    place(true)
    let first = true
    const ro = new ResizeObserver(() => {
      if (first) {
        first = false
        return
      }
      place(false)
    })
    if (navRef.current) ro.observe(navRef.current)
    return () => ro.disconnect()
  }, [activeSection, markerShown, items, fontSize, rowHeight])

  const select = (value, item) => {
    if (controlledActive === undefined) setInternalActive(value)
    latest.current.onSelect?.(value, item)
  }

  const toggle = (i) => {
    const isOpen = !openSet.has(i)
    if (openIndices === undefined) {
      const next = new Set(openSet)
      if (isOpen) next.add(i)
      else next.delete(i)
      setInternalOpen(next)
    }
    latest.current.onToggle?.(i, isOpen)
  }

  const r = Math.max(0, Math.min(radius, rowHeight / 2 - 2, indent - trunk - 6))
  const endX = Math.max(trunk, indent - 6)
  const rowY = (k) => PAD + k * rowHeight + rowHeight / 2
  const branch = (k) => `M ${trunk} ${rowY(k) - r} A ${r} ${r} 0 0 0 ${trunk + r} ${rowY(k)} H ${endX}`
  const reach = (k) => `M ${trunk} 0 V ${rowY(k) - r} A ${r} ${r} 0 0 0 ${trunk + r} ${rowY(k)} H ${endX}`
  const length = (k) => rowY(k) - r + (Math.PI * r) / 2 + (endX - trunk - r)

  return (
    <nav
      ref={navRef}
      aria-label={ariaLabel}
      className={`branched-menu${className ? ` ${className}` : ''}`}
      style={{
        '--bm-w': typeof width === 'number' ? `${width}px` : width,
        '--bm-ink': color,
        '--bm-accent': accentColor,
        '--bm-line': lineColor,
        '--bm-font': `${fontSize}px`,
        '--bm-row': `${rowHeight}px`,
        '--bm-indent': `${indent}px`,
        '--bm-line-w': lineWidth,
        '--bm-draw': `${drawDuration}ms`,
        '--bm-fold': `${foldDuration}ms`,
      }}
    >
      <span ref={markerRef} className="branched-menu__marker" aria-hidden="true" />
      {items.map((item, i) => {
        const kids = item.children
        const isOpen = kids ? openSet.has(i) : false
        const leafValue = item.value ?? item.label
        const leafActive = !kids && leafValue === active
        const bodyH = kids ? PAD * 2 + kids.length * rowHeight : 0
        return (
          <div key={item.value ?? item.label} className="branched-menu__section" data-open={isOpen ? '' : undefined}>
            <button
              ref={(el) => {
                heads.current[i] = el
              }}
              type="button"
              className="branched-menu__head"
              aria-expanded={kids ? isOpen : undefined}
              aria-current={leafActive ? 'true' : undefined}
              data-active={leafActive ? '' : undefined}
              onClick={() => (kids ? toggle(i) : select(leafValue, item))}
            >
              <span className="branched-menu__head-label">{item.label}</span>
              <span className="branched-menu__head-right">
                {item.meta ? <span className="branched-menu__meta mono">{item.meta}</span> : null}
                {kids ? (
                  <span className="branched-menu__chevron" aria-hidden="true">
                    <ChevronIcon />
                  </span>
                ) : null}
              </span>
            </button>
            {kids ? (
              <div className="branched-menu__body">
                <div className="branched-menu__fold">
                  <div aria-hidden={!isOpen} className="branched-menu__tree" style={{ height: bodyH }}>
                    <svg className="branched-menu__lines" width={indent} height={bodyH} aria-hidden="true">
                      <path className="branched-menu__base" d={`M ${trunk} 0 V ${rowY(kids.length - 1) - r}`} />
                      {kids.map((kid, k) => (
                        <path key={kid.value} className="branched-menu__base" d={branch(k)} />
                      ))}
                      {kids.map((kid, k) => (
                        <path
                          key={kid.value}
                          className="branched-menu__reach"
                          d={reach(k)}
                          style={{
                            strokeDasharray: length(k),
                            strokeDashoffset: kid.value === active ? 0 : length(k),
                          }}
                        />
                      ))}
                    </svg>
                    {kids.map((kid) => (
                      <button
                        key={kid.value}
                        type="button"
                        className="branched-menu__item"
                        aria-current={kid.value === active ? 'true' : undefined}
                        data-active={kid.value === active ? '' : undefined}
                        tabIndex={isOpen ? 0 : -1}
                        title={kid.label}
                        onClick={() => select(kid.value, kid)}
                      >
                        {kid.icon ? (
                          <span className="branched-menu__icon" aria-hidden="true">
                            {kid.icon}
                          </span>
                        ) : null}
                        <span className="branched-menu__label">{kid.label}</span>
                        {kid.badge ? (
                          <span className={`branched-menu__badge mono${kid.done ? ' is-done' : ''}`}>
                            {kid.badge}
                          </span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        )
      })}
    </nav>
  )
}
