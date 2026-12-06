// How the board is drawn: one pixel-art SVG, the agent in the centre and a station for each kind of work.
// Every coordinate is a whole pixel and every move is a step, so the drawing stays crisp at its own size.
// Nothing here touches the engine.
import type { Board, Entry, StationId } from '../types'
import { formatTokens, shortModel } from './classify'
import { DARK, LIGHT, lightRules } from './palette'
import type { Palette } from './palette'
import { textBits } from './raster'
import { STATIONS } from './setup'
import type { Setup } from './setup'
import type { Strings } from './text'

const W = 332
const H = 228
/** Height over width of the drawing, for a surface that sizes it itself. */
export const MAP_ASPECT = H / W
const CX = 166
const CY = 112
const RX = 82
const RY = 78
/** One pixel of a sprite, in drawing pixels. */
const CELL = 2
const SPRITE = 11 * CELL
/** The side of the frame a busy station wears. */
const FRAME = 30
const CORE_H = 44
const BAR_BLOCKS = 10
/** How much larger than its pixels the drawing asks to be shown; a narrower pane shrinks it to fit. */
const ZOOM = 2
/** The CSS width the desktop is asked to draw the map at: the sandboxed frame does not size itself from the markup. */
export const MAP_WIDTH = W * ZOOM

// The braille map keeps these times too, so that the two drawings of one board light and fade together.
export const PULSE_MS = 800
export const GLOW_MS = 3200
export const ALARM_MS = 6000
export const SWITCH_MS = 8000
export const DONE_MS = 1100
/** One lap of a packet down a spoke, in six steps; and one bob of a busy sprite, in two. */
const PACKET_MS = 1200
const BOB_MS = 600
/** A finished call's "+1" rises and goes; a fault shakes its station; a blink flashes twice. */
const FLOAT_MS = 900
const SHAKE_MS = 600
const BLINK_MS = 1000
/** One step of `animate`: holds each of `values` in turn over `ms`, from `at` ms ago, and keeps the last. */
const steps = (values: string, keyTimes: string, at: number, ms: number): string =>
  `<animate attributeName="opacity" values="${values}" keyTimes="${keyTimes}" calcMode="discrete" begin="${clock(-at)}" dur="${clock(ms)}" fill="freeze"/>`

type Point = { x: number; y: number }

const even = (v: number): number => Math.round(v / 2) * 2
const turn = (i: number, shift: number): number => ((i + shift) * 2 * Math.PI) / STATIONS.length
const place = (i: number, shift: number): Point => {
  const a = turn(i, shift)
  return { x: even(CX + RX * Math.sin(a)), y: even(CY - RY * Math.cos(a)) }
}
/** A moment on the drawing's own clock, which starts at zero each time it is drawn; a past moment is negative. */
const clock = (ms: number): string => `${(ms / 1000).toFixed(3)}s`

/** Lit pixels as one path: a run of them in a row is one rectangle. */
function bitsPath(width: number, height: number, bit: (x: number, y: number) => number, x0: number, y0: number, cell: number): string {
  let d = ''
  for (let y = 0; y < height; y++) {
    let x = 0
    while (x < width) {
      if (bit(x, y) === 0) {
        x++
        continue
      }
      const start = x
      while (x < width && bit(x, y) === 1) x++
      d += `M${x0 + start * cell} ${y0 + y * cell}h${(x - start) * cell}v${cell}h${-(x - start) * cell}z`
    }
  }
  return d
}

function sprite(rows: readonly string[], center: Point, color: string, motion = '', shade?: string, opacity = 1): string {
  const x0 = center.x - SPRITE / 2
  const y0 = center.y - SPRITE / 2
  const on = (x: number, y: number): number => (rows[y]?.[x] === '#' ? 1 : 0)
  const fade = opacity < 1 ? ` opacity="${opacity}"` : ''
  // The shadow drops one sprite pixel down and right, and hops with the sprite.
  const under = shade === undefined ? '' : `<path d="${bitsPath(11, rows.length, on, x0 + CELL, y0 + CELL, CELL)}" fill="${shade}"${fade}>${motion}</path>`
  return `${under}<path d="${bitsPath(11, rows.length, on, x0, y0, CELL)}" fill="${color}"${fade}>${motion}</path>`
}

/** A station's own hue. */
function hueOf(c: Palette, id: StationId): string {
  return id === 'memory' ? c.mem : c[id]
}

/** The cells, CELL drawing pixels square and on the CELL grid, that a line from `a` to `b` passes through. */
function cellLine(a: Point, b: Point): Point[] {
  let x = Math.round(a.x / CELL)
  let y = Math.round(a.y / CELL)
  const x1 = Math.round(b.x / CELL)
  const y1 = Math.round(b.y / CELL)
  const dx = Math.abs(x1 - x)
  const dy = -Math.abs(y1 - y)
  const sx = x < x1 ? 1 : -1
  const sy = y < y1 ? 1 : -1
  let err = dx + dy
  const cells: Point[] = []
  for (;;) {
    cells.push({ x: x * CELL, y: y * CELL })
    if (x === x1 && y === y1) return cells
    const e2 = 2 * err
    if (e2 >= dy) {
      err += dy
      x += sx
    }
    if (e2 <= dx) {
      err += dx
      y += sy
    }
  }
}

/** A run of cells as one path of upright squares. */
function cellsPath(cells: readonly Point[]): string {
  return cells.map(p => `M${p.x} ${p.y}h${CELL}v${CELL}h${-CELL}z`).join('')
}

/** A ring two pixels thick around a box, its corners knocked out. */
function ring(x: number, y: number, w: number, h: number): string {
  return `M${x + 2} ${y}h${w - 4}v2h${-(w - 4)}zM${x + 2} ${y + h - 2}h${w - 4}v2h${-(w - 4)}zM${x} ${y + 2}h2v${h - 4}h-2zM${x + w - 2} ${y + 2}h2v${h - 4}h-2z`
}

type Run = { text: string; color: string }

/** A line of pixel letters in a few colours, set from `x` by `anchor`, its baseline at `baseline`. */
function pixelText(runs: readonly Run[], x: number, baseline: number, anchor: 'start' | 'middle' | 'end', inner = ''): string {
  const parts = runs.filter(r => r.text !== '').map(r => ({ ...r, bits: textBits(r.text) }))
  const width = parts.reduce((sum, p) => sum + p.bits.width, 0)
  let left = Math.round(anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2)
  let out = ''
  for (const p of parts) {
    out += `<path d="${bitsPath(p.bits.width, p.bits.height, p.bits.bit, left, baseline - p.bits.ascent, 1)}" fill="${p.color}"${inner === '' ? '/>' : `>${inner}</path>`}`
    left += p.bits.width
  }
  return out
}

/** A square ring two pixels thick with its corners knocked out; dashed, every other block of it. */
function frame(center: Point, side: number, color: string, isDashed: boolean, inner = '', opacity?: number): string {
  const x = center.x - side / 2
  const y = center.y - side / 2
  let d = ''
  const block = (bx: number, by: number, w: number, h: number): void => {
    d += `M${bx} ${by}h${w}v${h}h${-w}z`
  }
  if (!isDashed) {
    block(x + 2, y, side - 4, 2)
    block(x + 2, y + side - 2, side - 4, 2)
    block(x, y + 2, 2, side - 4)
    block(x + side - 2, y + 2, 2, side - 4)
  } else {
    for (let k = 2; k < side - 2; k += 4) {
      block(x + k, y, 2, 2)
      block(x + k, y + side - 2, 2, 2)
      block(x, y + k, 2, 2)
      block(x + side - 2, y + k, 2, 2)
    }
  }
  return `<path d="${d}" fill="${color}"${opacity === undefined ? '' : ` opacity="${opacity}"`}${inner === '' ? '/>' : `>${inner}</path>`}`
}

/** A box with its four corner pixels knocked out, as three upright rectangles. */
function notched(x: number, y: number, w: number, h: number): string {
  return `M${x + 2} ${y}h${w - 4}v${h}h${-(w - 4)}zM${x} ${y + 2}h2v${h - 4}h-2zM${x + w - 2} ${y + 2}h2v${h - 4}h-2z`
}

/** Where a line from the centre of a box of half-size (hw, hh) towards `to` leaves the box. */
function boxEdge(from: Point, to: Point, hw: number, hh: number): Point {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const t = Math.min(dx === 0 ? Infinity : hw / Math.abs(dx), dy === 0 ? Infinity : hh / Math.abs(dy))
  return { x: Math.round(from.x + dx * t), y: Math.round(from.y + dy * t) }
}

/** Where a station's label goes: away from the core, so no spoke runs through it. */
function labelAt(p: Point): { x: number; y: number; anchor: 'start' | 'middle' | 'end' } {
  const dx = p.x - CX
  const dy = p.y - CY
  if (Math.abs(dx) < RX * 0.3) return { x: p.x, y: dy < 0 ? p.y - FRAME / 2 - 4 : p.y + FRAME / 2 + 12, anchor: 'middle' }
  return { x: dx > 0 ? p.x + FRAME / 2 + 4 : p.x - FRAME / 2 - 4, y: p.y + 5, anchor: dx > 0 ? 'start' : 'end' }
}

type Scene = {
  entries: Entry[]
  board: Board
  now: number
  c: Palette
  names: Strings['stations']
  shift: number
  isStill: boolean
  /** The context each station's calls added, with `contextCost` on, where the label says it too. */
  spent: Board['spent'] | undefined
}

function station(s: (typeof STATIONS)[number], i: number, { entries, board, now, c, names, shift, isStill, spent }: Scene): string {
  const p = place(i, shift)
  const count = board.counts[s.id] ?? 0
  const own = entries.filter(e => e.station === s.id)
  const running = own.filter(e => e.status === 'run')
  const crew = s.id === 'agents' ? (board.agents ?? []).length : 0
  const isBusy = running.length > 0 || crew > 0
  const alarm = own.filter(e => e.status === 'block' || e.status === 'err').pop()
  const isAlarm = alarm !== undefined && now - (alarm.endedAt ?? alarm.startedAt) < ALARM_MS
  const hue = hueOf(c, s.id)

  // Brightest while it works, its own hue once used, grey before it ever was.
  const ink = isAlarm ? c.red : count > 0 || isBusy ? hue : c.dim
  const word = isAlarm || isBusy ? c.bone : count > 0 ? c.ash : c.dim

  const alarmAge = alarm === undefined ? Infinity : now - (alarm.endedAt ?? alarm.startedAt)
  const since = now - Math.min(...running.map(e => e.startedAt), now)
  const beat = clock(-(since % BOB_MS))

  let out = ''
  // A fault's dashed frame blinks twice as it lands, then stays.
  if (isAlarm) out += frame(p, FRAME, c.red, true, !isStill && alarmAge < BLINK_MS ? steps('1;0;1;0;1', '0;.2;.4;.6;.8', alarmAge, BLINK_MS) : '')
  else if (isBusy && isStill) out += frame(p, FRAME, hue, false)
  else if (isBusy) {
    // The frame swells one step and back in time with the hop, like a cursor over a slot.
    const loop = (values: string): string => `<animate attributeName="opacity" values="${values}" keyTimes="0;.5" calcMode="discrete" begin="${beat}" dur="${clock(BOB_MS)}" repeatCount="indefinite"/>`
    out += frame(p, FRAME, hue, false, loop('1;0'))
    out += frame(p, FRAME + 4, hue, false, loop('0;1'), 0)
  }

  // A fault shakes the sprite as it lands; a busy sprite hops one sprite pixel and back, in two steps.
  let motion = ''
  if (!isStill && isAlarm && alarmAge < SHAKE_MS) {
    motion = `<animateMotion path="M${-CELL} 0L${CELL} 0" calcMode="discrete" keyPoints=".5;0;1;0;1;.5" keyTimes="0;.15;.3;.45;.6;.75" begin="${clock(-alarmAge)}" dur="${clock(SHAKE_MS)}" fill="freeze"/>`
  } else if (isBusy && !isStill) {
    motion = `<animateMotion path="M0 0L0 ${-CELL}" calcMode="discrete" keyPoints="0;1" keyTimes="0;.5" begin="${beat}" dur="${clock(BOB_MS)}" repeatCount="indefinite"/>`
  }
  out += sprite(s.sprite, p, ink, motion, count > 0 || isBusy || isAlarm ? c.shade : undefined, isBusy || isAlarm ? 1 : count > 0 ? 0.8 : 1)

  // A call that just finished flashes the sprite white for a step, and a "+1" in the station's hue rises off it.
  const done = isStill ? undefined : own.filter(e => e.status === 'ok' && e.endedAt !== undefined && now - e.endedAt >= 0 && now - e.endedAt < FLOAT_MS).pop()
  if (done !== undefined) {
    const age = now - (done.endedAt as number)
    out += sprite(s.sprite, p, c.bone, steps('1;0', '0;.34', age, FLOAT_MS), undefined, 0)
    const rise = `<animateMotion path="M0 0L0 -6" calcMode="discrete" keyPoints="0;.5;1" keyTimes="0;.3;.6" begin="${clock(-age)}" dur="${clock(FLOAT_MS)}" fill="freeze"/>`
    // Above the sprite, unless the station's own label is there: then beside it, on the side away from the label.
    const over = labelAt(p)
    const isLabelAbove = over.anchor === 'middle' && over.y < p.y
    out += pixelText([{ text: '+1', color: hue }], isLabelAbove ? p.x + SPRITE / 2 + 4 : p.x, isLabelAbove ? p.y - 4 : p.y - SPRITE / 2 - 4, isLabelAbove ? 'start' : 'middle', rise + steps('1;0', '0;.85', age, FLOAT_MS))
  }

  // Memory keeps two counts: what was asked for, and what a hook brought down unasked.
  const pushed = s.id === 'memory' ? Math.min(count, board.pushed ?? 0) : 0
  const asked = count - pushed
  const tokens = spent?.[s.id] ?? 0
  const faults = board.faults?.[s.id] ?? 0
  const figures = count === 0 ? '' : ` ${pushed === 0 ? count : `${asked > 0 ? `${asked} ` : ''}↓${pushed}`}${tokens > 0 ? ` · ${formatTokens(tokens)}` : ''}`
  const runs: Run[] = [
    { text: names[s.id], color: word },
    { text: figures, color: c.dim },
    { text: crew > 0 ? ` ×${crew}` : '', color: hue },
    { text: faults > 0 ? ` !${faults > 99 ? '99+' : faults}` : '', color: c.red },
  ]
  const width = runs.reduce((sum, r) => sum + textBits(r.text).width, 0)
  let l = labelAt(p)
  // A label that would run off the drawing beside its station goes under it instead.
  if ((l.anchor === 'start' && l.x + width > W - 2) || (l.anchor === 'end' && l.x - width < 2)) l = { x: p.x, y: p.y + FRAME / 2 + 12, anchor: 'middle' }
  out += pixelText(runs, l.x, l.y, l.anchor)
  return out
}

/**
 * The board as one SVG. With `withSpent`, and `contextCost` on, each station's label also says how much of the
 * context its calls added; for now only the desktop map asks for that.
 */
export function drawMap(board: Board, now: number, setup: Setup, withSpent = false): string {
  const c: Palette = { ...(setup.theme === 'light' ? LIGHT : DARK), ...setup.colors }
  // How many places the ring is turned. The stations keep their order, so the far side of the person is always the network.
  const shift = setup.layout === 'you-bottom' ? STATIONS.length / 2 : 0
  const core: Point = { x: CX, y: CY }
  const recent = board.entries.slice(-40)
  const isStill = setup.motion === 'reduced'
  const anyRunning = recent.some(e => e.status === 'run')

  const name = (board.model !== undefined ? shortModel(board.model) : setup.core).slice(0, 12)
  const nameWidth = textBits(name).width
  const coreW = even(Math.max(64, nameWidth + 14))
  const coreTop = CY - CORE_H / 2

  let body = ''
  if (setup.background !== 'transparent') {
    body += `<path d="${notched(0, 0, W, H)}" fill="${c.ground}"/>`
    body += `<path d="${ring(0, 0, W, H)}" fill="${c.spoke}"/>`
  }

  // Spokes first, a whole-pixel line each: firmer with use, the accent while a call runs on it.
  STATIONS.forEach((s, i) => {
    const p = place(i, shift)
    const a = boxEdge(core, p, coreW / 2 + 3, CORE_H / 2 + 3)
    const b = boxEdge(p, core, FRAME / 2 + 2, FRAME / 2 + 2)
    const cells = cellLine(a, b)
    const d = cellsPath(cells)
    const n = board.counts[s.id] ?? 0
    const isRunning = recent.some(e => e.station === s.id && e.status === 'run') || (s.id === 'agents' && (board.agents ?? []).length > 0)
    const hue = hueOf(c, s.id)
    body += `<path d="${d}" fill="${c.spoke}"/>`
    if (isRunning) body += `<path d="${d}" fill="${hue}"/>`
    else if (n > 0) body += `<path d="${d}" fill="${c.line}" opacity="${n >= 32 ? 1 : n >= 8 ? 0.75 : 0.5}"/>`

    // A call that just started lights its spoke for a moment and goes out in one step.
    const started = recent.filter(e => e.station === s.id && e.status !== 'run' && now - e.startedAt < GLOW_MS / 2).pop()
    if (started !== undefined && !isRunning) {
      const bad = started.status === 'block' || started.status === 'err'
      body += `<path d="${d}" fill="${bad ? c.red : hue}" opacity="0"><animate attributeName="opacity" values="1;0" calcMode="discrete" begin="${clock(started.startedAt - now)}" dur="${clock(GLOW_MS)}" fill="freeze"/></path>`
    }

    // While a call runs, a packet steps from the core down the spoke, cell to cell, over and over.
    if (isRunning && !isStill && cells.length > 1) {
      const first = recent.filter(e => e.station === s.id && e.status === 'run').map(e => e.startedAt)
      const since = now - Math.min(now, ...first)
      const stops = [0, 1, 2, 3, 4, 5].map(k => cells[Math.round((k * (cells.length - 1)) / 5)] as Point)
      const lengths = stops.map((q, k) => (k === 0 ? 0 : Math.hypot(q.x - (stops[k - 1] as Point).x, q.y - (stops[k - 1] as Point).y)))
      const total = lengths.reduce((sum, v) => sum + v, 0) || 1
      let run = 0
      const keyPoints = lengths.map(v => ((run += v) / total).toFixed(3)).join(';')
      const path = `M${stops.map(q => `${q.x} ${q.y}`).join('L')}`
      const step = PACKET_MS / 6
      // Two fading afterimages trail it, each where it stood a step and two steps ago.
      for (const [lag, fade] of [[2, 0.25], [1, 0.5], [0, 1]] as const) {
        const at = (since + PACKET_MS - lag * step) % PACKET_MS
        body +=
          `<rect x="-1" y="-1" width="4" height="4" fill="${c.bone}"${fade < 1 ? ` opacity="${fade}"` : ''}>` +
          `<animateMotion path="${path}" calcMode="discrete" keyPoints="${keyPoints}" keyTimes="0;.17;.33;.5;.67;.83" begin="${clock(-at)}" dur="${clock(PACKET_MS)}" repeatCount="indefinite"/></rect>`
      }
      // Where it lands, a spark of four pixels flashes for a step.
      const end = stops[stops.length - 1] as Point
      const spark = [[-4, 0], [4, 0], [0, -4], [0, 4]].map(([dx, dy]) => `M${end.x + (dx as number)} ${end.y + (dy as number)}h${CELL}v${CELL}h${-CELL}z`).join('')
      body += `<path d="${spark}" fill="${hue}" opacity="0"><animate attributeName="opacity" values="0;1;0" keyTimes="0;.83;.95" calcMode="discrete" begin="${clock(-(since % PACKET_MS))}" dur="${clock(PACKET_MS)}" repeatCount="indefinite"/></path>`
    }
  })

  const scene: Scene = { entries: recent, board, now, c, names: setup.t.stations, shift, isStill, spent: withSpent && setup.contextCost ? board.spent : undefined }
  body += STATIONS.map((s, i) => station(s, i, scene)).join('')

  // The core: a panel with knocked-out corners, the model's name, and the context window as a bar of blocks.
  const left = CX - coreW / 2
  body +=
    `<path d="${notched(left, coreTop, coreW, CORE_H)}" fill="${c.raised}"/>`
  body += `<path d="${ring(left, coreTop, coreW, CORE_H)}" fill="${anyRunning ? c.accent : c.line}"/>`

  const switchAge = board.switchedAt === undefined ? Infinity : now - board.switchedAt
  const isSwitching = switchAge >= 0 && switchAge < SWITCH_MS
  const hasBar = board.context !== undefined
  // A new model's name blinks twice as it takes the core.
  const blink = isSwitching && !isStill && switchAge < BLINK_MS ? steps('1;0;1;0;1', '0;.2;.4;.6;.8', switchAge, BLINK_MS) : ''
  body += pixelText([{ text: name, color: isSwitching ? c.accent : c.bone }], CX, hasBar ? coreTop + 19 : CY + 5, 'middle', blink)
  if (hasBar) {
    const full = Math.max(0, Math.min(100, Math.round(board.context as number)))
    const lit = Math.round(full / 10)
    const barLeft = CX - (BAR_BLOCKS * 5 - 1) / 2
    // A meter: the first six blocks are safe, the next two a warning, the last two the end of the window.
    const lane = { off: '', ok: '', warn: '', red: '' }
    for (let k = 0; k < BAR_BLOCKS; k++) {
      const block = `M${Math.round(barLeft + k * 5)} ${coreTop + 27}h4v6h-4z`
      lane[k >= lit ? 'off' : k < 6 ? 'ok' : k < 8 ? 'warn' : 'red'] += block
    }
    if (lane.off !== '') body += `<path d="${lane.off}" fill="${c.spoke}"/>`
    if (lane.ok !== '') body += `<path d="${lane.ok}" fill="${c.ok}"/>`
    if (lane.warn !== '') body += `<path d="${lane.warn}" fill="${c.warn}"/>`
    if (lane.red !== '') body += `<path d="${lane.red}" fill="${c.red}"/>`
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * ZOOM}" height="${H * ZOOM}" shape-rendering="crispEdges">${setup.theme === 'auto' ? lightRules(setup.colors) : ''}${body}</svg>`
}
