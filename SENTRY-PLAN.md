# LightMaze

> A seeded browser maze where a beam of light refracts, splits, merges, and color-mixes through prisms to reach target crystals, with roguelike floors, upgrades, and a headless-testable core.

Task: LightMaze: browser maze where light bends through prisms to reach targets; better than generic mazes by making light the mechanic #game #web _(idea from Jarvis)_

## Why it is better than what exists
- Generic grid mazes where light is decoration rather than the mechanic
- Optics-Maze: adds procedural floors, upgrade drafts, combos, and run stats instead of a fixed set of puzzles
- PrismQuest: adds a pure core/plugin API, deterministic seeded generation, color-mixing rules, accessibility, and a headless solver/test harness

## Features
- Beam-of-light aiming with mouse/touch/keyboard and pause/mute/EN-中文 toggle
- True refraction: bend-left/right prisms, rotate prisms, splitters, merges, color-mixing prisms, and mirrors
- Seeded procedural floors with stacking floor rules (fast beam, hidden targets, rotating prisms, color-locked targets)
- Roguelike run structure: floor rules, upgrade drafts between floors, boss floors every 3rd floor, best-floor/total-crystals/longest-combo saved locally
- Color resonance: matching beam color doubles score; consecutive same-color hits build combos
- Time rewind once per floor, burst mode, merge-light, light trails that accelerate the beam
- Deterministic seeded generation and replayable runs, plus a headless solver that verifies every generated floor is solvable
- Accessibility: high-contrast mode, reduced motion, keyboard-only play, colorblind-safe target icons
- Plugin-ready core: pure TypeScript engine with no DOM dependency, exposed as a small API for embedding

## Stack
TypeScript + Vite + Vitest, plain HTML/CSS/Canvas UI, no paid services; core logic in src/core with zero DOM imports

## Becoming a plugin
Keep src/core pure (types, beam simulation, seeded generator, rules, scoring) and expose it via src/core/index.ts as a small API (createGame, step, aim, fire, applyUpgrade, getState). UI and tests import only the core; a plugin wrapper can embed the same core in another app or editor without the Canvas UI.

## Steps
- [x] 1. npm create vite@latest lightmaze -- --template vanilla-ts; cd lightmaze; npm install -D typescript vitest; add npm scripts dev/build/test
- [x] 2. Add src/core with types (Grid, Beam, Prism, Target, FloorRule, Upgrade) and a pure beam-step function; write vitest cases for straight, bend, split, merge, and color-mix beams
- [x] 3. Implement seeded floor generator (mulberry32) with floor rules and a solvability checker; test that 200 generated floors are solvable
- [x] 4. Build Canvas UI: aim/fire, beam rendering with fading trails, prism/target sprites, pause/mute, EN/中文 toggle; wire it to the core via a thin adapter
- [x] 5. Add color resonance scoring, combo chain, and run stats saved to localStorage; test scoring and persistence logic headlessly
- [x] 6. Add roguelike loop: floor rules, upgrade draft (1 of 3), boss floors every 3rd floor, rewind once per floor, burst mode; test draft and boss logic in core
- [x] 7. Add accessibility and polish: high-contrast mode, reduced motion, keyboard-only controls, colorblind-safe icons, mobile layout; verify with keyboard and reduced-motion checks
- [x] 8. Add headless solver/CLI (npm run solve) that prints solvable floors and beam paths; wire it into CI
- [x] 9. Add plugin entry point src/core/index.ts and a minimal embed example (plain HTML page importing the core); test the embed builds
- [x] 10. Add README with install/run/test/build, controls, plugin usage, and screenshots placeholder; final check npm test && npm run build
- [x] 11. Wire fast-beam and rotating-prisms floor rules into the beam simulation: fast-beam increases beam speed/length, rotating-prisms rotate prisms over time or per fire; add vitest cases and run npm test
- [x] 12. Wire color-locked-targets floor rule into scoring: targets only count when beam color matches the target color; add vitest cases and run npm test
- [x] 13. Extend the seeded generator to emit split/merge/color-mix/mirror/rotate prisms and colored targets (with solvability checker updated); run npm test and npm run solve -- --count 50
- [x] 14. Connect roguelike features to the UI: rewind/burst buttons, upgrade draft between floors, boss bonus, recordFire, and reset per-floor abilities on nextFloor
- [x] 15. Make plugin createGame.fire() use recordFire/run logic and give applyUpgrade a real effect on the game
- [ ] 16. Validate --count in the solver CLI and replace the trivial smoke test with a meaningful end-to-end check
