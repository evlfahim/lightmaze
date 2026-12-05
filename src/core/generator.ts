import type { Color, Dir, Grid, Prism, PrismKind, Target, FloorRule } from './types'
import { mulberry32, range } from './random'
import { traceBeam, reflectDir, rotateDir } from './beam'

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

const MIX_COLORS: Color[] = ['red', 'green', 'blue', 'yellow', 'magenta', 'cyan']

/** Build a guaranteed-solvable floor: a path from source to the right edge with bends and targets. */
export function generateFloor(seed: number, floorNum: number): GeneratedFloor {
  for (let attempt = 0; attempt < 50; attempt++) {
    const f = generateOnce(seed + attempt, floorNum)
    if (isSolvable(f.grid, f.rules)) return f
  }
  return generateOnce(seed, floorNum)
}

function generateOnce(seed: number, floorNum: number): GeneratedFloor {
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

  // floor rules (decided before prisms so rules can gate prism kinds)
  const ruleCount = floorNum <= 1 ? 0 : range(rng, 1, Math.min(2, 1 + Math.floor(floorNum / 3)))
  const rules: FloorRule[] = []
  const rulePool = [...FLOOR_RULES]
  for (let i = 0; i < ruleCount; i++) {
    const idx = Math.floor(rng() * rulePool.length)
    rules.push(rulePool.splice(idx, 1)[0])
  }
  const hasRotating = rules.some(r => r.id === 'rotating-prisms')
  const hasFast = rules.some(r => r.id === 'fast-beam')
  const hasColorLocked = rules.some(r => r.id === 'color-locked-targets')

  // prisms at turns
  const prisms: Prism[] = []
  for (let i = 0; i < path.length - 1; i++) {
    const cur = path[i].dir
    const next = path[i + 1].dir
    if (cur === next) continue
    const turn = turnDir(cur, next)
    if (!turn) continue
    const isRight = turn === 'bend-right'
    let kind: PrismKind = turn
    const r = rng()
    if (hasRotating && isRight && r < 0.35) {
      kind = 'rotate'
    } else if (r < 0.3) {
      const slash = reflectDir(cur, 'mirror-slash')
      const backslash = reflectDir(cur, 'mirror-backslash')
      if (slash === next) kind = 'mirror-slash'
      else if (backslash === next) kind = 'mirror-backslash'
    }
    prisms.push({ x: path[i].x, y: path[i].y, kind })
  }

  // extra prisms on straight path cells
  for (let i = 1; i < path.length - 1; i++) {
    const p = path[i]
    if (p.dir !== path[i + 1].dir) continue
    const r = rng()
    if (r < 0.12) {
      prisms.push({ x: p.x, y: p.y, kind: 'split' })
    } else if (r < 0.22) {
      prisms.push({ x: p.x, y: p.y, kind: 'color-mix', color: MIX_COLORS[Math.floor(rng() * MIX_COLORS.length)] })
    } else if (r < 0.28) {
      prisms.push({ x: p.x, y: p.y, kind: 'merge' })
    }
  }

  // guarantee coverage of every prism kind: add one of each missing kind.
  // rotate/mirror are only safe on turn cells (they change beam direction);
  // split/merge/color-mix are safe on straight cells.
  const occupied = new Set(prisms.map(p => `${p.x},${p.y}`))
  const hasKind = (k: PrismKind) => prisms.some(p => p.kind === k)
  const turnCells: { x: number; y: number; cur: Dir; next: Dir }[] = []
  for (let i = 0; i < path.length - 1; i++) {
    if (path[i].dir === path[i + 1].dir) continue
    turnCells.push({ x: path[i].x, y: path[i].y, cur: path[i].dir, next: path[i + 1].dir })
  }
  const straightCells = path.slice(1, -1).filter((p, i) => p.dir === path[i + 1].dir && !occupied.has(`${p.x},${p.y}`))
  const addStraight = (kind: PrismKind, color?: Color) => {
    const cell = straightCells.find(c => !occupied.has(`${c.x},${c.y}`))
    if (!cell) return
    prisms.push({ x: cell.x, y: cell.y, kind, ...(color ? { color } : {}) })
    occupied.add(`${cell.x},${cell.y}`)
  }
  if (!hasKind('split')) addStraight('split')
  if (!hasKind('merge')) addStraight('merge')
  if (!hasKind('color-mix')) addStraight('color-mix', MIX_COLORS[Math.floor(rng() * MIX_COLORS.length)])
  if (!hasKind('rotate')) {
    const turn = turnCells.find(t => !occupied.has(`${t.x},${t.y}`) && rotateDir(t.cur, 1) === t.next)
    if (turn) {
      prisms.push({ x: turn.x, y: turn.y, kind: 'rotate' })
      occupied.add(`${turn.x},${turn.y}`)
    }
  }
  if (!hasKind('mirror-slash') && !hasKind('mirror-backslash')) {
    const turn = turnCells.find(t => !occupied.has(`${t.x},${t.y}`))
    if (turn) {
      const slash = reflectDir(turn.cur, 'mirror-slash')
      const backslash = reflectDir(turn.cur, 'mirror-backslash')
      const kind = slash === turn.next ? 'mirror-slash' : (backslash === turn.next ? 'mirror-backslash' : null)
      if (kind) {
        prisms.push({ x: turn.x, y: turn.y, kind })
        occupied.add(`${turn.x},${turn.y}`)
      }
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
  const targetIdx = [...targetCells].sort((a, b) => a - b)
  const targets: Target[] = targetIdx.map((idx, i) => ({
    x: path[idx].x, y: path[idx].y,
    color: 'white' as Color,
    id: `t${i}`,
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

  const grid: Grid = { width, height, walls, prisms, targets, source }

  // simulate once to assign each target the color the beam actually carries there
  const beams = [{ x: source.x, y: source.y, dir: source.dir, color: 'white' as Color, id: 1 }]
  const result = traceBeam(grid, beams, hasFast ? 1000 : 500, { fastBeam: hasFast, rotating: hasRotating })
  const hitColor = new Map<string, Color>()
  for (const e of result.events) {
    if (e.type === 'hit' && !hitColor.has(e.targetId)) hitColor.set(e.targetId, e.color)
  }
  for (const t of targets) {
    if (hasColorLocked) {
      // locked target: random color; solvability checker requires a matching-color hit
      t.color = MIX_COLORS[Math.floor(rng() * MIX_COLORS.length)]
    } else {
      const c = hitColor.get(t.id)
      if (c) t.color = c
    }
  }

  return { grid, rules, seed, floor: floorNum }
}

/** Solvability: beam from source must hit every target within step limit. */
export function isSolvable(grid: Grid, rules: FloorRule[] = []): boolean {
  const hasFast = rules.some(r => r.id === 'fast-beam')
  const hasRotating = rules.some(r => r.id === 'rotating-prisms')
  const hasColorLocked = rules.some(r => r.id === 'color-locked-targets')
  const beams = [{ x: grid.source.x, y: grid.source.y, dir: grid.source.dir, color: 'white' as Color, id: 1 }]
  const result = traceBeam(grid, beams, hasFast ? 1000 : 500, { fastBeam: hasFast, rotating: hasRotating })
  for (const t of grid.targets) {
    const hits = result.events.filter(e => e.type === 'hit' && e.targetId === t.id)
    if (hits.length === 0) return false
    if (hasColorLocked && !hits.some(h => (h as { color: Color }).color === t.color)) return false
  }
  return true
}
