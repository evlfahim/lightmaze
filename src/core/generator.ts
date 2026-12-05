import type { Color, Dir, Grid, Prism, Target, FloorRule } from './types'
import { mulberry32, range } from './random'
import { traceBeam } from './beam'

export interface GeneratedFloor {
  grid: Grid
  rules: FloorRule[]
  seed: number
  floor: number
}

export const FLOOR_RULES: FloorRule[] = [
  { id: 'fast-beam', name: 'Fast Beam', description: 'Beam travels faster' },
  { id: 'hidden-targets', name: 'Hidden Targets', description: 'Targets are hidden until hit' },
  { id: 'rotating-prisms', name: 'Rotating Prisms', description: 'Rotate prisms spin the beam' },
  { id: 'color-locked-targets', name: 'Color-Locked', description: 'Targets require matching color' },
]

const DIR_VEC: Record<Dir, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 }, down: { dx: 0, dy: 1 }, left: { dx: -1, dy: 0 }, right: { dx: 1, dy: 0 },
}

function turnDir(from: Dir, to: Dir): 'bend-left' | 'bend-right' | null {
  const order: Dir[] = ['right', 'down', 'left', 'up']
  const d = (order.indexOf(to) - order.indexOf(from) + 4) % 4
  if (d === 1) return 'bend-right'
  if (d === 3) return 'bend-left'
  return null
}

/** Build a guaranteed-solvable floor: a path from source to the right edge with bends and targets. */
export function generateFloor(seed: number, floorNum: number): GeneratedFloor {
  const rng = mulberry32(seed)
  const width = 10
  const height = 10
  const mid = range(rng, 3, height - 4)
  const source = { x: 0, y: mid, dir: 'right' as Dir }

  // random walk path; first move is always right
  const path: { x: number; y: number; dir: Dir }[] = [{ x: source.x, y: source.y, dir: 'right' }]
  const visited = new Set<string>([`${source.x},${source.y}`])
  let x = source.x, y = source.y
  for (let i = 0; i < width * 2; i++) {
    if (x >= width - 1) break
    let next: Dir = 'right'
    if (i > 0) {
      const r = rng()
      if (r < 0.35) next = y <= 1 ? 'right' : (rng() < 0.5 ? 'up' : 'down')
      if (next === 'up' && y <= 1) next = 'right'
      if (next === 'down' && y >= height - 2) next = 'right'
    }
    const v = DIR_VEC[next]
    const nx = x + v.dx, ny = y + v.dy
    if (nx < 0 || ny < 0 || nx >= width || ny >= height || visited.has(`${nx},${ny}`)) {
      // force right
      if (x + 1 < width && !visited.has(`${x + 1},${y}`)) {
        path.push({ x: x + 1, y, dir: 'right' })
        visited.add(`${x + 1},${y}`)
        x = x + 1
        continue
      }
      break
    }
    path.push({ x: nx, y: ny, dir: next })
    visited.add(`${nx},${ny}`)
    x = nx; y = ny
  }

  // prisms at turns: cell i turns from path[i].dir to path[i+1].dir
  const prisms: Prism[] = []
  for (let i = 0; i < path.length - 1; i++) {
    const cur = path[i].dir
    const next = path[i + 1].dir
    if (cur !== next) {
      const kind = turnDir(cur, next)
      if (kind) prisms.push({ x: path[i].x, y: path[i].y, kind })
    }
  }

  // targets along path (2-3), not on first cell
  const targetCount = Math.min(range(rng, 2, 3), Math.max(1, path.length - 2))
  const targetCells = new Set<number>()
  let guard = 0
  while (targetCells.size < targetCount && guard++ < 100) {
    const idx = range(rng, 2, path.length - 1)
    targetCells.add(idx)
  }
  const targets: Target[] = [...targetCells].sort((a, b) => a - b).map((idx, i) => ({
    x: path[idx].x, y: path[idx].y, color: 'white' as Color, id: `t${i}`,
  }))

  // walls: sparse, not on path
  const pathSet = new Set(path.map(p => `${p.x},${p.y}`))
  const walls: string[] = []
  for (let wy = 0; wy < height; wy++) {
    for (let wx = 0; wx < width; wx++) {
      if (pathSet.has(`${wx},${wy}`)) continue
      if (rng() < 0.08) walls.push(`${wx},${wy}`)
    }
  }

  // floor rules
  const ruleCount = floorNum <= 1 ? 0 : range(rng, 1, Math.min(2, 1 + Math.floor(floorNum / 3)))
  const rules: FloorRule[] = []
  const rulePool = [...FLOOR_RULES]
  for (let i = 0; i < ruleCount; i++) {
    const idx = Math.floor(rng() * rulePool.length)
    rules.push(rulePool.splice(idx, 1)[0])
  }

  const grid: Grid = { width, height, walls, prisms, targets, source }
  return { grid, rules, seed, floor: floorNum }
}

/** Solvability: beam from source must hit every target within step limit. */
export function isSolvable(grid: Grid): boolean {
  const beams = [{ x: grid.source.x, y: grid.source.y, dir: grid.source.dir, color: 'white' as Color, id: 1 }]
  const result = traceBeam(grid, beams, 500)
  const hitIds = new Set(result.events.filter(e => e.type === 'hit').map(e => (e as { targetId: string }).targetId))
  return grid.targets.every(t => hitIds.has(t.id))
}
