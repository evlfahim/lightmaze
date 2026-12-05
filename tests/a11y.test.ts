import { describe, it, expect } from 'vitest'
import { shapeForColor, paletteFor, readReducedMotion, readHighContrast, readReducedMotionPref } from '../src/ui/a11y'
import { t } from '../src/ui/i18n'
import type { Color } from '../src/core'

describe('a11y', () => {
  it('assigns a distinct shape per color', () => {
    const colors: Color[] = ['red', 'green', 'blue', 'white', 'yellow', 'magenta', 'cyan']
    const shapes = new Set(colors.map(shapeForColor))
    expect(shapes.size).toBe(colors.length)
  })

  it('high-contrast palette differs from default', () => {
    const d = paletteFor(false), h = paletteFor(true)
    expect(d.bg).not.toBe(h.bg)
    expect(h.bg).toBe('#000000')
  })

  it('reads reduced-motion from matchMedia-like object', () => {
    expect(readReducedMotion({ matches: true })).toBe(true)
    expect(readReducedMotion({ matches: false })).toBe(false)
    expect(readReducedMotion(null)).toBe(false)
  })

  it('reads persisted high-contrast and motion prefs', () => {
    const store = new Map<string, string>()
    const storage = { getItem: (k: string) => store.get(k) ?? null }
    expect(readHighContrast(storage)).toBe(false)
    store.set('lm-contrast', '1')
    expect(readHighContrast(storage)).toBe(true)
    expect(readReducedMotionPref(storage)).toBeNull()
    store.set('lm-motion', '1')
    expect(readReducedMotionPref(storage)).toBe(true)
    store.set('lm-motion', '0')
    expect(readReducedMotionPref(storage)).toBe(false)
  })

  it('i18n has a11y strings in both languages', () => {
    for (const lang of ['en', 'zh'] as const) {
      expect(t(lang, 'contrast')).toBeTruthy()
      expect(t(lang, 'motion')).toBeTruthy()
      expect(t(lang, 'next')).toBeTruthy()
      expect(t(lang, 'targetsHidden')).toBeTruthy()
      expect(t(lang, 'boss')).toBeTruthy()
    }
  })
})
