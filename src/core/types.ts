export type Dir = 'up' | 'down' | 'left' | 'right'

export type Color =
  | 'red' | 'green' | 'blue' | 'white'
  | 'yellow' | 'magenta' | 'cyan'

export interface Beam {
  x: number
  y: number
  dir: Dir
  color: Color
  id: number
}

export type PrismKind =
  | 'bend-left'
  | 'bend-right'
  | 'rotate'
  | 'mirror-slash'
  | 'mirror-backslash'
  | 'split'
  | 'merge'
  | 'color-mix'

export interface Prism {
  x: number
  y: number
  kind: PrismKind
  /** color used by color-mix prisms */
  color?: Color
}

export interface Target {
  x: number
  y: number
  color: Color
  id: string
}

export interface Grid {
  width: number
  height: number
  /** list of "x,y" wall keys */
  walls: string[]
  prisms: Prism[]
  targets: Target[]
  source: { x: number; y: number; dir: Dir }
}

export interface FloorRule {
  id: string
  name: string
  description: string
  params?: Record<string, unknown>
}

export interface Upgrade {
  id: string
  name: string
  description: string
  /** optional hook applied to a run state by the caller */
  apply?: (state: unknown) => unknown
}

export type BeamEvent =
  | { type: 'hit'; targetId: string; color: Color; x: number; y: number }
  | { type: 'blocked'; x: number; y: number }
  | { type: 'prism'; kind: PrismKind; x: number; y: number }
  | { type: 'split'; x: number; y: number }
  | { type: 'merge'; x: number; y: number; color: Color }
  | { type: 'mix'; x: number; y: number; color: Color }
