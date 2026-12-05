import './style.css'
import { GameAdapter } from './ui/adapter'
import { loadStats, saveStats, recordFloor, type RunStats, createRun, draftUpgrades, applyUpgrade, rewind as coreRewind, burst as coreBurst, recordFire, nextFloor as coreNextFloor, bossBonus, type RunState, type Upgrade } from './core'
import { t, type Lang } from './ui/i18n'
import { shapeForColor, paletteFor, readReducedMotion, readHighContrast, readReducedMotionPref, type Palette } from './ui/a11y'
import type { Dir, Color } from './core'

const COLOR_HEX: Record<Color, string> = {
  red: '#ff4d4d', green: '#4dff6a', blue: '#4d8bff', white: '#ffffff',
  yellow: '#ffe14d', magenta: '#ff4dff', cyan: '#4dffff',
}

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = `
<div class="lm-shell">
  <header class="lm-header">
    <h1 id="lm-title"></h1>
    <div class="lm-controls">
      <button id="lm-pause" type="button" aria-pressed="false"></button>
      <button id="lm-mute" type="button" aria-pressed="false"></button>
      <button id="lm-contrast" type="button" aria-pressed="false"></button>
      <button id="lm-motion" type="button" aria-pressed="false"></button>
      <button id="lm-lang" type="button"></button>
    </div>
  </header>
  <div class="lm-meta" role="status" aria-live="polite">
    <span id="lm-floor"></span>
    <span id="lm-targets"></span>
    <span id="lm-status"></span>
    <span id="lm-score"></span>
    <span id="lm-stats"></span>
    <span id="lm-run"></span>
  </div>
  <div class="lm-draft" id="lm-draft" hidden>
    <div class="lm-draft-title" id="lm-draft-title"></div>
    <div class="lm-draft-options" id="lm-draft-options"></div>
  </div>
  <div class="lm-canvas-wrap"><canvas id="lm-canvas" width="640" height="640" role="img" aria-label="LightMaze grid" tabindex="0"></canvas></div>
  <div class="lm-hint" id="lm-hint"></div>
  <div class="lm-buttons">
    <button id="lm-fire" type="button"></button>
    <button id="lm-reset" type="button"></button>
    <button id="lm-rewind" type="button"></button>
    <button id="lm-burst" type="button"></button>
    <button id="lm-next" type="button"></button>
  </div>
</div>`

const canvas = document.getElementById('lm-canvas') as HTMLCanvasElement
const ctx = canvas.getContext('2d')!
const els = {
  title: document.getElementById('lm-title')!,
  pause: document.getElementById('lm-pause') as HTMLButtonElement,
  mute: document.getElementById('lm-mute') as HTMLButtonElement,
  contrast: document.getElementById('lm-contrast') as HTMLButtonElement,
  motion: document.getElementById('lm-motion') as HTMLButtonElement,
  lang: document.getElementById('lm-lang') as HTMLButtonElement,
  floor: document.getElementById('lm-floor')!,
  targets: document.getElementById('lm-targets')!,
  status: document.getElementById('lm-status')!,
  score: document.getElementById('lm-score')!,
  stats: document.getElementById('lm-stats')!,
  run: document.getElementById('lm-run')!,
  draft: document.getElementById('lm-draft') as HTMLDivElement,
  draftTitle: document.getElementById('lm-draft-title')!,
  draftOptions: document.getElementById('lm-draft-options')!,
  hint: document.getElementById('lm-hint')!,
  fire: document.getElementById('lm-fire') as HTMLButtonElement,
  reset: document.getElementById('lm-reset') as HTMLButtonElement,
  next: document.getElementById('lm-next') as HTMLButtonElement,
  rewind: document.getElementById('lm-rewind') as HTMLButtonElement,
  burst: document.getElementById('lm-burst') as HTMLButtonElement,
}

let lang: Lang = (localStorage.getItem('lm-lang') as Lang) || 'en'
let muted = localStorage.getItem('lm-muted') === '1'
let paused = false
let highContrast = readHighContrast(localStorage)
const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
let reducedMotion = readReducedMotionPref(localStorage) ?? readReducedMotion(motionQuery)
let seed = (Date.now() % 100000) | 0
let floorNum = 1
let game = new GameAdapter(seed, floorNum)
let stats: RunStats = loadStats(localStorage)
let run: RunState = createRun(seed, floorNum)
let draft: Upgrade[] | null = null

// audio
let audioCtx: AudioContext | null = null
function beep(freq: number, dur = 0.08) {
  if (muted) return
  try {
    audioCtx = audioCtx || new AudioContext()
    const o = audioCtx.createOscillator(); const g = audioCtx.createGain()
    o.frequency.value = freq; o.type = 'sine'
    g.gain.setValueAtTime(0.08, audioCtx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur)
    o.connect(g); g.connect(audioCtx.destination)
    o.start(); o.stop(audioCtx.currentTime + dur)
  } catch { /* ignore */ }
}

function palette(): Palette { return paletteFor(highContrast) }

function isHiddenTargets(): boolean {
  return game.floor.rules.some(r => r.id === 'hidden-targets')
}

function drawShape(cx: number, cy: number, r: number, shape: string) {
  ctx.beginPath()
  if (shape === 'circle') { ctx.arc(cx, cy, r, 0, Math.PI * 2) }
  else if (shape === 'triangle') { ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy + r * 0.8); ctx.lineTo(cx - r, cy + r * 0.8); ctx.closePath() }
  else if (shape === 'square') { ctx.rect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.7) }
  else if (shape === 'hexagon') { for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i - Math.PI / 6; const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r; i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py) } ctx.closePath() }
  else if (shape === 'star') { for (let i = 0; i < 10; i++) { const a = Math.PI / 5 * i - Math.PI / 2; const rr = i % 2 === 0 ? r : r * 0.45; const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr; i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py) } ctx.closePath() }
  else if (shape === 'cross') { const w = r * 0.45; ctx.moveTo(cx - w, cy - r); ctx.lineTo(cx + w, cy - r); ctx.lineTo(cx + w, cy - w); ctx.lineTo(cx + r, cy - w); ctx.lineTo(cx + r, cy + w); ctx.lineTo(cx + w, cy + w); ctx.lineTo(cx + w, cy + r); ctx.lineTo(cx - w, cy + r); ctx.lineTo(cx - w, cy + w); ctx.lineTo(cx - r, cy + w); ctx.lineTo(cx - r, cy - w); ctx.lineTo(cx - w, cy - w); ctx.closePath() }
  else { ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath() }
}

function render() {
  const g = game.grid
  const pal = palette()
  const W = canvas.width, H = canvas.height
  const cell = Math.min(W / g.width, H / g.height)
  const ox = (W - cell * g.width) / 2, oy = (H - cell * g.height) / 2
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H)

  // grid
  ctx.strokeStyle = pal.grid; ctx.lineWidth = 1
  for (let x = 0; x <= g.width; x++) { ctx.beginPath(); ctx.moveTo(ox + x * cell, oy); ctx.lineTo(ox + x * cell, oy + g.height * cell); ctx.stroke() }
  for (let y = 0; y <= g.height; y++) { ctx.beginPath(); ctx.moveTo(ox, oy + y * cell); ctx.lineTo(ox + g.width * cell, oy + y * cell); ctx.stroke() }

  // walls
  ctx.fillStyle = pal.wall
  for (const w of g.walls) {
    const [wx, wy] = w.split(',').map(Number)
    ctx.fillRect(ox + wx * cell + 2, oy + wy * cell + 2, cell - 4, cell - 4)
  }

  // targets (colorblind-safe: shape + icon)
  const hidden = isHiddenTargets()
  for (const tg of g.targets) {
    const cx = ox + (tg.x + 0.5) * cell, cy = oy + (tg.y + 0.5) * cell
    const hit = game.hitIds.includes(tg.id)
    const isHidden = hidden && !hit
    ctx.save()
    const shape = shapeForColor(tg.color)
    if (isHidden) {
      ctx.strokeStyle = pal.targetStroke; ctx.lineWidth = 2; ctx.setLineDash([4, 4])
      drawShape(cx, cy, cell * 0.3, shape); ctx.stroke(); ctx.setLineDash([])
      ctx.fillStyle = pal.text; ctx.font = `${cell * 0.3}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('?', cx, cy)
    } else {
      ctx.fillStyle = hit ? COLOR_HEX[tg.color] : pal.targetFill
      ctx.strokeStyle = hit ? '#fff' : pal.targetStroke
      ctx.lineWidth = 2
      drawShape(cx, cy, cell * 0.32, shape); ctx.fill(); ctx.stroke()
      ctx.fillStyle = hit ? '#0d0f1a' : pal.text
      ctx.font = `bold ${cell * 0.3}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('◆', cx, cy + 1)
    }
    ctx.restore()
  }

  // prisms
  for (const p of g.prisms) {
    const cx = ox + (p.x + 0.5) * cell, cy = oy + (p.y + 0.5) * cell
    ctx.save(); ctx.translate(cx, cy)
    ctx.fillStyle = pal.prismFill; ctx.strokeStyle = pal.prismStroke; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(0, -cell * 0.3); ctx.lineTo(cell * 0.3, cell * 0.25); ctx.lineTo(-cell * 0.3, cell * 0.25); ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.fillStyle = pal.prismIcon; ctx.font = `${cell * 0.28}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    const icon = p.kind.startsWith('bend') ? (p.kind === 'bend-left' ? '↰' : '↱') : p.kind === 'split' ? '⋔' : p.kind === 'merge' ? '⊕' : p.kind === 'color-mix' ? '◐' : p.kind.startsWith('mirror') ? '⟋' : '⟳'
    ctx.fillText(icon, 0, 2)
    ctx.restore()
  }

  // source
  const s = g.source
  const sx = ox + (s.x + 0.5) * cell, sy = oy + (s.y + 0.5) * cell
  ctx.fillStyle = pal.source
  ctx.beginPath(); ctx.arc(sx, sy, cell * 0.22, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke()

  // aim arrow
  if (!game.fired) {
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[game.aim]
    ctx.strokeStyle = pal.aim; ctx.lineWidth = 3
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + d[0] * cell * 0.7, sy + d[1] * cell * 0.7); ctx.stroke()
    ctx.fillStyle = pal.aim
    ctx.beginPath(); ctx.arc(sx + d[0] * cell * 0.7, sy + d[1] * cell * 0.7, 4, 0, Math.PI * 2); ctx.fill()
  }

  // beam with fading trail
  if (game.fired) {
    const path = game.beamPath()
    const n = path.length
    const step = reducedMotion ? 1 : 1
    for (let i = 0; i < n; i += step) {
      const c = path[i]
      const cx = ox + (c.x + 0.5) * cell, cy = oy + (c.y + 0.5) * cell
      const alpha = reducedMotion ? 0.9 : 0.25 + 0.75 * (i / Math.max(1, n - 1))
      ctx.fillStyle = hexA(COLOR_HEX[c.color as Color] || '#fff', alpha)
      ctx.beginPath(); ctx.arc(cx, cy, cell * 0.18, 0, Math.PI * 2); ctx.fill()
    }
    ctx.lineWidth = 3; ctx.lineCap = 'round'
    for (let i = 0; i < n - 1; i++) {
      const a = path[i], b = path[i + 1]
      ctx.strokeStyle = hexA(COLOR_HEX[a.color as Color] || '#fff', reducedMotion ? 0.9 : 0.35 + 0.65 * (i / Math.max(1, n - 1)))
      ctx.beginPath()
      ctx.moveTo(ox + (a.x + 0.5) * cell, oy + (a.y + 0.5) * cell)
      ctx.lineTo(ox + (b.x + 0.5) * cell, oy + (b.y + 0.5) * cell)
      ctx.stroke()
    }
  }
}

function hexA(hex: string, a: number): string {
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r},${g},${b},${a})`
}

function updateMeta() {
  els.title.textContent = t(lang, 'title')
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  const boss = floorNum % 3 === 0
  els.floor.textContent = `${t(lang, 'floor')} ${floorNum}${boss ? ' ★' : ''}`
  els.targets.textContent = `${t(lang, 'targets')}: ${game.hitIds.length}/${game.grid.targets.length}`
  const hidden = isHiddenTargets()
  els.status.textContent = paused ? t(lang, 'paused') : game.fired ? (game.hitIds.length === game.grid.targets.length ? t(lang, 'hit') : t(lang, 'blocked')) : (hidden ? t(lang, 'targetsHidden') : t(lang, 'status'))
  els.hint.textContent = t(lang, 'hint')
  els.fire.textContent = t(lang, 'fire')
  els.pause.textContent = paused ? t(lang, 'resume') : t(lang, 'pause')
  els.pause.setAttribute('aria-pressed', String(paused))
  els.mute.textContent = muted ? t(lang, 'unmute') : t(lang, 'mute')
  els.mute.setAttribute('aria-pressed', String(muted))
  els.contrast.textContent = t(lang, 'contrast')
  els.contrast.setAttribute('aria-pressed', String(highContrast))
  els.motion.textContent = t(lang, 'motion')
  els.motion.setAttribute('aria-pressed', String(reducedMotion))
  els.lang.textContent = t(lang, 'lang')
  els.reset.textContent = lang === 'en' ? 'Reset' : '重置'
  els.next.textContent = t(lang, 'next')
  els.next.disabled = !game.fired || draft !== null
  const sc = game.score
  els.score.textContent = sc ? `Score ${sc.score} · Combo ${sc.maxCombo}` : ''
  els.stats.textContent = `Best ${stats.bestFloor} · Crystals ${stats.totalCrystals} · MaxCombo ${stats.longestCombo}`
  els.run.textContent = `${t(lang, 'runScore')} ${run.score} · ${t(lang, 'rewinds')} ${run.rewindsLeft}`
  els.rewind.textContent = `${t(lang, 'rewind')} (${run.rewindsLeft})`
  els.rewind.disabled = !game.fired || run.rewindsLeft <= 0
  els.burst.textContent = `${t(lang, 'burst')}${run.burstActive ? ' ★' : ''}`
  els.burst.disabled = run.burstActive || !run.burstAvailable
  els.burst.setAttribute('aria-pressed', String(run.burstActive))
  renderDraft()
}

function renderDraft() {
  if (!draft) { els.draft.hidden = true; return }
  els.draft.hidden = false
  els.draftTitle.textContent = t(lang, 'upgrades')
  els.draftOptions.innerHTML = ''
  for (const u of draft) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'lm-draft-option'
    btn.innerHTML = `<strong>${u.name}</strong><span>${u.description}</span>`
    btn.addEventListener('click', () => chooseUpgrade(u.id))
    els.draftOptions.appendChild(btn)
  }
  const skip = document.createElement('button')
  skip.type = 'button'
  skip.className = 'lm-draft-skip'
  skip.textContent = t(lang, 'skip')
  skip.addEventListener('click', () => chooseUpgrade(null))
  els.draftOptions.appendChild(skip)
}

function chooseUpgrade(id: string | null) {
  if (id) run = applyUpgrade(run, id)
  draft = null
  updateMeta(); render()
}

function fire() {
  if (paused) return
  game.fire()
  beep(game.hitIds.length === game.grid.targets.length ? 880 : 440)
  if (game.score) {
    run = recordFire(run, game.score, game.grid.targets.length)
    const bonus = bossBonus(floorNum)
    if (bonus > 0 && game.hitIds.length === game.grid.targets.length) {
      run = { ...run, score: run.score + bonus }
    }
  }
  if (game.hitIds.length === game.grid.targets.length && game.grid.targets.length > 0) {
    stats = recordFloor(stats, floorNum, game.hitIds.length, game.score?.maxCombo ?? 0)
    saveStats(localStorage, stats)
    draft = draftUpgrades(seed, floorNum, run.upgrades)
  }
  updateMeta(); render()
}

function reset() {
  game.reset(); updateMeta(); render()
}

function doRewind() {
  if (!game.fired) return
  const r = coreRewind(run)
  if (!r.used) return
  run = r.state
  game.reset()
  updateMeta(); render()
}

function doBurst() {
  const r = coreBurst(run)
  if (!r.used) return
  run = r.state
  updateMeta(); render()
}

function nextFloor() {
  run = coreNextFloor(run)
  floorNum = run.floor
  seed = (seed * 9301 + 49297) % 233280
  game = new GameAdapter(seed, floorNum)
  draft = null
  updateMeta(); render()
}

// input
function dirFromPointer(e: PointerEvent): Dir {
  const rect = canvas.getBoundingClientRect()
  const g = game.grid
  const cell = Math.min(rect.width / g.width, rect.height / g.height)
  const ox = (rect.width - cell * g.width) / 2, oy = (rect.height - cell * g.height) / 2
  const sx = ox + (g.source.x + 0.5) * cell, sy = oy + (g.source.y + 0.5) * cell
  const px = e.clientX - rect.left, py = e.clientY - rect.top
  const dx = px - sx, dy = py - sy
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left'
  return dy > 0 ? 'down' : 'up'
}
canvas.addEventListener('pointermove', e => { if (!game.fired && !paused) game.setAim(dirFromPointer(e)); render() })
canvas.addEventListener('pointerdown', e => {
  if (paused) return
  game.setAim(dirFromPointer(e)); fire()
})

window.addEventListener('keydown', e => {
  if (e.key === 'ArrowUp' || e.key === 'w') { game.setAim('up'); render() }
  else if (e.key === 'ArrowDown' || e.key === 's') { game.setAim('down'); render() }
  else if (e.key === 'ArrowLeft' || e.key === 'a') { game.setAim('left'); render() }
  else if (e.key === 'ArrowRight' || e.key === 'd') { game.setAim('right'); render() }
  else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); game.fired ? reset() : fire() }
  else if (e.key === 'r') reset()
  else if (e.key === 'u') doRewind()
  else if (e.key === 'b') doBurst()
  else if (e.key === 'p') togglePause()
  else if (e.key === 'm') toggleMute()
  else if (e.key === 'l') toggleLang()
  else if (e.key === 'c') toggleContrast()
  else if (e.key === 'n' && game.fired) nextFloor()
})

function togglePause() { paused = !paused; updateMeta(); render() }
function toggleMute() { muted = !muted; localStorage.setItem('lm-muted', muted ? '1' : '0'); updateMeta() }
function toggleLang() { lang = lang === 'en' ? 'zh' : 'en'; localStorage.setItem('lm-lang', lang); updateMeta(); render() }
function toggleContrast() {
  highContrast = !highContrast
  localStorage.setItem('lm-contrast', highContrast ? '1' : '0')
  document.documentElement.classList.toggle('lm-high-contrast', highContrast)
  updateMeta(); render()
}
function toggleMotion() {
  reducedMotion = !reducedMotion
  localStorage.setItem('lm-motion', reducedMotion ? '1' : '0')
  document.documentElement.classList.toggle('lm-reduced-motion', reducedMotion)
  updateMeta(); render()
}

els.fire.addEventListener('click', () => game.fired ? reset() : fire())
els.reset.addEventListener('click', reset)
els.next.addEventListener('click', () => { if (game.fired && !draft) nextFloor() })
els.rewind.addEventListener('click', doRewind)
els.burst.addEventListener('click', doBurst)
els.pause.addEventListener('click', togglePause)
els.mute.addEventListener('click', toggleMute)
els.contrast.addEventListener('click', toggleContrast)
els.motion.addEventListener('click', toggleMotion)
els.lang.addEventListener('click', toggleLang)

document.documentElement.classList.toggle('lm-high-contrast', highContrast)
document.documentElement.classList.toggle('lm-reduced-motion', reducedMotion)

updateMeta(); render()
