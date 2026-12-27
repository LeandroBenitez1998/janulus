import { invokeJsonSync } from './engine.js'

/** Derives Prof. Julian's live avatar state via Blood/WASM (`janulus_tutor`). */
export function deriveTutorState({ micListening, busy, speaking, feedback, lastError }) {
  const errorCount = (feedback?.topErrors?.length || 0) + (feedback?.spanishCalques?.length || 0)
  return invokeJsonSync('janulus_tutor', {
    op: 'state',
    text: '',
    fallback_lang: 'en',
    lang_mode: 'bilingual',
    tab: '',
    sub_mode: '',
    snapshot: {
      active_level: 'A1',
      placement_level: '',
      placement_pct: 0,
      has_placement: false,
      topic_id: '',
      topic_title: '',
      xp: 0,
      streak: 0,
      today_reps: 0,
      done_blocks: 0,
      srs_total: 0,
      srs_due: 0,
      has_retention: false,
      retention_pct: 0,
      total_attempts: 0,
      mature_count: 0,
      leech_count: 0,
      wb_tracked: 0,
      wb_mastered: 0,
      wb_due: 0,
      strands_formatted: '0 min',
      weakest_strand: '',
      strands_breakdown: [],
      recent_errors: [],
      exams_taken: 0,
      has_best_exam: false,
      best_exam_band: 0,
    },
    avatar: {
      mic_listening: Boolean(micListening),
      busy: Boolean(busy),
      speaking: Boolean(speaking),
      has_feedback: Boolean(feedback),
      last_error: Boolean(lastError),
      error_count: errorCount,
    },
  }).value
}
