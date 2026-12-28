import { useEffect, useMemo, useRef, useState } from 'react'
import { buildAnkiTsv, buildBackupPayload, recordBackupAt, triggerDownload } from '../backup.js'
import { MATRIX_PRESETS } from '../presets.js'
import { ROUTES } from '../router.js'
import { playNotch, playSweep } from '../sound.js'

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1']

const fold = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

export default function CommandPalette({
  onClose,
  dueCount = 0,
  activeLevel,
  curriculum,
  srs,
  soundEnabled,
  autoReviewEnabled,
  onNavigate,
  onOpenPreset,
  onOpenStudy,
  onOpenDueReview,
  onOpenPlacement,
  onSelectLevel,
  onToggleSound,
  onToggleAutoReview,
  onNotify,
}) {
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    const id = window.requestAnimationFrame(() => inputRef.current?.focus())
    return () => window.cancelAnimationFrame(id)
  }, [])

  const allItems = useMemo(() => {
    const items = []

    items.push({
      id: 'act-due',
      group: 'Acciones',
      title: dueCount > 0 ? `Repasar cola vencida (${dueCount})` : 'Ir a Práctica (sin vencidos)',
      hint: 'SRS',
      keywords: 'srs repaso vencidas cola active recall',
      run: () => (dueCount > 0 ? onOpenDueReview?.() : onNavigate?.('practice')),
    })
    items.push({
      id: 'act-placement',
      group: 'Acciones',
      title: 'Test de nivel CEFR (3 min)',
      hint: activeLevel,
      keywords: 'nivel diagnostico cefr test placement',
      run: () => onOpenPlacement?.(),
    })
    items.push({
      id: 'act-auto-ai',
      group: 'Acciones',
      title: autoReviewEnabled
        ? 'Pausar revisión IA automática'
        : 'Activar revisión IA automática',
      hint: autoReviewEnabled ? 'ON' : 'OFF',
      keywords: 'ia ollama julian auto revision errores',
      run: () => {
        onToggleAutoReview?.()
        onNotify?.(
          autoReviewEnabled
            ? 'Revisión IA automática pausada'
            : 'Revisión IA automática activada',
        )
      },
    })
    items.push({
      id: 'act-sound',
      group: 'Acciones',
      title: soundEnabled ? 'Silenciar efectos de sonido' : 'Activar efectos de sonido',
      hint: soundEnabled ? 'ON' : 'OFF',
      keywords: 'sonido audio mute silenciar',
      run: () => onToggleSound?.(),
    })
    items.push({
      id: 'act-backup',
      group: 'Acciones',
      title: 'Descargar backup JSON',
      hint: '.json',
      keywords: 'exportar respaldo guardar backup',
      run: () => {
        const stamp = new Date().toISOString().slice(0, 10)
        triggerDownload(
          JSON.stringify(buildBackupPayload(), null, 2),
          `janulus-backup-${stamp}.json`,
          'application/json;charset=utf-8',
        )
        recordBackupAt()
        onNotify?.('Backup descargado')
      },
    })
    items.push({
      id: 'act-anki',
      group: 'Acciones',
      title: 'Exportar tarjetas a Anki (.tsv)',
      hint: '.tsv',
      keywords: 'anki exportar flashcards tsv',
      run: () => {
        const tsv = buildAnkiTsv(srs)
        if (!tsv) {
          onNotify?.('Todavía no tenés tarjetas SRS para exportar')
          return
        }
        const stamp = new Date().toISOString().slice(0, 10)
        triggerDownload(tsv, `janulus-anki-${stamp}.tsv`, 'text/tab-separated-values;charset=utf-8')
        onNotify?.('Archivo Anki .tsv descargado')
      },
    })

    for (const r of ROUTES) {
      items.push({
        id: `nav-${r.id}`,
        group: 'Secciones',
        title: r.label,
        hint: r.path,
        keywords: `ir abrir seccion ${r.id} ${r.path}`,
        run: () => onNavigate?.(r.id),
      })
    }

    for (const lv of LEVELS) {
      items.push({
        id: `lv-${lv}`,
        group: 'Nivel activo',
        title: `Cambiar nivel a ${lv}`,
        hint: activeLevel === lv ? 'Activo' : lv,
        keywords: `nivel cefr ${lv}`,
        run: () => {
          onSelectLevel?.(lv)
          onNotify?.(`Nivel activo: ${lv}`)
        },
      })
    }

    for (const p of MATRIX_PRESETS) {
      items.push({
        id: `preset-${p.id}`,
        group: 'Presets de Práctica',
        title: p.name,
        hint: p.level,
        keywords: `preset practica matriz ${p.level} ${p.id} ${p.description || ''}`,
        run: () => onOpenPreset?.(p.id),
      })
    }

    const topicMap = curriculum?.topics || {}
    for (const tid of Object.keys(topicMap)) {
      const t = topicMap[tid]
      if (!t?.title) continue
      items.push({
        id: `topic-${tid}`,
        group: 'Temas del curso',
        title: t.title,
        hint: tid,
        keywords: `tema estudio gramatica workbook ${tid} ${t.level || ''}`,
        run: () => onOpenStudy?.(tid),
      })
    }

    return items
  }, [
    dueCount,
    activeLevel,
    curriculum,
    srs,
    soundEnabled,
    autoReviewEnabled,
    onNavigate,
    onOpenPreset,
    onOpenStudy,
    onOpenDueReview,
    onOpenPlacement,
    onSelectLevel,
    onToggleSound,
    onToggleAutoReview,
    onNotify,
  ])

  const filtered = useMemo(() => {
    const q = fold(query).trim()
    if (!q) return allItems.slice(0, 20)
    const terms = q.split(/\s+/).filter(Boolean)
    return allItems
      .filter((item) => {
        const hay = fold(`${item.group} ${item.title} ${item.hint} ${item.keywords}`)
        return terms.every((t) => hay.includes(t))
      })
      .slice(0, 28)
  }, [allItems, query])

  useEffect(() => {
    if (!listRef.current) return
    const activeEl = listRef.current.querySelector('[data-active="true"]')
    activeEl?.scrollIntoView({ block: 'nearest' })
  }, [activeIdx])

  const runItem = (item) => {
    if (!item) return
    playNotch()
    onClose?.()
    item.run()
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      playSweep()
      onClose?.()
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIdx((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      runItem(filtered[activeIdx])
    }
  }

  const activeItem = filtered[activeIdx]

  return (
    <div
      className="cmdk-backdrop"
      role="presentation"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          playSweep()
          onClose?.()
        }
      }}
    >
      <div
        className="cmdk-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Paleta de comandos rápida"
        onKeyDown={handleKeyDown}
      >
        <div className="cmdk-input-row">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="cmdk-search-ico"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            className="cmdk-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIdx(0)
            }}
            placeholder="Ir a un tema, preset, sección o acción…"
            aria-label="Buscar comandos, presets o temas"
            aria-controls="cmdk-listbox"
            aria-activedescendant={activeItem ? `cmdk-${activeItem.id}` : undefined}
          />
          <kbd className="cmdk-esc">Esc</kbd>
        </div>

        <div id="cmdk-listbox" ref={listRef} className="cmdk-list" role="listbox">
          {filtered.length === 0 ? (
            <p className="cmdk-empty muted small">Sin resultados para «{query}».</p>
          ) : (
            filtered.map((item, idx) => {
              const showGroup = idx === 0 || filtered[idx - 1].group !== item.group
              const isActive = idx === activeIdx
              return (
                <div key={item.id}>
                  {showGroup && <div className="cmdk-group">{item.group}</div>}
                  <button
                    id={`cmdk-${item.id}`}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    data-active={isActive ? 'true' : undefined}
                    className={`cmdk-item ${isActive ? 'cmdk-item-active' : ''}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => runItem(item)}
                  >
                    <span className="cmdk-item-title">{item.title}</span>
                    {item.hint && <span className="mono cmdk-item-hint">{item.hint}</span>}
                  </button>
                </div>
              )
            })
          )}
        </div>

        <div className="cmdk-foot muted">
          <span><kbd>↑</kbd> <kbd>↓</kbd> navegar</span>
          <span><kbd>Enter</kbd> abrir</span>
          <span><kbd>⌘K</kbd> cerrar</span>
        </div>
      </div>
    </div>
  )
}
