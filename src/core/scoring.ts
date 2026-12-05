import type { BeamEvent, Color, Target } from './types'

export interface ScoreResult {
  score: number
  hits: number
  combo: number
  maxCombo: number
  resonanceHits: number
}

/**
 * Score a fired beam.
 * - Each target hit: 100 base.
 * - Color resonance: beam color matches target color => doubled (200).
 * - Combo: consecutive hits of the same color increment combo; each combo step adds 50 * combo.
 */
export function scoreBeam(events: BeamEvent[], targets: Target[]): ScoreResult {
  const targetById = new Map(targets.map(t => [t.id, t]))
  const hits = events.filter(e => e.type === 'hit') as Extract<BeamEvent, { type: 'hit' }>[]
  let score = 0
  let combo = 0
  let maxCombo = 0
  let lastColor: Color | null = null
  let resonanceHits = 0

  for (const h of hits) {
    const target = targetById.get(h.targetId)
    const resonant = target ? target.color === h.color : false
    if (resonant) resonanceHits++
    let pts = resonant ? 200 : 100
    if (lastColor !== null && h.color === lastColor) combo++
    else combo = 1
    maxCombo = Math.max(maxCombo, combo)
    pts += 50 * (combo - 1)
    score += pts
    lastColor = h.color
  }

  return { score, hits: hits.length, combo, maxCombo, resonanceHits }
}
