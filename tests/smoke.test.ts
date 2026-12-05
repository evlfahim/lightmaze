import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { generateFloor, isSolvable, traceBeam, scoreBeam, createGame, draftUpgrades, recordFire, nextFloor, isBossFloor } from '../src/core'

describe('end-to-end', () => {
  it('generates solvable floors across a range of seeds and floors', () => {
    for (let floor = 1; floor <= 5; floor++) {
      for (let seed = 1; seed <= 10; seed++) {
        const f = generateFloor(seed, floor)
        expect(isSolvable(f.grid, f.rules)).toBe(true)
        expect(f.grid.targets.length).toBeGreaterThan(0)
      }
    }
  })

  it('traces a beam and scores it without errors', () => {
    const f = generateFloor(7, 2)
    const beams = [{ x: f.grid.source.x, y: f.grid.source.y, dir: f.grid.source.dir, color: 'white' as const, id: 1 }]
    const trace = traceBeam(f.grid, beams, 500)
    expect(trace.steps).toBeGreaterThan(0)
    const score = scoreBeam(trace.events, f.grid.targets)
    expect(score.hits).toBeGreaterThan(0)
    expect(score.score).toBeGreaterThan(0)
  })

  it('plugin createGame fires and records run state', () => {
    const game = createGame(42, 3)
    game.aim('right')
    const result = game.fire()
    expect(result.hits).toBeGreaterThan(0)
    const state = game.getState()
    expect(state.fired).toBe(true)
    expect(state.run.score).toBeGreaterThan(0)
    expect(state.run.crystals).toBeGreaterThan(0)
  })

  it('roguelike loop: draft, boss floor, nextFloor reset', () => {
    expect(isBossFloor(3)).toBe(true)
    expect(isBossFloor(2)).toBe(false)
    const draft = draftUpgrades(1, 1, [])
    expect(draft.length).toBeGreaterThan(0)
    expect(draft.length).toBeLessThanOrEqual(3)
    const game = createGame(9, 3)
    game.fire()
    const after = game.getState().run
    const next = nextFloor(after)
    expect(next.floor).toBe(4)
    expect(next.fired).toBe(false)
    expect(next.rewindsLeft).toBeGreaterThan(0)
  })

  it('solver CLI exits 0 on valid args and 2 on invalid', () => {
    const out = execFileSync('npx', ['tsx', 'scripts/solve.ts', '--count', '3'], { encoding: 'utf8' })
    expect(out).toMatch(/3\/3 floors solvable/)
    let code = 0
    try {
      execFileSync('npx', ['tsx', 'scripts/solve.ts', '--count', '0'], { encoding: 'utf8', stdio: 'pipe' })
    } catch (e: any) { code = e.status }
    expect(code).toBe(2)
  })
})
