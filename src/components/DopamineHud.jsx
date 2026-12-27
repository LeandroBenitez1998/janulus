import { getComboMultiplier, getLevelInfo, getTodayBucket } from '../gamification.js'
import NumberTicker from './NumberTicker.jsx'

export default function DopamineHud({
  game,
  streak,
  soundEnabled,
  onToggleSound,
  onOpenProgress,
  pulseKey,
}) {
  const lvl = getLevelInfo(game?.xp || 0)
  const { bucket } = getTodayBucket(game)
  const dailyXp = bucket.xp || 0
  const goalXp = Number(game?.dailyGoalXp || 100)
  const dailyPct = Math.min(100, Math.round((dailyXp / Math.max(1, goalXp)) * 100))
  const combo = game?.combo || 0
  const mult = getComboMultiplier(combo)

  return (
    <div className="dopamine-hud" aria-label="Tu estado de juego">
      {combo >= 2 && (
        <span
          key={`combo-${combo}`}
          className={`hud-pill hud-combo ${mult > 1 ? 'hud-combo-hot' : ''}`}
          title={`Combo actual: ${combo} seguidas${mult > 1 ? ` (×${mult} XP)` : ''}`}
        >
          <span className="hud-ico" aria-hidden="true">⚡</span>
          <span>{combo} seguidas</span>
          {mult > 1 && <strong className="mono">×{mult}</strong>}
        </span>
      )}

      <button
        type="button"
        className={`hud-pill hud-streak ${streak > 0 ? 'hud-streak-on' : ''}`}
        onClick={onOpenProgress}
        title={`Racha: ${streak} día${streak === 1 ? '' : 's'} · Meta hoy: ${dailyXp}/${goalXp} XP`}
      >
        <span className="hud-flame" aria-hidden="true">🔥</span>
        <strong><NumberTicker value={streak} /></strong>
      </button>

      <span
        className="hud-pill hud-freeze"
        title={`${game?.freezes || 0} protector(es) de racha. Si faltás un día, salva tu racha automáticamente.`}
      >
        <span className="hud-ico" aria-hidden="true">❄</span>
        <strong className="mono">{game?.freezes || 0}</strong>
      </span>

      <button
        key={`xp-${pulseKey}`}
        type="button"
        className={`hud-pill hud-xp ${dailyPct >= 100 ? 'hud-xp-goal' : ''} ${pulseKey > 0 ? 'hud-pop' : ''}`}
        onClick={onOpenProgress}
        title={`Nivel ${lvl.level} (${lvl.rank}) · ${lvl.intoLevel}/${lvl.span} XP para nivel ${lvl.level + 1}`}
      >
        <span className="hud-rank mono">Nv.{lvl.level}</span>
        <span className="hud-xp-track" aria-hidden="true">
          <span className="hud-xp-fill" style={{ width: `${lvl.pct}%` }} />
        </span>
        <strong className="mono"><NumberTicker value={lvl.xp} /> XP</strong>
      </button>

      <button
        type="button"
        className={`hud-pill hud-sound ${soundEnabled ? '' : 'hud-sound-off'}`}
        onClick={onToggleSound}
        aria-label={soundEnabled ? 'Silenciar efectos de sonido' : 'Activar efectos de sonido'}
        title={soundEnabled ? 'Sonidos activos' : 'Sonidos silenciados'}
      >
        {soundEnabled ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M11 5 6 9H2v6h4l5 4V5Z" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M11 5 6 9H2v6h4l5 4V5Z" />
            <line x1="22" y1="9" x2="16" y2="15" />
            <line x1="16" y1="9" x2="22" y2="15" />
          </svg>
        )}
      </button>
    </div>
  )
}
