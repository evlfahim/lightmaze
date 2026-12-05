import { generateFloor, traceBeam, stepBeam, scoreBeam, type GeneratedFloor, type Beam, type Dir, type Grid, type BeamEvent, type ScoreResult } from '../core'

export interface BeamPathCell { x: number; y: number; dir: Dir; color: string }

export class GameAdapter {
  floor: GeneratedFloor
  aim: Dir
  fired = false
  events: BeamEvent[] = []
  steps = 0
  hitIds: string[] = []
  score: ScoreResult | null = null

  constructor(seed: number, floorNum: number) {
    this.floor = generateFloor(seed, floorNum)
    this.aim = this.floor.grid.source.dir
  }

  get grid(): Grid { return this.floor.grid }

  setAim(dir: Dir) { if (!this.fired) this.aim = dir }

  fire() {
    const g = this.grid
    const beams: Beam[] = [{ x: g.source.x, y: g.source.y, dir: this.aim, color: 'white', id: 1 }]
    const r = traceBeam(g, beams, 500, { fastBeam: this.floor.rules.some(r => r.id === 'fast-beam'), rotating: this.floor.rules.some(r => r.id === 'rotating-prisms') })
    this.events = r.events
    this.steps = r.steps
    this.hitIds = [...new Set(r.events.filter(e => e.type === 'hit').map(e => (e as { targetId: string }).targetId))]
    this.score = scoreBeam(r.events, g.targets, { colorLocked: this.floor.rules.some(r => r.id === 'color-locked-targets') })
    this.fired = true
  }

  reset() {
    this.fired = false
    this.events = []
    this.steps = 0
    this.hitIds = []
    this.aim = this.grid.source.dir
  }

  /** Record the beam path cell-by-cell for animation. */
  beamPath(): BeamPathCell[] {
    const g = this.grid
    let current: Beam[] = [{ x: g.source.x, y: g.source.y, dir: this.aim, color: 'white', id: 1 }]
    const path: BeamPathCell[] = []
    for (let i = 0; i < 500 && current.length > 0; i++) {
      for (const b of current) path.push({ x: b.x, y: b.y, dir: b.dir, color: b.color })
      const r = stepBeam(g, current)
      current = r.beams
    }
    return path
  }
}

import { createRun, draftUpgrades, applyUpgrade, rewind as coreRewind, burst as coreBurst, recordFire, nextFloor, isBossFloor, bossBonus, type RunState } from '../core'

export class RunAdapter {
  state: RunState
  constructor(seed: number, floor = 1) { this.state = createRun(seed, floor) }
  draft(owned: string[] = this.state.upgrades) { return draftUpgrades(this.state.seed, this.state.floor, owned) }
  pick(id: string) { this.state = applyUpgrade(this.state, id) }
  rewind() { const r = coreRewind(this.state); this.state = r.state; return r.used }
  burst() { const r = coreBurst(this.state); this.state = r.state; return r.used }
  recordFire(result: import('../core').ScoreResult, targetCount: number) {
    this.state = recordFire(this.state, result, targetCount)
    if (isBossFloor(this.state.floor)) this.state = { ...this.state, score: this.state.score + bossBonus(this.state.floor) }
  }
  next() { this.state = nextFloor(this.state) }
}
