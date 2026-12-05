import { generateFloor, type GeneratedFloor } from './generator'
import { traceBeam, stepBeam } from './beam'
import { scoreBeam, type ScoreResult } from './scoring'
import { createRun, applyUpgrade, recordFire, type RunState } from './roguelike'
import type { Beam, Dir, Grid, BeamEvent } from './types'

export interface GameState {
  seed: number
  floor: number
  grid: Grid
  rules: GeneratedFloor['rules']
  aim: Dir
  fired: boolean
  events: BeamEvent[]
  steps: number
  hitIds: string[]
  score: ScoreResult | null
  run: RunState
}

export interface GameHandle {
  getState(): GameState
  aim(dir: Dir): void
  fire(): ScoreResult
  step(): void
  applyUpgrade(id: string): void
  reset(): void
}

/**
 * Plugin entry point: a small, DOM-free API for embedding LightMaze.
 * Usage:
 *   const game = createGame(seed, floor)
 *   game.aim('up'); const result = game.fire()
 */
export function createGame(seed: number, floor = 1): GameHandle {
  const generated = generateFloor(seed, floor)
  const grid = generated.grid
  let aim = grid.source.dir
  let fired = false
  let events: BeamEvent[] = []
  let steps = 0
  let hitIds: string[] = []
  let score: ScoreResult | null = null
  let run = createRun(seed, floor)

  function currentBeams(): Beam[] {
    return [{ x: grid.source.x, y: grid.source.y, dir: aim, color: 'white', id: 1 }]
  }

  return {
    getState(): GameState {
      return {
        seed, floor, grid, rules: generated.rules, aim, fired,
        events, steps, hitIds, score, run,
      }
    },
    aim(dir: Dir) {
      if (!fired) aim = dir
    },
    fire(): ScoreResult {
      const fastBeam = generated.rules.some(r => r.id === 'fast-beam') || run.upgrades.includes('fast-beam')
      const r = traceBeam(grid, currentBeams(), 500, { fastBeam, rotating: generated.rules.some(r => r.id === 'rotating-prisms') })
      events = r.events
      steps = r.steps
      hitIds = [...new Set(r.events.filter(e => e.type === 'hit').map(e => (e as { targetId: string }).targetId))]
      score = scoreBeam(r.events, grid.targets, { colorLocked: generated.rules.some(r => r.id === 'color-locked-targets') })
      fired = true
      run = recordFire(run, score, grid.targets.length)
      return score
    },
    step() {
      // advance one beam cell without committing a fire (preview)
      const r = stepBeam(grid, currentBeams())
      events = r.events
    },
    applyUpgrade(id: string) {
      run = applyUpgrade(run, id)
    },
    reset() {
      fired = false
      events = []
      steps = 0
      hitIds = []
      score = null
      aim = grid.source.dir
    },
  }
}
