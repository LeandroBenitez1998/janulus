import './TutorAvatar.css'

const STATE_META = {
  idle: {
    label: 'Listo para practicar',
    caption: 'Cuando hables o escribas, te respondo y te corrijo sin juzgarte.',
    accent: 'idle',
  },
  listening: {
    label: 'Escuchando…',
    caption: 'Seguí hablando con calma. Usá auriculares si el audio sale por parlantes.',
    accent: 'listening',
  },
  thinking: {
    label: 'Pensando…',
    caption: 'Analizando tu frase y preparando respuesta en tu nivel.',
    accent: 'thinking',
  },
  speaking: {
    label: 'Hablando…',
    caption: 'Escuchá el ritmo y la entonación antes de contestar.',
    accent: 'speaking',
  },
  correcting: {
    label: 'Revisando tus ajustes',
    caption: 'Mirá el feedback abajo: elegí 1–2 correcciones y mandalas a tu SRS.',
    accent: 'correcting',
  },
  celebrating: {
    label: '¡Muy buen turno!',
    caption: 'Natural, claro y usando patrones reales. Seguí así.',
    accent: 'celebrating',
  },
}

export default function TutorAvatar({
  state = 'idle',
  name = 'Prof. Julian',
  role = 'Tutor editorial · Inglés',
  model = '',
  online = false,
  level = '',
  captionOverride = '',
}) {
  const meta = STATE_META[state] || STATE_META.idle

  return (
    <aside className={`card tutor-frame tutor-state-${meta.accent}`} aria-label={`${name} — ${meta.label}`}>
      <div className="tutor-stage">
        <span className="tutor-halo" aria-hidden="true" />
        <span className="tutor-ring" aria-hidden="true" />

        {state === 'celebrating' && (
          <div className="tutor-sparks" aria-hidden="true">
            <span className="sp sp-1">✦</span>
            <span className="sp sp-2">★</span>
            <span className="sp sp-3">✦</span>
          </div>
        )}

        {state === 'thinking' && (
          <div className="tutor-orbit" aria-hidden="true">
            <span className="td td-1" />
            <span className="td td-2" />
            <span className="td td-3" />
          </div>
        )}

        {state === 'speaking' && (
          <div className="tutor-waves" aria-hidden="true">
            <span className="tw tw-l" />
            <span className="tw tw-r" />
          </div>
        )}

        <svg
          className="tutor-svg"
          viewBox="0 0 180 180"
          role="img"
          aria-label={`Ilustración del ${name} en estado ${meta.label}`}
        >
          <defs>
            <clipPath id="tutor-portrait-clip">
              <circle cx="90" cy="90" r="82" />
            </clipPath>
            <linearGradient id="tutor-bg-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#efe6d6" />
              <stop offset="100%" stopColor="#e2d5be" />
            </linearGradient>
            <pattern id="tutor-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#181411" strokeOpacity="0.04" strokeWidth="1" />
            </pattern>
          </defs>

          <g clipPath="url(#tutor-portrait-clip)">
            <circle cx="90" cy="90" r="82" fill="url(#tutor-bg-grad)" />
            <rect x="0" y="0" width="180" height="180" fill="url(#tutor-hatch)" />

            {/* Subtle editorial arch behind shoulders */}
            <circle cx="90" cy="108" r="56" fill="#faf6ef" fillOpacity="0.55" />

            {/* Torso & tweed blazer */}
            <g className="tutor-body">
              <path
                d="M36 184 C38 144, 58 128, 90 128 C122 128, 142 144, 144 184 Z"
                fill="#27313b"
                stroke="#181411"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {/* Shirt collar */}
              <path d="M74 128 L90 148 L106 128 Z" fill="#faf6ef" stroke="#181411" strokeWidth="2" strokeLinejoin="round" />
              {/* Terracotta scarf */}
              <path
                d="M66 130 C76 144, 104 144, 114 130 C118 134, 118 143, 112 147 C100 155, 80 155, 68 147 C62 143, 62 134, 66 130 Z"
                fill="#b83d22"
                stroke="#181411"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M96 149 L106 184 L92 184 L86 151 Z"
                fill="#9e321a"
                stroke="#181411"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* Brass lapel pin */}
              <circle cx="64" cy="158" r="4" fill="#d99a26" stroke="#181411" strokeWidth="1.5" />
            </g>

            {/* Head & face */}
            <g className="tutor-head">
              {/* Neck */}
              <rect x="78" y="109" width="24" height="26" rx="10" fill="#e2b995" stroke="#181411" strokeWidth="2.2" />
              <path d="M78 119 C85 124, 95 124, 102 119" fill="none" stroke="#c89a74" strokeWidth="2" strokeLinecap="round" />

              {/* Hair back */}
              <path
                d="M52 76 C50 48, 66 32, 90 32 C114 32, 130 48, 128 76 C128 88, 122 96, 118 98 L62 98 C58 96, 52 88, 52 76 Z"
                fill="#2d221c"
                stroke="#181411"
                strokeWidth="2.2"
              />

              {/* Ears */}
              <circle cx="56" cy="84" r="7.5" fill="#ecc8a8" stroke="#181411" strokeWidth="2.1" />
              <circle cx="124" cy="84" r="7.5" fill="#ecc8a8" stroke="#181411" strokeWidth="2.1" />

              {/* Face oval */}
              <path
                d="M58 76 C58 51, 72 41, 90 41 C108 41, 122 51, 122 76 C122 103, 108 118, 90 118 C72 118, 58 103, 58 76 Z"
                fill="#f0cfb0"
                stroke="#181411"
                strokeWidth="2.4"
              />

              {/* Soft cheek warmth */}
              <ellipse cx="69" cy="91" rx="6.5" ry="3.5" fill="#d97b62" fillOpacity="0.28" />
              <ellipse cx="111" cy="91" rx="6.5" ry="3.5" fill="#d97b62" fillOpacity="0.28" />

              {/* Hair front wave */}
              <path
                d="M56 72 C58 50, 74 37, 94 37 C110 37, 123 47, 124 66 C116 58, 106 54, 92 55 C79 56, 68 62, 56 72 Z"
                fill="#2d221c"
                stroke="#181411"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M72 44 C82 39, 98 39, 108 45"
                fill="none"
                stroke="#534136"
                strokeWidth="2"
                strokeLinecap="round"
              />

              {/* Eyebrows */}
              <g className="tutor-brows">
                <path className="brow-left" d="M68 70 Q75 66 82 70" fill="none" stroke="#2d221c" strokeWidth="2.6" strokeLinecap="round" />
                <path className="brow-right" d="M98 70 Q105 66 112 70" fill="none" stroke="#2d221c" strokeWidth="2.6" strokeLinecap="round" />
              </g>

              {/* Eyes */}
              {state === 'celebrating' ? (
                <g className="tutor-eyes-happy">
                  <path d="M70 81 Q75 75 80 81" fill="none" stroke="#181411" strokeWidth="2.6" strokeLinecap="round" />
                  <path d="M100 81 Q105 75 110 81" fill="none" stroke="#181411" strokeWidth="2.6" strokeLinecap="round" />
                </g>
              ) : (
                <g className="tutor-eyes">
                  <g className="tutor-eye">
                    <circle cx="75" cy="80" r="3.4" fill="#181411" className="tutor-pupil" />
                    <circle cx="76.2" cy="78.8" r="1.1" fill="#faf6ef" />
                  </g>
                  <g className="tutor-eye">
                    <circle cx="105" cy="80" r="3.4" fill="#181411" className="tutor-pupil" />
                    <circle cx="106.2" cy="78.8" r="1.1" fill="#faf6ef" />
                  </g>
                </g>
              )}

              {/* Round editorial glasses */}
              <g className="tutor-glasses">
                <circle cx="75" cy="80" r="11.5" fill="#145b7a" fillOpacity="0.06" stroke="#181411" strokeWidth="2.3" />
                <circle cx="105" cy="80" r="11.5" fill="#145b7a" fillOpacity="0.06" stroke="#181411" strokeWidth="2.3" />
                <path d="M86.5 79 Q90 76.5 93.5 79" fill="none" stroke="#181411" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="59" y1="78" x2="63.5" y2="79" stroke="#181411" strokeWidth="2" />
                <line x1="116.5" y1="79" x2="121" y2="78" stroke="#181411" strokeWidth="2" />
                <path className="glasses-glint" d="M68 75 L74 72" stroke="#faf6ef" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
              </g>

              {/* Nose */}
              <path d="M90 82 L88 94 Q90 96 93 94" fill="none" stroke="#c3926b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

              {/* Mouth variants driven by state */}
              {state === 'speaking' ? (
                <ellipse cx="90" cy="103.5" rx="7" ry="4.8" fill="#7a2e22" stroke="#181411" strokeWidth="2" className="tutor-mouth-talk" />
              ) : state === 'thinking' ? (
                <path d="M83 103.5 Q90 102 97 104" fill="none" stroke="#181411" strokeWidth="2.3" strokeLinecap="round" />
              ) : state === 'listening' ? (
                <path d="M83 102.5 Q90 107.5 97 102.5" fill="none" stroke="#181411" strokeWidth="2.3" strokeLinecap="round" />
              ) : state === 'celebrating' ? (
                <path d="M79 100 Q90 112 101 100 Z" fill="#faf6ef" stroke="#181411" strokeWidth="2.2" strokeLinejoin="round" />
              ) : state === 'correcting' ? (
                <path d="M82 102 Q90 106.5 98 102.5" fill="none" stroke="#181411" strokeWidth="2.3" strokeLinecap="round" />
              ) : (
                <path d="M82 102 Q90 108 98 102" fill="none" stroke="#181411" strokeWidth="2.3" strokeLinecap="round" />
              )}
            </g>
          </g>

          {/* Outer hairline portrait border */}
          <circle cx="90" cy="90" r="82" fill="none" stroke="#181411" strokeWidth="2" />
          <circle cx="90" cy="90" r="86" fill="none" stroke="#d99a26" strokeWidth="1" strokeDasharray="3 5" opacity="0.55" />
        </svg>

        {state === 'correcting' && (
          <span className="tutor-badge-icon" aria-hidden="true">✎</span>
        )}
        {state === 'listening' && (
          <div className="tutor-eq" aria-hidden="true">
            <span /><span /><span /><span />
          </div>
        )}
      </div>

      <div className="tutor-info">
        <div className="tutor-title-row">
          <div>
            <h4 className="tutor-name">{name}</h4>
            <p className="muted small">{role}</p>
          </div>
          {level && <span className="badge">{level}</span>}
        </div>

        <div className="tutor-status-pill">
          <span className="tutor-dot" aria-hidden="true" />
          <span className="mono">{meta.label}</span>
        </div>

        <p className="tutor-caption small">{captionOverride || meta.caption}</p>

        <div className="tutor-meta-row mono small">
          <span className={online ? 'accent-green' : 'muted'}>
            {online ? '● IA lista' : '○ IA offline'}
          </span>
          {model && <span className="muted">{model}</span>}
        </div>
      </div>
    </aside>
  )
}
