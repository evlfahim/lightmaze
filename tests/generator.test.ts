import { describe, it, expect } from 'vitest'
import { generateFloor, isSolvable } from '../src/core/generator'
import { mulberry32 } from '../src/core/random'

describe('mulberry32', () => {
  it('is deterministic', () => {
    const a = mulberry32(42), b = mulberry32(42)
    for (let i = 0; i < 10; i++) expect(a()).toBe(b())
  })
  it('produces values in [0,1)', () => {
    const r = mulberry32(1)
    for (let i = 0; i < 100; i++) { const v = r(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1) }
  })
})

describe('generateFloor', () => {
  it('is deterministic for a seed', () => {
    const a = generateFloor(7, 1), b = generateFloor(7, 1)
    expect(a.grid).toEqual(b.grid)
  })
  it('generates 200 floors that are solvable', () => {
    let unsolvable = 0
    for (let i = 0; i < 200; i++) {
      const f = generateFloor(1000 + i, 1 + (i % 5))
      if (!isSolvable(f.grid, f.rules)) {
        unsolvable++
        console.log('unsolvable floor', i, 'seed', 1000 + i, 'floor', 1 + (i % 5), JSON.stringify(f.grid))
      }
    }
    expect(unsolvable).toBe(0)
  })
})
