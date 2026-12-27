import { SCIENCE_PILLARS } from '../science.js'

const EXAMPLES = [
  {
    block: 'él · no necesitar · ahorrar algo de dinero',
    en: "he doesn't need to save some money",
    natural: 'Él no necesita ahorrar dinero.',
    why: 'Ver «no necesitar» activa directo el auxiliar inglés (doesn’t need to) sin conjugar mentalmente en español.',
  },
  {
    block: '¿ella · deber · aprender inglés?',
    en: 'Should she learn English?',
    natural: '¿Debería ella aprender inglés?',
    why: 'Los signos ¿…? marcan al instante que el auxiliar pasa adelante (Should she…?).',
  },
  {
    block: 'nosotros · no tener que · levantarse temprano',
    en: "we don't have to get up early",
    natural: 'No hace falta que nos levantemos temprano.',
    why: 'Ojo con matices B1+: «don’t have to» no es prohibición, sino falta de obligación.',
  },
]

const CONNECTED = [
  { written: 'want to', spoken: 'wanna', note: 'Forma oral muy común en inglés conversacional (no aplica con wants to).' },
  { written: 'going to', spoken: 'gonna', note: 'Se reduce cuando expresa intención o futuro.' },
  { written: 'have to', spoken: 'hafta', note: 'La v se ensordece ante la t: suena /ˈhæftə/.' },
  { written: 'should have', spoken: 'shoulda', note: 'La forma débil de have suena como schwa (/ˈʃʊdə/).' },
  { written: 'did you', spoken: 'didja', note: 'Asimilación d + y → sonido /dʒ/.' },
  { written: 'to the', spoken: 't’the', note: 'to se debilita a /tə/ y se pega a the.' },
]

export default function DocsView({ onNavigate, onOpenPlacement }) {
  return (
    <section className="docs-view">
      <div className="card docs-hero">
        <div className="coach-eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          <span className="mono">JANULUS · /DOCS</span>
        </div>
        <h2>Cómo funciona el método (y por qué te enseña de verdad)</h2>
        <p className="muted">
          Guía rápida para entender qué hace tu cerebro en cada pantalla, cómo aprovechar la glosa por bloques y cuáles son los límites reales de estudiar solo con una app.
        </p>
        <div className="actions-row">
          <button type="button" className="btn btn-primary btn-small" onClick={() => onNavigate?.('practice')}>
            Ir a Práctica (ES → EN)
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={onOpenPlacement}>
            Test de nivel CEFR
          </button>
        </div>
      </div>

      <article className="card panel-card docs-section">
        <h3>1. Glosa por bloques vs traducción común</h3>
        <p className="small">
          En <strong>Práctica</strong> y <strong>Oído</strong> vas a ver cosas como{' '}
          <code className="docs-code">él · no necesitar · ahorrar algo de dinero</code>{' '}
          en lugar de <em>«Él no necesita ahorrar dinero»</em>. Es intencional:
        </p>
        <ul className="docs-list">
          <li>
            <strong>Arma bloques intercambiables, no frases sueltas:</strong>{' '}
            al separar <em>sujeto · modal/patrón · acción</em> entrenás la arquitectura del inglés. Cambiás una sola pieza y generás otra oración correcta.
          </li>
          <li>
            <strong>Corta la muleta de la conjugación española:</strong>{' '}
            en español el verbo cambia todo el tiempo (<em>necesito / necesita / necesitás</em>). Ver el concepto base obliga a tu cerebro a ejecutar la regla inglesa (<code>don’t / doesn’t</code>, <code>-s</code>, <code>didn’t</code>).
          </li>
          <li>
            <strong>El «no» y los «¿…?» son disparadores:</strong>{' '}
            colocarlos en el lugar justo dispara el auxiliar inglés al instante cuando hacés recuerdo activo <strong>ES → EN</strong>.
          </li>
        </ul>

        <div className="docs-examples">
          {EXAMPLES.map((ex) => (
            <div className="docs-ex-card" key={ex.block}>
              <div className="docs-ex-row">
                <span className="mono muted small">GLOSA</span>
                <strong>{ex.block}</strong>
              </div>
              <div className="docs-ex-row">
                <span className="mono muted small">INGLÉS</span>
                <span className="docs-ex-en">{ex.en}</span>
              </div>
              <div className="docs-ex-row">
                <span className="mono muted small">NATURAL</span>
                <span className="muted small">{ex.natural}</span>
              </div>
              <p className="muted small docs-ex-why">{ex.why}</p>
            </div>
          ))}
        </div>

        <div className="science-tip-box">
          <strong>Cuándo conviene cada una:</strong> la glosa por bloques es oro puro en <strong>A1–B1</strong> para automatizar estructura y velocidad. La traducción natural completa pesa más en <strong>B2–C1</strong> (modismos, matices, <em>Workbook</em>, <em>IELTS</em> y <em>Clips</em>).
        </div>
      </article>

      <article className="card panel-card docs-section">
        <div className="panel-head">
          <div>
            <h3>2. Qué es «Habla rápida» (connected speech)</h3>
            <p className="muted small">Por qué un nativo no suena como un audiolibro escolar.</p>
          </div>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => onNavigate?.('listening')}>
            Abrir Oído →
          </button>
        </div>
        <p className="small">
          En inglés real, las palabras se unen, las sílabas débiles se achican a <code>/ə/</code> (schwa) y algunas consonantes se funden. Entrenarlo en <strong>Oído</strong> y en el <strong>Repaso SRS</strong> es lo que pasa el oído de «ruido corrido» a comprensión real.
        </p>
        <div className="docs-cs-grid">
          {CONNECTED.map((c) => (
            <div className="docs-cs-item" key={c.written}>
              <span className="mono docs-cs-pair">
                {c.written} → <strong>{c.spoken}</strong>
              </span>
              <span className="muted small">{c.note}</span>
            </div>
          ))}
        </div>
      </article>

      <article className="card panel-card docs-section">
        <h3>3. Base científica de Janulus Studio</h3>
        <div className="science-pillars docs-pillars">
          {SCIENCE_PILLARS.map((p) => (
            <div className="docs-pillar-card" key={p.id}>
              <span className="mono muted small">{p.source}</span>
              <strong>{p.name}</strong>
              <p className="muted small">{p.how}</p>
            </div>
          ))}
        </div>
      </article>

      <article className="card panel-card docs-section">
        <h3>4. Qué tan factible es llegar a C1 (sin humo)</h3>
        <div className="docs-roadmap">
          <div className="docs-stage">
            <span className="badge">A1 → B1</span>
            <strong>Muy factible solo con la app</strong>
            <p className="muted small">
              Matrices + ES → EN activo + SRS entrelazado + Workbook construyen el esqueleto gramatical más rápido que apps pasivas.
            </p>
          </div>
          <div className="docs-stage">
            <span className="badge">B1 → B2</span>
            <strong>App + input nativo masivo</strong>
            <p className="muted small">
              Sumá 20–40 min diarios de YouTube, podcasts o lectura real con subtítulos solo en inglés. La voz sintética (TTS) es demasiado prolija por sí sola.
            </p>
          </div>
          <div className="docs-stage">
            <span className="badge">B2 → C1</span>
            <strong>Necesitás humanos reales</strong>
            <p className="muted small">
              Para pragmática, humor, acentos y fluidez bajo presión necesitás 1–2 charlas reales por semana. El modelo local <code>qwen3.5:0.8b</code> sirve para calentar turnos, pero no confíes en sus correcciones finas.
            </p>
          </div>
        </div>
      </article>

      <article className="card panel-card docs-section">
        <h3>5. Rutina sugerida (1 a 2 horas por día)</h3>
        <ul className="docs-list">
          <li><strong>Bloque 01 (12–20 min):</strong> Cola SRS vencida + Práctica <code>ES → EN</code> y <code>Hueco</code> en voz alta (usando el botón <strong>Mic</strong>).</li>
          <li><strong>Bloque 02 (18–35 min):</strong> Ficha de Gramática + Workbook + 1–2 matrices del pack <strong>IELTS · 75 Matrices</strong>.</li>
          <li><strong>Bloque 03 (15–35 min):</strong> Dictado/shadowing en <strong>Oído</strong> + audio nativo real afuera de la app.</li>
          <li><strong>Bloque 04 (15–30 min):</strong> Roleplay o resumen de historia en <strong>Habla</strong> (y conversación real con personas desde A2/B1).</li>
        </ul>
      </article>

      <article className="card panel-card docs-section">
        <h3>6. Herramientas incluidas en Janulus Studio</h3>
        <ul className="docs-list">
          <li><strong>Modos de sesión en Hoy:</strong> <code>18 min</code> (Express), <code>60 min</code> (Profunda) y <code>120 min</code> (Inmersión), con racha, freezes, misiones y cofre diario.</li>
          <li><strong>Oído real:</strong> dictado con diff palabra por palabra, shadowing, <strong>IELTS Audio (23 MP3)</strong> y <strong>Clips / Video</strong> (subtítulos SRT/VTT/texto).</li>
          <li><strong>Habla y coaching:</strong> roleplay y retelling con Ollama local, registro de errores, <strong>Modelos IELTS (19)</strong> y paso directo a Matriz / SRS.</li>
          <li><strong>Exámenes y simulacros:</strong> parciales y finales por etapa (A1→C1) más <strong>18 simulacros IELTSforFREE</strong> con devolución IA y clave oficial.</li>
          <li><strong>Progreso honesto y backup:</strong> las 4 vías de Paul Nation miden <strong>tiempo real activo</strong>; podés exportar/importar todo en JSON (incluyendo exámenes) o llevar tus tarjetas a Anki (<code>.tsv</code>).</li>
        </ul>
      </article>
    </section>
  )
}
