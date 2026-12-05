# LightMaze

A seeded browser maze where a beam of light refracts, splits, merges, and color-mixes through prisms to reach target crystals — with roguelike floors, upgrade drafts, and a headless-testable core.

## Install

```sh
npm install
```

## Run

```sh
npm run dev        # dev server (Vite)
npm run build      # type-check + production build to dist/
npm run preview    # preview the production build
```

## Test & solve

```sh
npm test           # vitest suite (core, UI adapter, a11y, embed)
npm run solve      # headless solver: prints solvable floors + beam paths
npm run solve -- --count 50
npm run build:embed   # build the minimal plugin embed example
```

## Controls

- **Aim**: Arrow keys / WASD, mouse, or touch
- **Fire**: Space / Enter, or the Fire button
- **Reset**: R · **Pause**: P · **Mute**: M · **Language EN/中文**: L
- **High contrast**: C · **Next floor**: N (after firing)
- Keyboard-only play is supported; toggles are focusable buttons with `aria-pressed`, and a live status region announces results.

## Gameplay

- Beam of light refracts through bend-left/right prisms, rotates prisms, splitters, merges, color-mixing prisms, and mirrors.
- Seeded procedural floors with stacking rules (fast beam, hidden targets, rotating prisms, color-locked targets).
- Roguelike loop: floor rules, 1-of-3 upgrade drafts between floors, boss floors every 3rd floor, rewind once per floor, burst mode.
- Color resonance: matching beam color doubles score; consecutive same-color hits build combos.
- Best floor / total crystals / longest combo persist in localStorage.

## Plugin usage

`src/core` is pure TypeScript with zero DOM imports. Embed it anywhere:

```ts
import { createGame } from './src/core'

const game = createGame(seed, floor)
game.aim('up')
const result = game.fire()   // ScoreResult
const state = game.getState()
game.applyUpgrade('some-upgrade-id')
```

See `examples/index.html` + `examples/embed.ts` for a minimal plain-HTML embed (`npm run build:embed`).

## Screenshots

<!-- TODO: add screenshots here -->

| Gameplay | Boss floor |
|----------|------------|
| _screenshot placeholder_ | _screenshot placeholder_ |

## Project layout

- `src/core/` — pure engine: types, beam simulation, seeded generator, scoring, stats, roguelike, plugin API
- `src/ui/` — Canvas UI adapter, i18n, accessibility helpers
- `src/main.ts` — UI wiring (aim/fire, rendering, toggles)
- `scripts/solve.ts` — headless solver CLI
- `tests/` — vitest suite
- `examples/` — minimal plugin embed

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs `npm ci`, `npm test`, `npm run solve -- --count 50`, and `npm run build`.
