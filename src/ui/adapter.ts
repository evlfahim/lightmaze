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
    const r = traceBeam(g, beams, 500)
    this.events = r.events
    this.steps = r.steps
    this.hitIds = [...new Set(r.events.filter(e => e.type === 'hit').map(e => (e as { targetId: string }).targetId))]
    this.score = scoreBeam(r.events, g.targets)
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
