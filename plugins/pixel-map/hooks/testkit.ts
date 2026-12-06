// Reads the drawing's pixel letters back for the tests: the map writes words as filled paths, not <text>.
import { textBits } from './raster'

/** The rows of lit pixels that spell `text`, each run as `x,y,width`, measured from its own top-left pixel. */
function spelled(text: string): string {
  const bits = textBits(text)
  const runs: [number, number, number][] = []
  for (let y = 0; y < bits.height; y++) {
    let x = 0
    while (x < bits.width) {
      if (bits.bit(x, y) === 0) {
        x++
        continue
      }
      const start = x
      while (x < bits.width && bits.bit(x, y) === 1) x++
      runs.push([start, y, x - start])
    }
  }
  return normalized(runs)
}

/** A path of `M x y h w v1 h-w z` runs, as `spelled` gives it, or `''` for any other path. */
function shapeOf(d: string): string {
  const runs: [number, number, number][] = []
  for (const sub of d.split('z').filter(s => s !== '')) {
    const m = /^M(-?\d+) (-?\d+)h(\d+)v1h-\d+$/.exec(sub)
    if (m === null) return ''
    runs.push([Number(m[1]), Number(m[2]), Number(m[3])])
  }
  return normalized(runs)
}

function normalized(runs: readonly [number, number, number][]): string {
  if (runs.length === 0) return ''
  const left = Math.min(...runs.map(r => r[0]))
  const top = Math.min(...runs.map(r => r[1]))
  return runs.map(([x, y, w]) => `${x - left},${y - top},${w}`).join(' ')
}

/** Every run of pixel letters in the drawing, with its colour. */
export function letterPaths(svg: string): { shape: string; fill: string }[] {
  return [...svg.matchAll(/<path d="([^"]*)" fill="(#[0-9a-f]{6})"(?: opacity="[^"]*")?(?:\/>|>)/g)].map(m => ({ shape: shapeOf(m[1] ?? ''), fill: m[2] ?? '' }))
}

/** Whether the drawing writes `text` in pixel letters, in `fill` if given, wherever it stands. */
export function writes(svg: string, text: string, fill?: string): boolean {
  const want = spelled(text)
  return letterPaths(svg).some(p => p.shape === want && (fill === undefined || p.fill === fill))
}

/** How many times the drawing writes `text` in pixel letters, in `fill` if given. */
export function countWrites(svg: string, text: string, fill?: string): number {
  const want = spelled(text)
  return letterPaths(svg).filter(p => p.shape === want && (fill === undefined || p.fill === fill)).length
}

/** The top-left pixel of the first place the drawing writes `text`, if it does. */
export function whereWritten(svg: string, text: string): { x: number; y: number } | undefined {
  const want = spelled(text)
  for (const m of svg.matchAll(/<path d="([^"]*)" fill="#[0-9a-f]{6}"\/>/g)) {
    const d = m[1] ?? ''
    if (shapeOf(d) !== want) continue
    const points = [...d.matchAll(/M(-?\d+) (-?\d+)/g)].map(p => ({ x: Number(p[1]), y: Number(p[2]) }))
    return { x: Math.min(...points.map(p => p.x)), y: Math.min(...points.map(p => p.y)) }
  }
  return undefined
}

/**
 * The colour of every square ring around a station that shows at rest: a busy station wears one, solid, in its hue.
 * The step it swells to while it hops starts unseen (`opacity="0"`) and is not counted.
 */
export function stationFrames(svg: string): string[] {
  const ring = /<path d="M-?\d+ -?\d+h(\d+)v2h-\1zM-?\d+ -?\d+h\1v2h-\1zM-?\d+ -?\d+h2v\1h-2zM-?\d+ -?\d+h2v\1h-2z" fill="(#[0-9a-f]{6})"( opacity="0")?(?:\/>|>)/g
  return [...svg.matchAll(ring)].filter(m => m[3] === undefined).map(m => m[2] ?? '')
}

/** Whether a spoke, a path of whole cells only, is lit in `fill`. */
export function spokeLit(svg: string, fill: string): boolean {
  return [...svg.matchAll(/<path d="([^"]*)" fill="(#[0-9a-f]{6})"\/>/g)].some(m => m[2] === fill && /^(?:M-?\d+ -?\d+h2v2h-2z)+$/.test(m[1] ?? ''))
}

/** How many blocks of the context bar the drawing has, all of them or those in `fill`. */
export function barBlocks(svg: string, fill?: string): number {
  let n = 0
  for (const m of svg.matchAll(/<path d="([^"]*)" fill="(#[0-9a-f]{6})"\/>/g)) if (fill === undefined || m[2] === fill) n += (m[1] ?? '').split('h4v6h-4z').length - 1
  return n
}

/** The width and height the drawing is measured in, from its viewBox. */
export function viewBoxOf(svg: string): { width: number; height: number } {
  const m = /viewBox="0 0 (\d+) (\d+)"/.exec(svg)
  return { width: Number(m?.[1]), height: Number(m?.[2]) }
}
