import type { Upgrade } from './types'
import { mulberry32 } from './random'
import type { ScoreResult } from './scoring'

export const BOSS_INTERVAL = 3

export function isBossFloor(floor: number): boolean {
  return floor > 0 && floor % BOSS_INTERVAL === 0
}

export interface RunState {
  seed: number
  floor: number
  rewindsLeft: number
  burstAvailable: boolean
  upgrades: string[]
  score: number
  combo: number
  maxCombo: number
  crystals: number
  fired: boolean
  burstActive: boolean
}

export const UPGRADE_POOL: Upgrade[] = [
  { id: 'extra-rewind', name: 'Extra Rewind', description: '+1 rewind per floor' },
  { id: 'burst-charge', name: 'Burst Charge', description: 'Burst mode recharges every floor' },
  { id: 'resonance-boost', name: 'Resonance Boost', description: 'Resonant hits score +50%' },
  { id: 'combo-anchor', name: 'Combo Anchor', description: 'Combo persists across floors' },
  { id: 'crystal-magnet', name: 'Crystal Magnet', description: '+1 crystal per floor' },
  { id: 'fast-beam', name: 'Fast Beam', description: 'Beam travels faster (more steps)' },
]

export function createRun(seed: number, floor = 1): RunState {
  return {
    seed, floor,
    rewindsLeft: 1,
    burstAvailable: true,
    upgrades: [],
    score: 0, combo: 0, maxCombo: 0, crystals: 0,
    fired: false, burstActive: false,
  }
}

/** Deterministic draft of 3 upgrades for a floor, excluding owned ones. */
export function draftUpgrades(seed: number, floor: number, owned: string[] = []): Upgrade[] {
  const rng = mulberry32(seed * 1000 + floor * 77 + 13)
  const pool = UPGRADE_POOL.filter(u => !owned.includes(u.id))
  const picks: Upgrade[] = []
  const copy = [...pool]
  while (picks.length < 3 && copy.length > 0) {
    const idx = Math.floor(rng() * copy.length)
    picks.push(copy.splice(idx, 1)[0])
  }
  return picks
}

export function applyUpgrade(state: RunState, id: string): RunState {
  if (state.upgrades.includes(id)) return state
  const next = { ...state, upgrades: [...state.upgrades, id] }
  if (id === 'extra-rewind') next.rewindsLeft += 1
  return next
}

/** Rewind once per floor (more with extra-rewind). Returns true if used. */
export function rewind(state: RunState): { state: RunState; used: boolean } {
  if (state.rewindsLeft <= 0 || !state.fired) return { state, used: false }
  return {
    state: { ...state, rewindsLeft: state.rewindsLeft - 1, fired: false, burstActive: false },
    used: true,
  }
}

/** Burst mode: doubles next fire score. Once per floor unless burst-charge. */
export function burst(state: RunState): { state: RunState; used: boolean } {
  if (!state.burstAvailable || state.burstActive) return { state, used: false }
  return { state: { ...state, burstAvailable: false, burstActive: true }, used: true }
}

/** Record a fired beam into the run state. */
export function recordFire(state: RunState, result: ScoreResult, _targetCount = 0): RunState {
  const resonanceBoost = state.upgrades.includes('resonance-boost') ? 1.5 : 1
  const burstMult = state.burstActive ? 2 : 1
  const score = Math.round(result.score * resonanceBoost * burstMult)
  const combo = result.maxCombo
  return {
    ...state,
    score: state.score + score,
    combo: state.upgrades.includes('combo-anchor') ? state.combo + combo : combo,
    maxCombo: Math.max(state.maxCombo, combo),
    crystals: state.crystals + result.hits,
    fired: true,
    burstActive: false,
    // burst-charge: burst recharges after a fire
    burstAvailable: state.upgrades.includes('burst-charge') ? true : false,
  }
}

/** Advance to next floor: reset per-floor abilities, keep run totals. */
export function nextFloor(state: RunState): RunState {
  const floor = state.floor + 1
  return {
    ...state,
    floor,
    rewindsLeft: 1 + (state.upgrades.includes('extra-rewind') ? 1 : 0),
    burstAvailable: true,
    fired: false,
    burstActive: false,
    crystals: state.crystals + (state.upgrades.includes('crystal-magnet') ? 1 : 0),
    combo: state.upgrades.includes('combo-anchor') ? state.combo : 0,
  }
}

/** Boss floors award bonus crystals. */
export function bossBonus(floor: number): number {
  return isBossFloor(floor) ? 50 : 0
}
