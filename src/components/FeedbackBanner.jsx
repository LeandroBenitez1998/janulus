export default function FeedbackBanner({ banner, onDismiss }) {
  if (!banner) return null
  return (
    <div
      key={banner.id}
      className={`fb-banner fb-${banner.tone}`}
      role="status"
      aria-live="polite"
    >
      <div className="fb-inner">
        <div className="fb-left">
          <span className="fb-badge" aria-hidden="true">
            {banner.tone === 'good' ? '✓' : banner.tone === 'gold' ? '★' : '↻'}
          </span>
          <div>
            <strong>{banner.title}</strong>
            {banner.sub && <span className="fb-sub">{banner.sub}</span>}
          </div>
        </div>
        <div className="fb-right">
          {banner.xp > 0 && (
            <span className="fb-xp mono">
              +{banner.xp} XP
              {banner.multiplier > 1 ? ` · ×${banner.multiplier}` : ''}
            </span>
          )}
          <button
            type="button"
            className="icon-btn fb-close"
            onClick={onDismiss}
            aria-label="Cerrar aviso"
          >
            ×
          </button>
        </div>
      </div>
    </div>
  )
}
