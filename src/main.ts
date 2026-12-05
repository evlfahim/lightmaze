import './style.css'
import { GameAdapter } from './ui/adapter'
import { loadStats, saveStats, recordFloor, type RunStats } from './core'
import { t, type Lang } from './ui/i18n'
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
      <button id="lm-pause" type="button"></button>
      <button id="lm-mute" type="button"></button>
      <button id="lm-lang" type="button"></button>
    </div>
  </header>
  <div class="lm-meta">
    <span id="lm-floor"></span>
    <span id="lm-targets"></span>
    <span id="lm-status"></span>
    <span id="lm-score"></span>
    <span id="lm-stats"></span>
  </div>
  <div class="lm-canvas-wrap"><canvas id="lm-canvas" width="640" height="640" role="img" aria-label="LightMaze grid"></canvas></div>
  <div class="lm-hint" id="lm-hint"></div>
  <div class="lm-buttons">
    <button id="lm-fire" type="button"></button>
    <button id="lm-reset" type="button"></button>
  </div>
</div>`

const canvas = document.getElementById('lm-canvas') as HTMLCanvasElement
const ctx = canvas.getContext('2d')!
const els = {
  title: document.getElementById('lm-title')!,
  pause: document.getElementById('lm-pause') as HTMLButtonElement,
  mute: document.getElementById('lm-mute') as HTMLButtonElement,
  lang: document.getElementById('lm-lang') as HTMLButtonElement,
  floor: document.getElementById('lm-floor')!,
  targets: document.getElementById('lm-targets')!,
  status: document.getElementById('lm-status')!,
  score: document.getElementById('lm-score')!,
  stats: document.getElementById('lm-stats')!,
  hint: document.getElementById('lm-hint')!,
  fire: document.getElementById('lm-fire') as HTMLButtonElement,
  reset: document.getElementById('lm-reset') as HTMLButtonElement,
}

let lang: Lang = (localStorage.getItem('lm-lang') as Lang) || 'en'
let muted = localStorage.getItem('lm-muted') === '1'
let paused = false
let seed = (Date.now() % 100000) | 0
let floorNum = 1
let game = new GameAdapter(seed, floorNum)
let stats: RunStats = loadStats(localStorage)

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

function render() {
  const g = game.grid
  const W = canvas.width, H = canvas.height
  const cell = Math.min(W / g.width, H / g.height)
  const ox = (W - cell * g.width) / 2, oy = (H - cell * g.height) / 2
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = '#0d0f1a'; ctx.fillRect(0, 0, W, H)

  // grid
  ctx.strokeStyle = '#1e2233'; ctx.lineWidth = 1
  for (let x = 0; x <= g.width; x++) { ctx.beginPath(); ctx.moveTo(ox + x * cell, oy); ctx.lineTo(ox + x * cell, oy + g.height * cell); ctx.stroke() }
  for (let y = 0; y <= g.height; y++) { ctx.beginPath(); ctx.moveTo(ox, oy + y * cell); ctx.lineTo(ox + g.width * cell, oy + y * cell); ctx.stroke() }

  // walls
  ctx.fillStyle = '#3a3f5c'
  for (const w of g.walls) {
    const [wx, wy] = w.split(',').map(Number)
    ctx.fillRect(ox + wx * cell + 2, oy + wy * cell + 2, cell - 4, cell - 4)
  }

  // targets (colorblind-safe: shape + icon)
  for (const tg of g.targets) {
    const cx = ox + (tg.x + 0.5) * cell, cy = oy + (tg.y + 0.5) * cell
    const hit = game.hitIds.includes(tg.id)
    ctx.save()
    ctx.translate(cx, cy)
    ctx.fillStyle = hit ? COLOR_HEX[tg.color] : '#2a2f45'
    ctx.strokeStyle = hit ? '#fff' : '#5a6080'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(0, -cell * 0.32); ctx.lineTo(cell * 0.32, 0); ctx.lineTo(0, cell * 0.32); ctx.lineTo(-cell * 0.32, 0); ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.fillStyle = hit ? '#0d0f1a' : '#8a90b0'
    ctx.font = `bold ${cell * 0.32}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('◆', 0, 1)
    ctx.restore()
  }

  // prisms
  for (const p of g.prisms) {
    const cx = ox + (p.x + 0.5) * cell, cy = oy + (p.y + 0.5) * cell
    ctx.save(); ctx.translate(cx, cy)
    ctx.fillStyle = '#1a1e30'; ctx.strokeStyle = '#7c86ff'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(0, -cell * 0.3); ctx.lineTo(cell * 0.3, cell * 0.25); ctx.lineTo(-cell * 0.3, cell * 0.25); ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#aab2ff'; ctx.font = `${cell * 0.28}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    const icon = p.kind.startsWith('bend') ? (p.kind === 'bend-left' ? '↰' : '↱') : p.kind === 'split' ? '⋔' : p.kind === 'merge' ? '⊕' : p.kind === 'color-mix' ? '◐' : p.kind.startsWith('mirror') ? '⟋' : '⟳'
    ctx.fillText(icon, 0, 2)
    ctx.restore()
  }

  // source
  const s = g.source
  const sx = ox + (s.x + 0.5) * cell, sy = oy + (s.y + 0.5) * cell
  ctx.fillStyle = '#ffe14d'
  ctx.beginPath(); ctx.arc(sx, sy, cell * 0.22, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke()

  // aim arrow
  if (!game.fired) {
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[game.aim]
    ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + d[0] * cell * 0.7, sy + d[1] * cell * 0.7); ctx.stroke()
    ctx.fillStyle = '#ffe14d'
    ctx.beginPath(); ctx.arc(sx + d[0] * cell * 0.7, sy + d[1] * cell * 0.7, 4, 0, Math.PI * 2); ctx.fill()
  }

  // beam with fading trail
  if (game.fired) {
    const path = game.beamPath()
    const n = path.length
    for (let i = 0; i < n; i++) {
      const c = path[i]
      const cx = ox + (c.x + 0.5) * cell, cy = oy + (c.y + 0.5) * cell
      const alpha = 0.25 + 0.75 * (i / Math.max(1, n - 1))
      ctx.fillStyle = hexA(COLOR_HEX[c.color as Color] || '#fff', alpha)
      ctx.beginPath(); ctx.arc(cx, cy, cell * 0.18, 0, Math.PI * 2); ctx.fill()
    }
    // connect
    ctx.lineWidth = 3; ctx.lineCap = 'round'
    for (let i = 0; i < n - 1; i++) {
      const a = path[i], b = path[i + 1]
      ctx.strokeStyle = hexA(COLOR_HEX[a.color as Color] || '#fff', 0.35 + 0.65 * (i / Math.max(1, n - 1)))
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
  els.floor.textContent = `${t(lang, 'floor')} ${floorNum}`
  els.targets.textContent = `${t(lang, 'targets')}: ${game.hitIds.length}/${game.grid.targets.length}`
  els.status.textContent = paused ? t(lang, 'paused') : game.fired ? (game.hitIds.length === game.grid.targets.length ? t(lang, 'hit') : t(lang, 'blocked')) : t(lang, 'status')
  els.hint.textContent = t(lang, 'hint')
  els.fire.textContent = t(lang, 'fire')
  els.pause.textContent = paused ? t(lang, 'resume') : t(lang, 'pause')
  els.mute.textContent = muted ? t(lang, 'unmute') : t(lang, 'mute')
  els.lang.textContent = t(lang, 'lang')
  els.reset.textContent = lang === 'en' ? 'Reset' : '重置'
  const sc = game.score
  els.score.textContent = sc ? `Score ${sc.score} · Combo ${sc.maxCombo}` : ''
  els.stats.textContent = `Best ${stats.bestFloor} · Crystals ${stats.totalCrystals} · MaxCombo ${stats.longestCombo}`
}

function fire() {
  if (paused) return
  game.fire()
  beep(game.hitIds.length === game.grid.targets.length ? 880 : 440)
  if (game.hitIds.length === game.grid.targets.length && game.grid.targets.length > 0) {
    stats = recordFloor(stats, floorNum, game.hitIds.length, game.score?.maxCombo ?? 0)
    saveStats(localStorage, stats)
  }
  updateMeta(); render()
}

function reset() {
  game.reset(); updateMeta(); render()
}

function nextFloor() {
  floorNum++
  seed = (seed * 9301 + 49297) % 233280
  game = new GameAdapter(seed, floorNum)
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
  else if (e.key === 'p') togglePause()
  else if (e.key === 'm') toggleMute()
  else if (e.key === 'l') toggleLang()
  else if (e.key === 'n' && game.fired) nextFloor()
})

function togglePause() { paused = !paused; updateMeta(); render() }
function toggleMute() { muted = !muted; localStorage.setItem('lm-muted', muted ? '1' : '0'); updateMeta() }
function toggleLang() { lang = lang === 'en' ? 'zh' : 'en'; localStorage.setItem('lm-lang', lang); updateMeta(); render() }

els.fire.addEventListener('click', () => game.fired ? reset() : fire())
els.reset.addEventListener('click', reset)
els.pause.addEventListener('click', togglePause)
els.mute.addEventListener('click', toggleMute)
els.lang.addEventListener('click', toggleLang)

// auto-advance when all targets hit
const origFire = fire
void origFire

updateMeta(); render()
