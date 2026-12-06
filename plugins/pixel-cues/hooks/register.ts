import type { EngineInterface, Register, ThemeSound } from 'claude-code'

export type CueName = 'done' | 'ask' | 'error' | 'send' | 'tool' | 'compact'
const CUES: readonly CueName[] = ['done', 'ask', 'error', 'send', 'tool', 'compact']
/** Where a person drops sound files of their own, named after the cue they replace: `sounds/done.wav`. */
export const SOUNDS_DIR = 'sounds'
const PLAYABLE = /\.(wav|mp3|aiff?|m4a|caf)$/i

// Square and triangle waves with short releases: the sound of an 8-bit handheld, written from scratch.
export const SOUND: ThemeSound = {
  cues: {
    done: {
      layers: [
        { wave: 'square', notes: ['C5', 'E5', 'G5', 'C6'], step: 0.07, attack: 0.002, release: 0.14, gain: 0.3, filter: { type: 'lowpass', hz: 3200 } },
        { wave: 'triangle', notes: ['C4', 'G4'], step: 0.14, attack: 0.002, release: 0.2, gain: 0.35 },
      ],
    },
    ask: {
      layers: [{ wave: 'square', notes: ['E6', 'B5', 'E6'], step: 0.08, attack: 0.002, release: 0.07, gain: 0.25, filter: { type: 'lowpass', hz: 3600 } }],
    },
    error: {
      layers: [
        { wave: 'square', notes: ['G4', 'D#4', 'C4'], step: 0.1, attack: 0.002, release: 0.16, gain: 0.28, glide: -1, filter: { type: 'lowpass', hz: 1800 } },
        { wave: 'triangle', notes: ['C3'], attack: 0.002, release: 0.35, gain: 0.3 },
      ],
    },
    send: {
      layers: [{ wave: 'square', notes: ['G5', 'D6'], step: 0.04, attack: 0.002, release: 0.05, gain: 0.15, filter: { type: 'lowpass', hz: 3000 } }],
    },
    tool: {
      layers: [{ wave: 'triangle', notes: ['A6'], attack: 0.002, release: 0.03, gain: 0.06 }],
    },
    compact: {
      layers: [
        { wave: 'white', attack: 0.01, release: 0.35, gain: 0.12, filter: { type: 'lowpass', hz: 5000, to: 400 } },
        { wave: 'square', notes: ['C6', 'G5', 'E5', 'C5'], step: 0.05, attack: 0.002, release: 0.06, gain: 0.12, filter: { type: 'lowpass', hz: 2600 } },
      ],
    },
  },
}

/** The person's own files in `sounds/`, by the cue each replaces. A name that is no cue is left alone. */
export async function findOwnSounds($: EngineInterface): Promise<Partial<Record<CueName, string>>> {
  const dir = `${$.plugin.root}/${SOUNDS_DIR}`
  if (!(await $.fs.exists(dir))) return {}
  const own: Partial<Record<CueName, string>> = {}
  const entries = [...(await $.fs.list(dir))].sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    if (entry.kind !== 'file' || !PLAYABLE.test(entry.name)) continue
    const cue = CUES.find(name => name === entry.name.replace(PLAYABLE, '').toLowerCase())
    if (cue !== undefined && own[cue] === undefined) own[cue] = `${SOUNDS_DIR}/${entry.name}`
  }
  return own
}

/** The theme's cues less the ones a file of the person's own plays instead, so no moment sounds twice. */
export function cuesLeft(own: Partial<Record<CueName, string>>): ThemeSound {
  const cues = Object.fromEntries(Object.entries(SOUND.cues ?? {}).filter(([name]) => own[name as CueName] === undefined))
  return { cues }
}

/** Plays the person's own file for `cue`, if they gave one. Not awaited: the moment it marks never waits on the sound. */
function playOwn($: EngineInterface, own: Partial<Record<CueName, string>>, cue: CueName): void {
  const asset = own[cue]
  if (asset === undefined) return
  $.audio.play({ asset }).catch((error: unknown) => {
    $.ui.status(`pixel-cues: ${asset} did not play: ${error instanceof Error ? error.message : String(error)}`)
  })
}

export const register: Register = on => {
  // Found again at each start, a reload included, so a file dropped in is heard from the next reload on.
  let own: Partial<Record<CueName, string>> = {}

  on('session.start', async ($, e, next) => {
    own = await findOwnSounds($)
    // A build that does not take `sound` refuses the whole set; say so in the status line rather than drop it.
    try {
      const set = await $.theme.set({ sound: cuesLeft(own) })
      if (!set.isDrawn) $.ui.status(`pixel-cues: ${set.reason}`)
    } catch (error) {
      $.ui.status(`pixel-cues: ${error instanceof Error ? error.message : String(error)}`)
    }
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    playOwn($, own, 'send')
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    if (e.agentId === undefined) playOwn($, own, 'tool')
    return next(e)
  })

  on('session.compact', async ($, e, next) => {
    if (e.agentId === undefined) playOwn($, own, 'compact')
    return next(e)
  })

  // A permission prompt or a question waiting on the person; the reminder after a minute idle is not one.
  on('classic.Notification', async ($, e, next) => {
    if (e.notification_type !== 'idle_prompt') playOwn($, own, 'ask')
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      if (e.reason === 'answer') playOwn($, own, 'done')
      else if (e.reason === 'error' || e.reason === 'refusal') playOwn($, own, 'error')
    }
    return next(e)
  })
}
