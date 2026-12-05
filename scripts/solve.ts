/** Headless solver CLI: prints solvable floors and beam paths. */
import { generateFloor, isSolvable, traceBeam, scoreBeam } from '../src/core'
import type { Grid, Beam } from '../src/core'

const MAX_COUNT = 500

function fail(msg: string): never {
  console.error(`error: ${msg}`)
  console.error('Usage: npm run solve -- [--count N] [--seed S] [--floor N]')
  process.exit(2)
}

function parseIntArg(flag: string, raw: string | undefined): number {
  if (raw === undefined) fail(`missing value for ${flag}`)
  if (!/^-?\d+$/.test(raw)) fail(`invalid value for ${flag}: "${raw}" (expected integer)`)
  return Number(raw)
}

function parseArgs(argv: string[]) {
  const args = { count: 20, startSeed: 1, floor: 1 }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--count') args.count = parseIntArg('--count', argv[++i])
    else if (a === '--seed') args.startSeed = parseIntArg('--seed', argv[++i])
    else if (a === '--floor') args.floor = parseIntArg('--floor', argv[++i])
    else if (a === '--help' || a === '-h') {
      console.log('Usage: npm run solve -- [--count N] [--seed S] [--floor N]')
      process.exit(0)
    } else fail(`unknown argument: ${a}`)
  }
  if (!Number.isInteger(args.count) || args.count < 1 || args.count > MAX_COUNT)
    fail(`--count must be an integer between 1 and ${MAX_COUNT} (got ${args.count})`)
  if (!Number.isInteger(args.startSeed) || args.startSeed < 0)
    fail(`--seed must be a non-negative integer (got ${args.startSeed})`)
  if (!Number.isInteger(args.floor) || args.floor < 1)
    fail(`--floor must be a positive integer (got ${args.floor})`)
  return args
}

function beamPath(grid: Grid): string {
  const beams: Beam[] = [{ x: grid.source.x, y: grid.source.y, dir: grid.source.dir, color: 'white', id: 1 }]
  const result = traceBeam(grid, beams, 500)
  const hits = result.events.filter(e => e.type === 'hit')
  const lines: string[] = []
  lines.push(`  steps: ${result.steps}, events: ${result.events.length}`)
  for (const e of hits) {
    const ev = e as { targetId: string; color: string; x: number; y: number }
    lines.push(`  hit ${ev.targetId} at (${ev.x},${ev.y}) color=${ev.color}`)
  }
  return lines.join('\n')
}

const { count, startSeed, floor } = parseArgs(process.argv.slice(2))
let ok = 0
for (let i = 0; i < count; i++) {
  const seed = startSeed + i
  const f = generateFloor(seed, floor)
  const solvable = isSolvable(f.grid, f.rules)
  if (solvable) ok++
  const beams: Beam[] = [{ x: f.grid.source.x, y: f.grid.source.y, dir: f.grid.source.dir, color: 'white', id: 1 }]
  const trace = traceBeam(f.grid, beams, 500)
  const score = scoreBeam(trace.events, f.grid.targets)
  console.log(`seed=${seed} floor=${f.floor} solvable=${solvable} rules=[${f.rules.map(r => r.id).join(',')}] score=${score.score} hits=${score.hits}`)
  console.log(beamPath(f.grid))
}
console.log(`\n${ok}/${count} floors solvable`)
process.exit(ok === count ? 0 : 1)
