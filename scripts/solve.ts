/** Headless solver CLI: prints solvable floors and beam paths. */
import { generateFloor, isSolvable, traceBeam } from '../src/core'
import type { Grid, Beam } from '../src/core'

function parseArgs(argv: string[]) {
  const args = { count: 20, startSeed: 1, floor: 1 }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--count') args.count = Number(argv[++i])
    else if (a === '--seed') args.startSeed = Number(argv[++i])
    else if (a === '--floor') args.floor = Number(argv[++i])
    else if (a === '--help' || a === '-h') {
      console.log('Usage: npm run solve -- [--count N] [--seed S] [--floor N]')
      process.exit(0)
    }
  }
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
  const solvable = isSolvable(f.grid)
  if (solvable) ok++
  console.log(`seed=${seed} floor=${f.floor} solvable=${solvable} rules=[${f.rules.map(r => r.id).join(',')}]`)
  console.log(beamPath(f.grid))
}
console.log(`\n${ok}/${count} floors solvable`)
process.exit(ok === count ? 0 : 1)
