import { expect, test } from 'claude-code/testing'
import type { ThemeSetArgs } from 'claude-code'

const file = (name: string) => ({ name, kind: 'file' as const, size: 1000, mtimeMs: 0, isLink: false })

test('a file of your own plays at its moment in place of that cue, and the other cues stay', async ($, on) => {
  const played: string[] = []
  const themes: ThemeSetArgs[] = []
  on('fs.exists', () => ({ value: true }))
  on('fs.list', () => ({ value: [file('done.wav'), file('Ask.MP3'), file('notes.txt'), file('victory.wav')] }))
  on('theme.set', (_, e) => {
    themes.push(e)
    return { value: { isDrawn: true, requestId: 'r' } }
  })
  on('audio.play', (_, e) => {
    played.push('asset' in e.clip && e.clip.asset !== undefined ? e.clip.asset : '?')
    return { value: undefined }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))
  on('classic.Notification', () => ({}))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const cues = Object.keys(themes[0]?.sound?.cues ?? {}).sort()
  expect(cues).toEqual(['compact', 'error', 'send', 'tool'])

  await $.turn.complete({ answer: 'ok', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' })
  await $.classic.Notification({ message: 'Claude needs your permission', notification_type: 'permission_prompt' })
  await $.classic.Notification({ message: 'Claude is waiting', notification_type: 'idle_prompt' })
  // A subagent's end is not the turn's.
  await $.turn.complete({ answer: 'report', durationMs: 1, isAborted: false, turnId: 't2', reason: 'answer', agentId: 'a1' })
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't3', reason: 'error' })

  expect(played).toEqual(['sounds/done.wav', 'sounds/Ask.MP3'])
})

test('with no sounds folder every cue is the built-in chiptune and nothing plays from a file', async ($, on) => {
  const played: unknown[] = []
  const themes: ThemeSetArgs[] = []
  on('fs.exists', () => ({ value: false }))
  on('theme.set', (_, e) => {
    themes.push(e)
    return { value: { isDrawn: true, requestId: 'r' } }
  })
  on('audio.play', (_, e) => {
    played.push(e)
    return { value: undefined }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.complete({ answer: 'ok', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' })

  expect(Object.keys(themes[0]?.sound?.cues ?? {}).sort()).toEqual(['ask', 'compact', 'done', 'error', 'send', 'tool'])
  expect(played).toEqual([])
})

test('a session with no app attached yet keeps the cues and shows no status', async ($, on) => {
  const themes: ThemeSetArgs[] = []
  const statuses: unknown[] = []
  on('fs.exists', () => ({ value: false }))
  on('theme.set', (_, e) => {
    themes.push(e)
    return { value: { isDrawn: false, requestId: 'r', reason: 'no attached client draws themes yet' } }
  })
  on('ui.status', (_, e) => {
    statuses.push(e)
    return { value: undefined }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  expect(themes.length).toBe(1)
  expect(statuses).toEqual([])
})
