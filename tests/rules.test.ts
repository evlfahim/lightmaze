import { describe, it, expect } from 'vitest'
import { stepBeam, traceBeam, scoreBeam } from '../src/core/index'
import type { Grid, Beam } from '../src/core/index'

function makeGrid(overrides: Partial<Grid> = {}): Grid {
  return {
    width: 10, height: 10, walls: [], prisms: [], targets: [],
    source: { x: 0, y: 0, dir: 'right' },
    ...overrides,
  }
}

describe('fast-beam rule', () => {
  it('advances 2 cells per step', () => {
    const g = makeGrid()
    const r = stepBeam(g, [{ x: 0, y: 0, dir: 'right', color: 'white', id: 1 }], { fastBeam: true })
    expect(r.beams[0]).toMatchObject({ x: 2, y: 0 })
  })
  it('traceBeam with fastBeam covers more ground', () => {
    const g = makeGrid({ targets: [{ x: 5, y: 0, color: 'white', id: 't1' }] })
    const r = traceBeam(g, [{ x: 0, y: 0, dir: 'right', color: 'white', id: 1 }], 200, { fastBeam: true })
    expect(r.events.some(e => e.type === 'hit' && e.targetId === 't1')).toBe(true)
    expect(r.steps).toBeLessThan(traceBeam(g, [{ x: 0, y: 0, dir: 'right', color: 'white', id: 1 }], 200).steps)
  })
})

describe('rotating-prisms rule', () => {
  it('rotate prism turns beam by step%4 turns when rotating', () => {
    const g = makeGrid({ prisms: [{ x: 2, y: 0, kind: 'rotate' }] })
    const r = stepBeam(g, [{ x: 1, y: 0, dir: 'right', color: 'white', id: 1 }], { rotating: true, step: 1 })
    expect(r.beams[0].dir).toBe('down')
  })
  it('rotate prism turns beam by 1 turn when not rotating', () => {
    const g = makeGrid({ prisms: [{ x: 2, y: 0, kind: 'rotate' }] })
    const r = stepBeam(g, [{ x: 1, y: 0, dir: 'right', color: 'white', id: 1 }])
    expect(r.beams[0].dir).toBe('down')
  })
  it('rotating prisms change direction across steps', () => {
    const g = makeGrid({ prisms: [{ x: 2, y: 0, kind: 'rotate' }] })
    const r1 = stepBeam(g, [{ x: 1, y: 0, dir: 'right', color: 'white', id: 1 }], { rotating: true, step: 0 })
    const r2 = stepBeam(g, [{ x: 1, y: 0, dir: 'right', color: 'white', id: 1 }], { rotating: true, step: 2 })
    expect(r1.beams[0].dir).toBe('right')
    expect(r2.beams[0].dir).toBe('left')
  })
})

describe('color-locked-targets rule', () => {
  it('only counts hits whose color matches the target color', () => {
    const targets = [{ x: 1, y: 0, color: 'red', id: 't1' }]
    const events = [
      { type: 'hit', targetId: 't1', color: 'blue', x: 1, y: 0 } as const,
      { type: 'hit', targetId: 't1', color: 'red', x: 1, y: 0 } as const,
    ]
    const r = scoreBeam(events as never, targets, { colorLocked: true })
    expect(r.hits).toBe(1)
    expect(r.resonanceHits).toBe(1)
  })
  it('without colorLocked, all hits count', () => {
    const targets = [{ x: 1, y: 0, color: 'red', id: 't1' }]
    const events = [{ type: 'hit', targetId: 't1', color: 'blue', x: 1, y: 0 } as const]
    const r = scoreBeam(events as never, targets)
    expect(r.hits).toBe(1)
    expect(r.resonanceHits).toBe(0)
  })
})

describe('color-locked-targets wiring (adapter/plugin)', () => {
  it('GameAdapter passes colorLocked to scoring when rule present', async () => {
    const { GameAdapter } = await import('../src/ui/adapter')
    // find a seed/floor with the rule
    let found = false
    for (let seed = 1; seed < 200 && !found; seed++) {
      const g = new GameAdapter(seed, 3)
      if (g.floor.rules.some(r => r.id === 'color-locked-targets')) {
        g.fire()
        // score should only count matching-color hits; verify via direct scoreBeam
        const { scoreBeam } = await import('../src/core')
        const direct = scoreBeam(g.events, g.grid.targets, { colorLocked: true })
        expect(g.score!.hits).toBe(direct.hits)
        found = true
      }
    }
    expect(found).toBe(true)
  })

  it('plugin createGame passes colorLocked to scoring', async () => {
    const { createGame } = await import('../src/core')
    const { scoreBeam } = await import('../src/core')
    let found = false
    for (let seed = 1; seed < 200 && !found; seed++) {
      const game = createGame(seed, 3)
      if (game.getState().rules.some(r => r.id === 'color-locked-targets')) {
        const r = game.fire()
        const direct = scoreBeam(game.getState().events, game.getState().grid.targets, { colorLocked: true })
        expect(r.hits).toBe(direct.hits)
        found = true
      }
    }
    expect(found).toBe(true)
  })
})
