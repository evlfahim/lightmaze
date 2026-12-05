# Changelog

All notable changes to this project are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-12-05

### Added
- Beam-of-light aiming with mouse/touch/keyboard; pause, mute, EN/中文 toggle
- True refraction: bend-left/right prisms, rotate prisms, splitters, merges, color-mixing prisms, mirrors
- Seeded procedural floors with stacking rules (fast beam, hidden targets, rotating prisms, color-locked targets)
- Roguelike run structure: floor rules, 1-of-3 upgrade drafts between floors, boss floors every 3rd floor, rewind once per floor, burst mode
- Color resonance scoring with combo chains; best floor / total crystals / longest combo persisted in localStorage
- Light trails that accelerate the beam; merge-light; time rewind once per floor
- Deterministic seeded generation and replayable runs; headless solver CLI (`npm run solve`) verifying every generated floor is solvable
- Accessibility: high-contrast mode, reduced motion, keyboard-only play, colorblind-safe target icons
- Plugin-ready pure TypeScript core (`src/core`, zero DOM imports) with a small API (`createGame`, `step`, `aim`, `fire`, `applyUpgrade`, `getState`) and a minimal plain-HTML embed example
- Vitest suite covering core, UI adapter, accessibility, embed, and end-to-end smoke checks; GitHub Actions CI
