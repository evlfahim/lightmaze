import type { Beam, Color, Dir, Grid, Prism, BeamEvent } from './types'

export const DIRS: Record<Dir, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
}

export function rotateDir(dir: Dir, turns: number): Dir {
  const order: Dir[] = ['right', 'down', 'left', 'up']
  const i = order.indexOf(dir)
  return order[(i + turns + 4) % 4]
}

export function mixColors(a: Color, b: Color): Color {
  if (a === b) return a
  const set = new Set([a, b])
  if (set.has('white')) return a === 'white' ? b : a
  if (set.has('red') && set.has('green')) return 'yellow'
  if (set.has('red') && set.has('blue')) return 'magenta'
  if (set.has('green') && set.has('blue')) return 'cyan'
  return 'white'
}

export function reflectDir(dir: Dir, kind: 'mirror-slash' | 'mirror-backslash'): Dir {
  if (kind === 'mirror-slash') {
    if (dir === 'up') return 'right'
    if (dir === 'right') return 'up'
    if (dir === 'down') return 'left'
    return 'down'
  }
  if (dir === 'up') return 'left'
  if (dir === 'left') return 'up'
  if (dir === 'down') return 'right'
  return 'left'
}

export interface StepResult {
  beams: Beam[]
  events: BeamEvent[]
}

export interface StepOptions {
  /** fast-beam rule: beam advances 2 cells per step */
  fastBeam?: boolean
  /** rotating-prisms rule: rotate prisms spin the beam by (step % 4) turns */
  rotating?: boolean
  /** current step index (used by rotating prisms) */
  step?: number
}

function prismAt(grid: Grid, x: number, y: number): Prism | undefined {
  return grid.prisms.find(p => p.x === x && p.y === y)
}

function targetAt(grid: Grid, x: number, y: number) {
  return grid.targets.find(t => t.x === x && t.y === y)
}

function isWall(grid: Grid, x: number, y: number): boolean {
  return grid.walls.includes(`${x},${y}`)
}

function advanceOnce(grid: Grid, beams: Beam[], events: BeamEvent[], opts: StepOptions): Beam[] {
  const next: Beam[] = []
  const destinations = beams.map(b => {
    const d = DIRS[b.dir]
    return { beam: b, nx: b.x + d.dx, ny: b.y + d.dy }
  })
  const groups = new Map<string, typeof destinations>()
  for (const d of destinations) {
    const key = `${d.nx},${d.ny}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(d)
  }
  for (const [, group] of groups) {
    const { nx, ny } = group[0]
    if (nx < 0 || ny < 0 || nx >= grid.width || ny >= grid.height) {
      for (const _ of group) events.push({ type: 'blocked', x: nx, y: ny })
      continue
    }
    if (isWall(grid, nx, ny)) {
      for (const _ of group) events.push({ type: 'blocked', x: nx, y: ny })
      continue
    }
    const target = targetAt(grid, nx, ny)
    const prism = prismAt(grid, nx, ny)
    if (target) {
      for (const g of group) events.push({ type: 'hit', targetId: target.id, color: g.beam.color, x: nx, y: ny })
    }
    if (prism) {
      events.push({ type: 'prism', kind: prism.kind, x: nx, y: ny })
      if (prism.kind === 'merge') {
        let color = group[0].beam.color
        for (let i = 1; i < group.length; i++) color = mixColors(color, group[i].beam.color)
        events.push({ type: 'merge', x: nx, y: ny, color })
        next.push({ x: nx, y: ny, dir: group[0].beam.dir, color, id: group[0].beam.id })
        continue
      }
      if (prism.kind === 'split') {
        for (const g of group) {
          events.push({ type: 'split', x: nx, y: ny })
          next.push({ x: nx, y: ny, dir: g.beam.dir, color: g.beam.color, id: g.beam.id })
          next.push({ x: nx, y: ny, dir: rotateDir(g.beam.dir, -1), color: g.beam.color, id: g.beam.id + 1000 })
        }
        continue
      }
      if (prism.kind === 'color-mix') {
        const prismColor = prism.color ?? 'white'
        for (const g of group) {
          const color = mixColors(g.beam.color, prismColor)
          events.push({ type: 'mix', x: nx, y: ny, color })
          next.push({ x: nx, y: ny, dir: g.beam.dir, color, id: g.beam.id })
        }
        continue
      }
      for (const g of group) {
        let dir = g.beam.dir
        if (prism.kind === 'bend-left') dir = rotateDir(dir, -1)
        else if (prism.kind === 'bend-right') dir = rotateDir(dir, 1)
        else if (prism.kind === 'rotate') {
          const turns = opts.rotating ? (opts.step ?? 0) % 4 : 1
          dir = rotateDir(dir, turns)
        } else if (prism.kind === 'mirror-slash' || prism.kind === 'mirror-backslash') dir = reflectDir(dir, prism.kind)
        next.push({ x: nx, y: ny, dir, color: g.beam.color, id: g.beam.id })
      }
      continue
    }
    if (target) {
      for (const g of group) next.push({ x: nx, y: ny, dir: g.beam.dir, color: g.beam.color, id: g.beam.id })
      continue
    }
    for (const g of group) next.push({ x: nx, y: ny, dir: g.beam.dir, color: g.beam.color, id: g.beam.id })
  }
  return next
}

/** Advance all beams one cell (or 2 cells with fastBeam). Pure: no mutation of inputs. */
export function stepBeam(grid: Grid, beams: Beam[], opts: StepOptions = {}): StepResult {
  const events: BeamEvent[] = []
  let current = beams
  const cells = opts.fastBeam ? 2 : 1
  for (let i = 0; i < cells; i++) {
    current = advanceOnce(grid, current, events, opts)
    if (current.length === 0) break
  }
  return { beams: current, events }
}

/** Run beams until they all terminate or maxSteps reached. Returns events and final beams. */
export function traceBeam(grid: Grid, beams: Beam[], maxSteps = 200, opts: StepOptions = {}): StepResult & { steps: number } {
  const allEvents: BeamEvent[] = []
  let current = beams
  let steps = 0
  while (current.length > 0 && steps < maxSteps) {
    const r = stepBeam(grid, current, { ...opts, step: steps })
    allEvents.push(...r.events)
    current = r.beams
    steps++
  }
  return { beams: current, events: allEvents, steps }
}
