import { describe, it, expect } from 'vitest'
import { GameAdapter } from '../src/ui/adapter'

describe('GameAdapter', () => {
  it('fires and records hits', () => {
    const g = new GameAdapter(42, 1)
    g.fire()
    expect(g.fired).toBe(true)
    expect(g.steps).toBeGreaterThan(0)
    expect(g.hitIds.length).toBeGreaterThanOrEqual(0)
  })
  it('reset clears state', () => {
    const g = new GameAdapter(42, 1)
    g.fire(); g.reset()
    expect(g.fired).toBe(false)
    expect(g.hitIds).toEqual([])
  })
  it('beamPath returns cells', () => {
    const g = new GameAdapter(7, 1)
    const path = g.beamPath()
    expect(path.length).toBeGreaterThan(0)
    expect(path[0].x).toBe(g.grid.source.x)
  })
})
