import { DAILY_CHEST_XP, getDailyQuests, getTodayBucket } from '../gamification.js'
import NumberTicker from './NumberTicker.jsx'

export default function DailyQuestsCard({
  game,
  onClaimQuest,
  onClaimChest,
  onNavigate,
}) {
  const { quests, chestReady, chestClaimed } = getDailyQuests(game)
  const { bucket } = getTodayBucket(game)
  const dailyXp = bucket.xp || 0
  const goalXp = Number(game?.dailyGoalXp || 100)
  const goalPct = Math.min(100, Math.round((dailyXp / Math.max(1, goalXp)) * 100))

  return (
    <div className="card panel-card quests-card">
      <div className="panel-head">
        <div>
          <h3>Misiones del día</h3>
          <p className="muted small">
            Completá las 3 para abrir el cofre diario (+{DAILY_CHEST_XP} XP y +1 protector).
          </p>
        </div>
        <span className={`goal-xp-pill mono ${goalPct >= 100 ? 'goal-xp-done' : ''}`}>
          <NumberTicker value={dailyXp} />/{goalXp} XP
        </span>
      </div>

      <div className="quest-list">
        {quests.map((q) => (
          <div
            key={q.id}
            className={`quest-row quest-${q.accent} ${q.done ? 'quest-done' : ''} ${q.claimed ? 'quest-claimed' : ''}`}
          >
            <div className="quest-main">
              <div className="quest-title-row">
                <span className="quest-title">{q.title}</span>
                <span className="mono quest-xp">+{q.xp} XP</span>
              </div>
              <p className="muted small">{q.desc}</p>
              <div className="quest-bar-row">
                <div className="progress-track quest-track">
                  <div
                    className={`progress-fill quest-fill-${q.accent}`}
                    style={{ width: `${q.pct}%` }}
                  />
                </div>
                <span className="mono muted small">
                  {q.progress}/{q.target}
                </span>
              </div>
            </div>

            <div className="quest-action">
              {q.claimed ? (
                <span className="check-pill check-pill-on">✓ Cobrada</span>
              ) : q.done ? (
                <button
                  type="button"
                  className="btn btn-primary btn-small btn-claim"
                  onClick={() => onClaimQuest(q.id)}
                >
                  Cobrar +{q.xp}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => onNavigate(q.actionTab)}
                >
                  Ir →
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className={`chest-row ${chestReady ? 'chest-ready' : ''} ${chestClaimed ? 'chest-claimed' : ''}`}>
        <div className="chest-left">
          <span className="chest-icon" aria-hidden="true">
            {chestClaimed ? '✓' : '◆'}
          </span>
          <div>
            <strong>
              {chestClaimed
                ? 'Cofre diario abierto'
                : chestReady
                  ? '¡Tu cofre diario está listo!'
                  : 'Cofre diario bloqueado'}
            </strong>
            <p className="muted small">
              {chestClaimed
                ? 'Volvé mañana para una nueva tanda de misiones.'
                : chestReady
                  ? `Reclamá +${DAILY_CHEST_XP} XP y +1 protector de racha.`
                  : 'Completá las 3 misiones para desbloquearlo.'}
            </p>
          </div>
        </div>
        {chestReady && (
          <button
            type="button"
            className="btn btn-primary btn-small btn-chest"
            onClick={onClaimChest}
          >
            Abrir cofre
          </button>
        )}
      </div>
    </div>
  )
}
