import { describe, it, expect } from 'vitest'
import { scoreBeam } from '../src/core/scoring'
import { loadStats, saveStats, recordFloor, DEFAULT_STATS, STATS_KEY } from '../src/core/stats'
import type { BeamEvent, Target } from '../src/core/types'

const targets: Target[] = [
  { x: 1, y: 1, color: 'white', id: 'a' },
  { x: 2, y: 2, color: 'red', id: 'b' },
]

describe('scoreBeam', () => {
  it('scores base hits without resonance', () => {
    const events: BeamEvent[] = [{ type: 'hit', targetId: 'b', color: 'blue', x: 2, y: 2 }]
    const r = scoreBeam(events, targets)
    expect(r.score).toBe(100)
    expect(r.hits).toBe(1)
    expect(r.resonanceHits).toBe(0)
  })
  it('doubles resonant hits', () => {
    const events: BeamEvent[] = [{ type: 'hit', targetId: 'b', color: 'red', x: 2, y: 2 }]
    const r = scoreBeam(events, targets)
    expect(r.score).toBe(200)
    expect(r.resonanceHits).toBe(1)
  })
  it('builds combo for consecutive same-color hits', () => {
    const events: BeamEvent[] = [
      { type: 'hit', targetId: 'a', color: 'white', x: 1, y: 1 },
      { type: 'hit', targetId: 'b', color: 'white', x: 2, y: 2 },
      { type: 'hit', targetId: 'a', color: 'white', x: 1, y: 1 },
    ]
    const r = scoreBeam(events, targets)
    expect(r.maxCombo).toBe(3)
    expect(r.score).toBe(200 + 150 + 300)
  })
  it('resets combo on color change', () => {
    const events: BeamEvent[] = [
      { type: 'hit', targetId: 'a', color: 'white', x: 1, y: 1 },
      { type: 'hit', targetId: 'b', color: 'red', x: 2, y: 2 },
    ]
    const r = scoreBeam(events, targets)
    expect(r.maxCombo).toBe(1)
  })
})

describe('stats persistence', () => {
  function memStorage() {
    const m = new Map<string, string>()
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, _m: m }
  }
  it('loads defaults when empty', () => {
    expect(loadStats(memStorage())).toEqual(DEFAULT_STATS)
  })
  it('round-trips through storage', () => {
    const s = memStorage()
    const stats = { bestFloor: 3, totalCrystals: 7, longestCombo: 4, runs: 2 }
    saveStats(s, stats)
    expect(loadStats(s)).toEqual(stats)
  })
  it('recordFloor merges and accumulates', () => {
    const s = recordFloor(DEFAULT_STATS, 2, 3, 2)
    expect(s.bestFloor).toBe(2)
    expect(s.totalCrystals).toBe(3)
    expect(s.longestCombo).toBe(2)
    expect(s.runs).toBe(1)
    const s2 = recordFloor(s, 1, 2, 5)
    expect(s2.bestFloor).toBe(2)
    expect(s2.totalCrystals).toBe(5)
    expect(s2.longestCombo).toBe(5)
    expect(s2.runs).toBe(2)
  })
  it('handles corrupt storage', () => {
    const s = memStorage()
    s.setItem(STATS_KEY, 'not-json')
    expect(loadStats(s)).toEqual(DEFAULT_STATS)
  })
})
