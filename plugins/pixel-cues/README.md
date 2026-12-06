# pixel-cues

Original 8-bit sound cues for the Claude desktop app, written as notes the app synthesises: square and triangle waves with short releases. When a session starts, the mod sets them with `$.theme.set({ sound })`. Press the speaker button in the session's title bar to hear them.

| Cue | When | Sound |
| --- | --- | --- |
| `done` | Claude finishes a turn | a rising C major arpeggio over a bass fifth |
| `ask` | a permission prompt or a question appears | a three-note blip |
| `error` | the turn ends in an error | a falling minor line over a low C |
| `send` | you send a message | a short two-note blip |
| `tool` | Claude starts a tool call | a soft tick |
| `compact` | the conversation is compacted | a falling sweep |

## Sounds of your own

A file in `sounds/` named after a cue (`done.wav`, `Ask.MP3`; `.wav`, `.mp3`, `.aiff`, `.m4a` or `.caf`) plays at that moment instead of the built-in cue, through `$.audio.play`. That cue is left out of the theme, so the moment never sounds twice. Other names are ignored, and the folder is read when a session starts or the mod reloads. Files of your own play on macOS, where Claude Code plays a clip with `afplay`.

Use only sounds you have the right to use, and keep them on your machine. The repository's `.gitignore` keeps `sounds/` out of git.

## What it touches

It hooks the session's start (to read `sounds/` and set the theme), each prompt, tool call, compaction, notification and turn end (to play a file of your own, when you gave one). It makes no network call, runs no program and keeps nothing.

## Developing

```bash
claude plugin test .
claude plugin validate .
```

## License

[MIT](LICENSE).
