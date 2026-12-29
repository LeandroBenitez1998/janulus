import { MATRIX_PRESETS } from '../presets.js'

const COLUMNS = [
  {
    key: 'subjects',
    title: 'Sujeto',
    dot: 'seg-s',
    hint: 'Quién hace la acción. Marcá 1.ª (I) o 3.ª (he/she/it).',
    fields: [
      { key: 'text', placeholder: 'inglés', width: 'en' },
      { key: 'es', placeholder: 'español', width: 'es' },
    ],
    hasPerson: true,
  },
  {
    key: 'patterns',
    title: 'Patrón (+ / − / ?)',
    dot: 'seg-m',
    hint: 'Bloque verbal con acuerdo para I / base / 3.ª en afirmativa, negativa y pregunta.',
    fields: [
      { key: 'text', placeholder: '+ base (you/we/they)', width: 'en' },
      { key: 'first', placeholder: '+ 1.ª (I)', width: 'en' },
      { key: 'third', placeholder: '+ 3.ª (he/she/it)', width: 'en' },
      { key: 'neg', placeholder: '− base', width: 'en' },
      { key: 'neg_first', placeholder: '− 1.ª', width: 'en' },
      { key: 'neg_third', placeholder: '− 3.ª', width: 'en' },
      { key: 'q_aux', placeholder: '? aux base', width: 'en' },
      { key: 'q_aux_first', placeholder: '? aux 1.ª', width: 'en' },
      { key: 'q_aux_third', placeholder: '? aux 3.ª', width: 'en' },
      { key: 'q_verb', placeholder: '? resto (opcional)', width: 'en' },
      { key: 'es', placeholder: 'glosa en español', width: 'es' },
    ],
  },
  {
    key: 'actions',
    title: 'Acción + contexto',
    dot: 'seg-a',
    hint: 'Sintagma o chunk importado desde Vocabulario.',
    fields: [
      { key: 'text', placeholder: 'inglés', width: 'en' },
      { key: 'es', placeholder: 'español', width: 'es' },
    ],
  },
]

const BLANK_ROW = {
  subjects: { text: '', es: '', first: false, third: false },
  patterns: {
    text: '',
    first: '',
    third: '',
    neg: '',
    neg_first: '',
    neg_third: '',
    q_aux: 'Do',
    q_aux_first: 'Do',
    q_aux_third: 'Does',
    q_verb: '',
    es: '',
    level: 'A1',
    tense: 'custom',
    topic_id: '',
  },
  actions: { text: '', es: '' },
}

export default function MatrixView({
  matrix,
  onChange,
  onSelectPreset,
  comboCount,
  phraseCount,
  onReset,
  onBackToPractice,
}) {
  const updateField = (col, index, field, value) => {
    const rows = matrix[col].map((row, i) => (i === index ? { ...row, [field]: value } : row))
    onChange({ ...matrix, [col]: rows })
  }

  const addRow = (col) => {
    onChange({ ...matrix, [col]: [...matrix[col], { ...BLANK_ROW[col] }] })
  }

  const removeRow = (col, index) => {
    if (matrix[col].length <= 1) return
    onChange({ ...matrix, [col]: matrix[col].filter((_, i) => i !== index) })
  }

  const isEmpty = (col, row) =>
    !String(row.text || '').trim() && !String(row.es || '').trim()

  return (
    <section className="matrix">
      <div className="matrix-top">
        <div>
          {onBackToPractice && (
            <button
              type="button"
              className="link-btn small"
              style={{ marginBottom: 6, display: 'inline-block' }}
              onClick={onBackToPractice}
            >
              ← Volver a Práctica
            </button>
          )}
          <h2>Matriz de permutación v2</h2>
          <p className="muted">
            El motor en <strong>Blood</strong> expande sujeto × patrón × acción × polaridad
            ({(matrix.polarities || ['aff']).join(' / ')}) respetando 1.ª y 3.ª persona.
          </p>
          <div className="preset-row">
            <label htmlFor="matrix-preset">Cargar preset:</label>
            <select
              id="matrix-preset"
              className="input"
              value={matrix.presetId || 'present-simple'}
              onChange={(e) => onSelectPreset(e.target.value)}
            >
              {MATRIX_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.level}] {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="matrix-meta">
          <span className="formula">
            {matrix.subjects.length} × {matrix.patterns.length} × {matrix.actions.length} ×{' '}
            {(matrix.polarities || ['aff']).length} = <strong>{comboCount}</strong>
          </span>
          <span className="muted">{phraseCount} frases generadas</span>
          <button type="button" className="btn btn-ghost btn-small" onClick={onReset}>
            Restaurar preset
          </button>
        </div>
      </div>

      <div className="matrix-grid">
        {COLUMNS.map((col) => (
          <div className="matrix-col" key={col.key}>
            <div className="matrix-col-head">
              <h3>
                <span className={`dot ${col.dot}`} /> {col.title}
              </h3>
              <span className="badge">{matrix[col.key].length}</span>
            </div>
            <p className="col-hint">{col.hint}</p>

            <div className="matrix-rows">
              {matrix[col.key].map((row, index) => (
                <div
                  className={`matrix-row ${isEmpty(col.key, row) ? 'matrix-row-empty' : ''}`}
                  key={`${col.key}-${index}`}
                >
                  <div className="row-fields">
                    {col.fields.map((f) => (
                      <input
                        key={f.key}
                        type="text"
                        className={`input input-${f.width}`}
                        value={row[f.key] || ''}
                        placeholder={f.placeholder}
                        aria-label={`${col.title} ${index + 1} ${f.key}`}
                        onChange={(e) => updateField(col.key, index, f.key, e.target.value)}
                      />
                    ))}
                  </div>
                  <div className="row-controls">
                    {col.hasPerson && (
                      <>
                        <label className="third-check" title="Primera persona singular (I)">
                          <input
                            type="checkbox"
                            checked={Boolean(row.first)}
                            onChange={(e) => updateField(col.key, index, 'first', e.target.checked)}
                          />
                          1.ª
                        </label>
                        <label className="third-check" title="Tercera persona singular (he / she / it)">
                          <input
                            type="checkbox"
                            checked={Boolean(row.third)}
                            onChange={(e) => updateField(col.key, index, 'third', e.target.checked)}
                          />
                          3.ª
                        </label>
                      </>
                    )}
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => removeRow(col.key, index)}
                      disabled={matrix[col.key].length <= 1}
                      title="Quitar fila"
                      aria-label={`Quitar fila ${index + 1} de ${col.title}`}
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="btn btn-ghost btn-small add-row"
              onClick={() => addRow(col.key)}
            >
              + Agregar fila
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}
