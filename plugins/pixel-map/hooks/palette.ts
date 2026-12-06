// The map's colors: the dark and the light palette, the rules that turn one into the other, and the names a person writes for them.

export type Palette = {
  ground: string
  raised: string
  line: string
  spoke: string
  bone: string
  ash: string
  dim: string
  accent: string
  hot: string
  red: string
  mem: string
  memHot: string
  /** The route between stations: as light as the words on a dark ground, a soft grey on a light one, where a thin dark line weighs much more. */
  trail: string
  /** Each station's own hue; memory's is `mem`. */
  you: string
  model: string
  files: string
  shell: string
  web: string
  browser: string
  agents: string
  skills: string
  hooks: string
  /** The pixel drop shadow under each sprite. */
  shade: string
  /** The context meter: the safe blocks, then the ones near the end. Past those it is `red`. */
  ok: string
  warn: string
}

export const DARK: Palette = {
  ground: '#17171a',
  raised: '#1d1d21',
  line: '#4a4a52',
  spoke: '#2c2c32',
  bone: '#e6e6ea',
  ash: '#a1a1aa',
  dim: '#84848d',
  accent: '#8fb0dc',
  hot: '#c6d5e7',
  red: '#e07a6b',
  mem: '#e88fb4',
  memHot: '#f4c1d6',
  trail: '#8b8b94',
  you: '#f4b183',
  model: '#6fd3c3',
  files: '#8aa8f2',
  shell: '#92d67c',
  web: '#5ec8de',
  browser: '#f09a5e',
  agents: '#c29ff0',
  skills: '#ecd468',
  hooks: '#d6b28a',
  shade: '#0b0b10',
  ok: '#7fd67a',
  warn: '#f0c24f',
}

export const LIGHT: Palette = {
  ground: '#fafafa',
  raised: '#ffffff',
  line: '#c4c4cc',
  spoke: '#e4e4e8',
  bone: '#1e1e22',
  ash: '#55555e',
  dim: '#71717a',
  accent: '#3d6390',
  hot: '#2a4b73',
  red: '#b5463a',
  mem: '#b0406f',
  memHot: '#8a2f56',
  trail: '#a4a4ad',
  you: '#b5652a',
  model: '#1f8a7c',
  files: '#3d5fc0',
  shell: '#3f8a2a',
  web: '#1f7f96',
  browser: '#b85a1a',
  agents: '#7a4fc0',
  skills: '#8f7a10',
  hooks: '#8a6a3f',
  shade: '#d4d4dc',
  ok: '#2f8a3a',
  warn: '#a8740f',
}

/**
 * For `auto`: the drawing is made in the dark palette, and these rules repaint it where the surface around it is light.
 * Every color on the map is one of the palette's, written as a plain attribute, so a rule per color reaches all of it;
 * a surface that drops the rules shows the dark map, whole.
 */
export const lightRules = (own: Partial<Palette> = {}): string =>
  `<style>@media (prefers-color-scheme: light){${(Object.keys(DARK) as (keyof Palette)[])
    // A color the person set stays as it is, and so does anything that shares its value with one.
    .filter(k => own[k] === undefined && !Object.values(own).includes(DARK[k]))
    .map(k => `[fill="${DARK[k]}"]{fill:${LIGHT[k]}}[stroke="${DARK[k]}"]{stroke:${LIGHT[k]}}`)
    .join('')}}</style>`

/** The names a person writes for the places of the palette. */
export const COLOR_NAMES: Record<string, keyof Palette> = {
  background: 'ground',
  node: 'raised',
  line: 'line',
  spoke: 'spoke',
  text: 'bone',
  label: 'ash',
  faint: 'dim',
  accent: 'accent',
  active: 'hot',
  error: 'red',
  memory: 'mem',
  memoryActive: 'memHot',
  route: 'trail',
  you: 'you',
  model: 'model',
  files: 'files',
  shell: 'shell',
  web: 'web',
  browser: 'browser',
  agents: 'agents',
  skills: 'skills',
  hooks: 'hooks',
  shadow: 'shade',
  meter: 'ok',
  meterWarn: 'warn',
}
