import type { Color } from '../core'

export type TargetShape = 'diamond' | 'circle' | 'triangle' | 'square' | 'hexagon' | 'star' | 'cross'

/** Colorblind-safe: every target color gets a distinct shape (not just hue). */
export function shapeForColor(color: Color): TargetShape {
  const map: Record<Color, TargetShape> = {
    red: 'diamond',
    green: 'circle',
    blue: 'triangle',
    white: 'square',
    yellow: 'hexagon',
    magenta: 'star',
    cyan: 'cross',
  }
  return map[color] ?? 'diamond'
}

export interface Palette {
  bg: string
  grid: string
  wall: string
  targetFill: string
  targetStroke: string
  prismFill: string
  prismStroke: string
  prismIcon: string
  source: string
  aim: string
  text: string
}

export const DEFAULT_PALETTE: Palette = {
  bg: '#0d0f1a', grid: '#1e2233', wall: '#3a3f5c',
  targetFill: '#2a2f45', targetStroke: '#5a6080',
  prismFill: '#1a1e30', prismStroke: '#7c86ff', prismIcon: '#aab2ff',
  source: '#ffe14d', aim: '#ffe14d', text: '#8a90b0',
}

export const HIGH_CONTRAST_PALETTE: Palette = {
  bg: '#000000', grid: '#3a3a3a', wall: '#8a8a8a',
  targetFill: '#1a1a1a', targetStroke: '#ffffff',
  prismFill: '#000000', prismStroke: '#ffffff', prismIcon: '#ffffff',
  source: '#ffff00', aim: '#ffff00', text: '#ffffff',
}

export function paletteFor(highContrast: boolean): Palette {
  return highContrast ? HIGH_CONTRAST_PALETTE : DEFAULT_PALETTE
}

/** Read reduced-motion preference from a matchMedia-like object. */
export function readReducedMotion(mq: { matches: boolean } | null | undefined): boolean {
  return !!mq && mq.matches
}

/** Read persisted high-contrast preference; null/undefined storage => false. */
export function readHighContrast(storage: { getItem(k: string): string | null } | null | undefined): boolean {
  if (!storage) return false
  return storage.getItem('lm-contrast') === '1'
}

/** Read persisted reduced-motion preference; null/undefined storage => null (fall back to media query). */
export function readReducedMotionPref(storage: { getItem(k: string): string | null } | null | undefined): boolean | null {
  if (!storage) return null
  const v = storage.getItem('lm-motion')
  if (v === '1') return true
  if (v === '0') return false
  return null
}
