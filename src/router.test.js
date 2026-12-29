import { describe, expect, test } from 'bun:test'
import { NAV_ROUTES, pathForTab, resolveTabFromPath, ROUTES, titleForTab } from './router.js'

describe('SPA path router', () => {
  test('maps every route path and ES/EN alias cleanly', () => {
    expect(resolveTabFromPath('/')).toBe('today')
    expect(resolveTabFromPath('/hoy/')).toBe('today')
    expect(resolveTabFromPath('/practica')).toBe('practice')
    expect(resolveTabFromPath('/practice')).toBe('practice')
    expect(resolveTabFromPath('/oido')).toBe('listening')
    expect(resolveTabFromPath('/listening')).toBe('listening')
    expect(resolveTabFromPath('/habla')).toBe('speaking')
    expect(resolveTabFromPath('/speaking')).toBe('speaking')
    expect(resolveTabFromPath('/estudio')).toBe('study')
    expect(resolveTabFromPath('/study')).toBe('study')
    expect(resolveTabFromPath('/examenes')).toBe('exams')
    expect(resolveTabFromPath('/exams')).toBe('exams')
    expect(resolveTabFromPath('/matriz')).toBe('matrix')
    expect(resolveTabFromPath('/matrix')).toBe('matrix')
    expect(resolveTabFromPath('/progreso')).toBe('progress')
    expect(resolveTabFromPath('/progress')).toBe('progress')
    expect(resolveTabFromPath('/docs')).toBe('docs')
    expect(resolveTabFromPath('/ruta-inexistente')).toBe('today')
  })

  test('pathForTab and titleForTab round-trip every registered route', () => {
    const paths = new Set()
    for (const r of ROUTES) {
      expect(pathForTab(r.id)).toBe(r.path)
      expect(resolveTabFromPath(r.path)).toBe(r.id)
      expect(titleForTab(r.id)).toContain('Janulus Studio')
      expect(paths.has(r.path)).toBe(false)
      paths.add(r.path)
    }
    expect(NAV_ROUTES.map((r) => r.id)).toEqual([
      'today',
      'practice',
      'listening',
      'speaking',
      'study',
      'exams',
      'progress',
    ])
    expect(resolveTabFromPath('/matriz')).toBe('matrix')
    expect(resolveTabFromPath('/docs')).toBe('docs')
  })
})
