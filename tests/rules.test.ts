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
