import { describe, it, expect } from 'vitest'
import { createRun, draftUpgrades, applyUpgrade, rewind, burst, recordFire, nextFloor, isBossFloor, bossBonus, BOSS_INTERVAL } from '../src/core'

describe('boss floors', () => {
  it('every 3rd floor is a boss', () => {
    expect(isBossFloor(3)).toBe(true)
    expect(isBossFloor(6)).toBe(true)
    expect(isBossFloor(1)).toBe(false)
    expect(isBossFloor(2)).toBe(false)
    expect(isBossFloor(4)).toBe(false)
  })
  it('boss bonus only on boss floors', () => {
    expect(bossBonus(3)).toBe(50)
    expect(bossBonus(1)).toBe(0)
  })
})

describe('upgrade draft', () => {
  it('drafts 3 unique upgrades deterministically', () => {
    const a = draftUpgrades(42, 1, [])
    const b = draftUpgrades(42, 1, [])
    expect(a).toHaveLength(3)
    expect(a.map(u => u.id)).toEqual(b.map(u => u.id))
    expect(new Set(a.map(u => u.id)).size).toBe(3)
  })
  it('excludes owned upgrades', () => {
    const d = draftUpgrades(42, 1, ['extra-rewind', 'burst-charge', 'resonance-boost'])
    expect(d.every(u => !['extra-rewind', 'burst-charge', 'resonance-boost'].includes(u.id))).toBe(true)
  })
  it('applyUpgrade is idempotent and grants rewind', () => {
    let s = createRun(1, 1)
    s = applyUpgrade(s, 'extra-rewind')
    expect(s.rewindsLeft).toBe(2)
    s = applyUpgrade(s, 'extra-rewind')
    expect(s.rewindsLeft).toBe(2)
  })
})

describe('rewind and burst', () => {
  it('rewind once per floor', () => {
    let s = createRun(1, 1)
    s = { ...s, fired: true }
    const r1 = rewind(s)
    expect(r1.used).toBe(true)
    expect(r1.state.fired).toBe(false)
    const r2 = rewind(r1.state)
    expect(r2.used).toBe(false)
  })
  it('burst once per floor', () => {
    let s = createRun(1, 1)
    const b1 = burst(s)
    expect(b1.used).toBe(true)
    expect(b1.state.burstActive).toBe(true)
    const b2 = burst(b1.state)
    expect(b2.used).toBe(false)
  })
})

describe('recordFire and nextFloor', () => {
  it('records score with burst multiplier', () => {
    let s = createRun(1, 1)
    s = { ...s, burstActive: true }
    const r = recordFire(s, { score: 100, hits: 2, combo: 2, maxCombo: 2, resonanceHits: 1 }, 2)
    expect(r.score).toBe(200)
    expect(r.crystals).toBe(2)
    expect(r.fired).toBe(true)
  })
  it('nextFloor resets per-floor abilities', () => {
    let s = createRun(1, 1)
    s = { ...s, fired: true, burstActive: true, rewindsLeft: 0 }
    const n = nextFloor(s)
    expect(n.floor).toBe(2)
    expect(n.rewindsLeft).toBe(1)
    expect(n.fired).toBe(false)
    expect(n.burstActive).toBe(false)
  })
})

describe('upgrade effects', () => {
  it('crystal-magnet grants +1 crystal on nextFloor', () => {
    let s = createRun(1, 1)
    s = applyUpgrade(s, 'crystal-magnet')
    const n = nextFloor(s)
    expect(n.crystals).toBe(1)
  })
  it('burst-charge recharges burst after recordFire', () => {
    let s = createRun(1, 1)
    s = applyUpgrade(s, 'burst-charge')
    s = { ...s, burstActive: true }
    const r = recordFire(s, { score: 100, hits: 1, combo: 1, maxCombo: 1, resonanceHits: 0 }, 1)
    expect(r.burstActive).toBe(false)
    expect(r.burstAvailable).toBe(true)
  })
  it('non-burst-charge floors do not recharge burst', () => {
    let s = createRun(1, 1)
    s = { ...s, burstActive: true }
    const r = recordFire(s, { score: 100, hits: 1, combo: 1, maxCombo: 1, resonanceHits: 0 }, 1)
    expect(r.burstAvailable).toBe(false)
  })
})
