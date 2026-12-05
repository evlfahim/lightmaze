export interface RunStats {
  bestFloor: number
  totalCrystals: number
  longestCombo: number
  runs: number
}

export const DEFAULT_STATS: RunStats = { bestFloor: 0, totalCrystals: 0, longestCombo: 0, runs: 0 }

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export const STATS_KEY = 'lightmaze-stats'

export function loadStats(storage: StorageLike | null | undefined): RunStats {
  if (!storage) return { ...DEFAULT_STATS }
  try {
    const raw = storage.getItem(STATS_KEY)
    if (!raw) return { ...DEFAULT_STATS }
    const parsed = JSON.parse(raw) as Partial<RunStats>
    return {
      bestFloor: Number(parsed.bestFloor) || 0,
      totalCrystals: Number(parsed.totalCrystals) || 0,
      longestCombo: Number(parsed.longestCombo) || 0,
      runs: Number(parsed.runs) || 0,
    }
  } catch {
    return { ...DEFAULT_STATS }
  }
}

export function saveStats(storage: StorageLike | null | undefined, stats: RunStats): void {
  if (!storage) return
  try {
    storage.setItem(STATS_KEY, JSON.stringify(stats))
  } catch { /* ignore */ }
}

/** Merge a finished floor into stats. Returns updated stats. */
export function recordFloor(stats: RunStats, floorNum: number, crystals: number, combo: number): RunStats {
  return {
    bestFloor: Math.max(stats.bestFloor, floorNum),
    totalCrystals: stats.totalCrystals + crystals,
    longestCombo: Math.max(stats.longestCombo, combo),
    runs: stats.runs + 1,
  }
}
