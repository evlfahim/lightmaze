import { describe, it, expect } from 'vitest'
import { stepBeam, traceBeam, mixColors } from '../src/core/index'
import type { Grid, Beam } from '../src/core/index'

function makeGrid(overrides: Partial<Grid> = {}): Grid {
  return {
    width: 10, height: 10, walls: [], prisms: [], targets: [],
    source: { x: 0, y: 0, dir: 'right' },
    ...overrides,
  }
}

describe('straight beam', () => {
  it('advances beam one cell per step', () => {
    const g = makeGrid()
    const r = stepBeam(g, [{ x: 0, y: 0, dir: 'right', color: 'white', id: 1 }])
    expect(r.beams).toHaveLength(1)
    expect(r.beams[0]).toMatchObject({ x: 1, y: 0, dir: 'right' })
  })

  it('hits a target and passes through', () => {
    const g = makeGrid({ targets: [{ x: 3, y: 0, color: 'white', id: 't1' }] })
    const r = traceBeam(g, [{ x: 0, y: 0, dir: 'right', color: 'white', id: 1 }])
    expect(r.events.some(e => e.type === 'hit' && e.targetId === 't1')).toBe(true)
    expect(r.events.filter(e => e.type === 'hit')).toHaveLength(1)
  })
})

describe('bend prisms', () => {
  it('bend-left turns beam 90° counterclockwise', () => {
    const g = makeGrid({ prisms: [{ x: 2, y: 0, kind: 'bend-left' }] })
    const r = stepBeam(g, [{ x: 1, y: 0, dir: 'right', color: 'white', id: 1 }])
    expect(r.beams[0]).toMatchObject({ x: 2, y: 0, dir: 'up' })
  })

  it('bend-right turns beam 90° clockwise', () => {
    const g = makeGrid({ prisms: [{ x: 2, y: 0, kind: 'bend-right' }] })
    const r = stepBeam(g, [{ x: 1, y: 0, dir: 'right', color: 'white', id: 1 }])
    expect(r.beams[0]).toMatchObject({ x: 2, y: 0, dir: 'down' })
  })
})

describe('split prism', () => {
  it('splits one beam into two', () => {
    const g = makeGrid({ prisms: [{ x: 2, y: 0, kind: 'split' }] })
    const r = stepBeam(g, [{ x: 1, y: 0, dir: 'right', color: 'white', id: 1 }])
    expect(r.beams).toHaveLength(2)
    expect(r.beams.map(b => b.dir).sort()).toEqual(['right', 'up'])
  })
})

describe('merge prism', () => {
  it('merges two beams into one with mixed color', () => {
    const g = makeGrid({ prisms: [{ x: 2, y: 1, kind: 'merge' }] })
    const beams: Beam[] = [
      { x: 2, y: 0, dir: 'down', color: 'red', id: 1 },
      { x: 1, y: 1, dir: 'right', color: 'green', id: 2 },
    ]
    const r = stepBeam(g, beams)
    expect(r.beams).toHaveLength(1)
    expect(r.beams[0]).toMatchObject({ x: 2, y: 1, color: 'yellow' })
  })
})

describe('color-mix prism', () => {
  it('mixes beam color with prism color', () => {
    const g = makeGrid({ prisms: [{ x: 2, y: 0, kind: 'color-mix', color: 'blue' }] })
    const r = stepBeam(g, [{ x: 1, y: 0, dir: 'right', color: 'red', id: 1 }])
    expect(r.beams[0].color).toBe('magenta')
  })
})

describe('mixColors', () => {
  it('mixes primaries', () => {
    expect(mixColors('red', 'green')).toBe('yellow')
    expect(mixColors('red', 'blue')).toBe('magenta')
    expect(mixColors('green', 'blue')).toBe('cyan')
  })
  it('white is neutral', () => {
    expect(mixColors('white', 'red')).toBe('red')
  })
})
