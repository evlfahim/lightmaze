import { describe, it, expect } from 'vitest'
import { runEmbed } from '../examples/embed'
import { createGame } from '../src/core'

describe('embed example', () => {
  it('runs a floor headlessly and returns a summary', () => {
    const out = runEmbed(42, 1)
    expect(out.floor).toBe(1)
    expect(out.targets).toBeGreaterThan(0)
    expect(out.hits).toBeGreaterThan(0)
    expect(out.score).toBeGreaterThan(0)
  })

  it('plugin entry point exposes createGame API', () => {
    const game = createGame(7, 2)
    game.aim('down')
    const result = game.fire()
    expect(result.hits).toBeGreaterThanOrEqual(0)
    const state = game.getState()
    expect(state.fired).toBe(true)
    expect(state.grid.width).toBeGreaterThan(0)
    game.reset()
    expect(game.getState().fired).toBe(false)
  })
})
