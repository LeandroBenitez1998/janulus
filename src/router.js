/**
 * Lightweight dependency-free SPA router for Janulus Studio.
 * Maps every section tab to a clean "/" URL path with History API support
 * (pushState, back/forward popstate, direct deep-links, and ES/EN aliases).
 */

export const ROUTES = [
  { id: 'today', label: 'Hoy', path: '/', title: 'Hoy · Janulus Studio', aliases: ['/hoy', '/today'] },
  { id: 'practice', label: 'Práctica', path: '/practica', title: 'Práctica · Janulus Studio', aliases: ['/practice'] },
  { id: 'listening', label: 'Oído', path: '/oido', title: 'Oído · Janulus Studio', aliases: ['/listening'] },
  { id: 'speaking', label: 'Habla', path: '/habla', title: 'Habla · Janulus Studio', aliases: ['/speaking'] },
  { id: 'study', label: 'Estudio', path: '/estudio', title: 'Estudio · Janulus Studio', aliases: ['/study'] },
  { id: 'exams', label: 'Exámenes', path: '/examenes', title: 'Exámenes · Janulus Studio', aliases: ['/exams'] },
  { id: 'matrix', label: 'Matriz', path: '/matriz', title: 'Matriz · Janulus Studio', aliases: ['/matrix'] },
  { id: 'progress', label: 'Progreso', path: '/progreso', title: 'Progreso · Janulus Studio', aliases: ['/progress'] },
  { id: 'docs', label: 'Docs', path: '/docs', title: 'Docs · Janulus Studio', aliases: ['/documentacion'] },
]

const BY_ID = new Map(ROUTES.map((r) => [r.id, r]))

function normalizePath(pathname = '/') {
  const cleaned = String(pathname || '/').split('?')[0].split('#')[0].replace(/\/+$/, '').toLowerCase()
  return cleaned || '/'
}

export function resolveTabFromPath(pathname = '/') {
  const p = normalizePath(pathname)
  for (const r of ROUTES) {
    if (p === r.path) return r.id
    if (r.aliases.includes(p)) return r.id
  }
  return 'today'
}

export function pathForTab(tabId) {
  return BY_ID.get(tabId)?.path || '/'
}

export function titleForTab(tabId) {
  return BY_ID.get(tabId)?.title || 'Janulus Studio'
}

export function navigateToTab(tabId, { replace = false } = {}) {
  if (typeof window === 'undefined') return
  const target = pathForTab(tabId)
  if (window.location.pathname !== target) {
    const fn = replace ? window.history.replaceState : window.history.pushState
    fn.call(window.history, { tab: tabId }, '', target)
  }
  document.title = titleForTab(tabId)
}
