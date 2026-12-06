// Draws the repository's images from the mods' own code: the two icons, the banner and the illustrations.
// Run from the repository root: `node assets/render.mjs`. It needs Chrome and the `playwright-core` package, found from
// here or from the folder `PLAYWRIGHT_FROM` names (`PLAYWRIGHT_FROM=/path/to/node_modules/ node assets/render.mjs`).
import { createRequire, registerHooks } from 'node:module'
import { existsSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith('.') && !/\.[cm]?[jt]sx?$/.test(spec)) {
      for (const ext of ['.ts', '.tsx']) {
        const url = new URL(spec + ext, ctx.parentURL)
        if (existsSync(fileURLToPath(url))) return next(url.href, ctx)
      }
    }
    return next(spec, ctx)
  },
  load(url, ctx, next) {
    if (url.endsWith('.ts')) return { ...next(url, { ...ctx, format: 'module-typescript' }), format: 'module-typescript' }
    return next(url, ctx)
  },
})

const root = new URL('..', import.meta.url)
const hooks = new URL('plugins/pixel-map/hooks/', root)
const { drawMap } = await import(new URL('draw.ts', hooks).href)
const { setupFrom, STATIONS } = await import(new URL('setup.ts', hooks).href)
const { DARK } = await import(new URL('palette.ts', hooks).href)
const { textBits } = await import(new URL('raster.ts', hooks).href)
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright-core')

const sprite = id => STATIONS.find(s => s.id === id).sprite

/** Lit cells of a bitmap as one path of upright squares, `cell` pixels each. */
function cells(rows, x0, y0, cell) {
  let d = ''
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') d += `M${x0 + x * cell} ${y0 + y * cell}h${cell}v${cell}h${-cell}z` }))
  return d
}

/** A word in the map's bitmap font, `cell` pixels to a font pixel. */
function word(text, x0, y0, cell, fill) {
  const b = textBits(text)
  let d = ''
  for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) if (b.bit(x, y)) d += `M${x0 + x * cell} ${y0 + y * cell}h${cell}v${cell}h${-cell}z`
  return { svg: `<path d="${d}" fill="${fill}"/>`, width: b.width * cell }
}

/** A dark tile with knocked-out corners, as the map's own panels are. */
function tile(size, cell) {
  const n = cell * 2
  return `<path d="M${n} 0h${size - 2 * n}v${size}h${-(size - 2 * n)}zM0 ${n}h${n}v${size - 2 * n}h${-n}zM${size - n} ${n}h${n}v${size - 2 * n}h${-n}z" fill="${DARK.ground}"/>`
}

/** The map's icon: the model's chip in the middle, four stations around it in their own hues, spokes between. */
function mapIcon() {
  const S = 512, c = 16
  let body = tile(S, c)
  const chip = sprite('model')
  const at = (S - 11 * c) / 2
  const dot = [[256, 72, DARK.you], [440, 256, DARK.files], [256, 440, DARK.shell], [72, 256, DARK.agents]]
  for (const [x, y, hue] of dot) {
    const dx = Math.sign(x - 256), dy = Math.sign(y - 256)
    for (let k = 7; k <= 10; k++) body += `<rect x="${256 - c / 2 + dx * k * c}" y="${256 - c / 2 + dy * k * c}" width="${c}" height="${c}" fill="${DARK.line}"/>`
    body += `<rect x="${x - 1.5 * c + c}" y="${y - 1.5 * c + c}" width="${3 * c}" height="${3 * c}" fill="${DARK.shade}"/><rect x="${x - 1.5 * c}" y="${y - 1.5 * c}" width="${3 * c}" height="${3 * c}" fill="${hue}"/>`
  }
  body += `<path d="${cells(chip, at + c, at + c, c)}" fill="${DARK.shade}"/><path d="${cells(chip, at, at, c)}" fill="${DARK.model}"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" shape-rendering="crispEdges">${body}</svg>`
}

/** The sound cues' icon: a speaker and two arcs of sound, in pixels. */
function cuesIcon() {
  const S = 512, c = 24
  const speaker = ['.....#.....', '....##.....', '...###.....', '#######....', '#######....', '#######....', '#######....', '#######....', '...###.....', '....##.....', '.....#.....']
  const waves = ['..#.....', '...#....', '....#...', '....#...', '....#...', '....#...', '....#...', '...#....', '..#.....']
  const far = ['.#......', '..#.....', '...#....', '...#....', '...#....', '...#....', '...#....', '...#....', '...#....', '..#.....', '.#......']
  const x0 = 96, y0 = (S - 11 * c) / 2
  let body = tile(S, 16)
  body += `<path d="${cells(speaker, x0 + c / 2, y0 + c / 2, c)}" fill="${DARK.shade}"/><path d="${cells(speaker, x0, y0, c)}" fill="${DARK.skills}"/>`
  body += `<path d="${cells(waves, x0 + 5 * c, y0 + c, c)}" fill="${DARK.model}"/>`
  body += `<path d="${cells(far, x0 + 9 * c, y0, c)}" fill="${DARK.mem}"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" shape-rendering="crispEdges">${body}</svg>`
}

// Sample boards, made up for the pictures: a turn at work, and one with three subagents near the end of its context.
const now = 100_000
const entry = (id, station, label, startedAt, endedAt, status = 'ok', extra = {}) => ({ id, station, label, from: 'core', startedAt, endedAt, status, ...extra })
const work = {
  entries: [
    entry('1', 'you', 'new message', 80_000, 80_000, 'ok', { from: 'inbound' }),
    entry('2', 'hooks', 'added memory', 80_100, 80_100),
    entry('3', 'memory', '3 records', 80_200, 80_900),
    entry('4', 'model', 'step 1', 81_000, 82_000),
    entry('5', 'files', 'Grep', 90_000, 90_300),
    entry('6', 'shell', 'npm test', 95_000, 98_000, 'err'),
    entry('7', 'files', 'auth/tokens.ts', 99_200, undefined, 'run'),
    entry('9', 'model', 'step 2', 99_000, 99_600),
  ],
  counts: { you: 1, hooks: 1, memory: 1, model: 2, files: 4, shell: 1 },
  faults: { shell: 1 },
  model: 'claude-opus-5-5',
  context: 66,
}
const crew = { ...work, agents: ['a', 'b', 'c'], context: 93 }

function banner(map) {
  const W = 1280, H = 480
  const title = word('claude-pixel', 72, 150, 6, DARK.bone)
  const line1 = word('a pixel-art map of the work', 74, 270, 3, DARK.ash)
  const line2 = word('and 8-bit sound cues', 74, 318, 3, DARK.ash)
  const hues = ['you', 'model', 'mem', 'files', 'shell', 'web', 'browser', 'agents', 'skills', 'hooks']
  const swatches = hues.map((h, i) => `<rect x="${74 + i * 36}" y="372" width="24" height="24" fill="${DARK[h]}"/>`).join('')
  const inner = map.replace('<svg ', `<svg x="${W - 664 - 48}" y="${(H - 456) / 2}" `)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" shape-rendering="crispEdges"><rect width="${W}" height="${H}" fill="#111114"/>${title.svg}${line1.svg}${line2.svg}${swatches}${inner}</svg>`
}

const out = (name, svg) => writeFileSync(fileURLToPath(new URL(name, root)), svg)
const dark = drawMap(work, now, setupFrom({ theme: 'dark' }), true)
const light = drawMap(crew, now, setupFrom({ theme: 'light' }), true)

const browser = await chromium.launch({ channel: 'chrome' })
async function shot(svg, file, width, height, background = 'transparent') {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  await page.setContent(`<body style="margin:0;background:${background}">${svg}</body>`)
  await page.evaluate(() => document.querySelector('svg').pauseAnimations())
  await page.screenshot({ path: fileURLToPath(new URL(file, root)), clip: { x: 0, y: 0, width, height }, omitBackground: background === 'transparent' })
  await page.close()
}
await shot(mapIcon(), 'plugins/pixel-map/.claude-plugin/icon.png', 512, 512)
await shot(cuesIcon(), 'plugins/pixel-cues/.claude-plugin/icon.png', 512, 512)
await shot(mapIcon(), '.claude-plugin/icon.png', 512, 512)
await shot(banner(dark), 'assets/banner.png', 1280, 480)
await shot(dark, 'assets/map-dark.png', 664, 456)
await shot(light, 'assets/map-light.png', 664, 456)
await browser.close()
console.log('drew: 3 icons, banner, map-dark, map-light')
