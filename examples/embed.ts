import { createGame } from '../src/core'

/** Minimal embed example: import the pure core and run a floor headlessly. */
export function runEmbed(seed = 42, floor = 1) {
  const game = createGame(seed, floor)
  const state = game.getState()
  const result = game.fire()
  return {
    floor: state.floor,
    rules: state.rules.map(r => r.id),
    targets: state.grid.targets.length,
    hits: result.hits,
    score: result.score,
    hitIds: game.getState().hitIds,
  }
}

export default runEmbed
