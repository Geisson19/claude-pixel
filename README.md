![claude-pixel: the title beside the pixel map, with a swatch of each station's colour](assets/banner.png)

# claude-pixel

Two Claude Code mods in a pixel-art style, in one marketplace:

- **pixel-map**: a small live map of the work in a pane beside the chat. The model sits in the middle and each kind of work has a station around it (you, memory, files, shell, network, browser, agents, skills, hooks), lit in its own colour while Claude uses it. A fork of [lot-map](https://github.com/alexeyw/lot-map) by Aleksei Volodin.
- **pixel-cues**: original 8-bit sound cues for the desktop app, with a chime when a turn ends, a blip when Claude asks and a buzz on an error. Any of them can be swapped for a sound file of your own.

Both run on your machine. The map reads names from the session and sends nothing anywhere. The cues play sounds and nothing else.

![The map in the dark theme: Files running, a fault on Shell](assets/map-dark.png)

![The map in the light theme: three subagents at work, the context window nearly full](assets/map-light.png)

*Drawn by the mod's own code from made-up sessions, not screenshots of the app.*

## Install

From a shell, either or both:

```bash
claude plugin marketplace add Geisson19/claude-pixel
claude plugin install pixel-map@claude-pixel
claude plugin install pixel-cues@claude-pixel
```

At the prompt of a terminal session:

```text
/plugin install pixel-map --marketplace Geisson19/claude-pixel
/plugin install pixel-cues --marketplace Geisson19/claude-pixel
```

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `Geisson19/claude-pixel`, then **Add plugin**.

Both take effect from the next session you start.

## pixel-map

The pane opens by itself when a session starts.

| What you see | What it means |
| --- | --- |
| A station in its own colour | it has been used this session; grey means not yet |
| A frame around a station, swelling as its icon hops | a call is running there |
| A packet stepping down a spoke, with a spark where it lands | the call travelling from the model to the station |
| A "+1" rising off a station | a call there just finished |
| A shake and a dashed red frame, `!n` on the label | a call there failed |
| The bar under the model's name | the context window: green, then amber, then red near the end |

Every move is a step of whole pixels, never a glide, and its **Motion** option set to `reduced` stops all of them while keeping the frames and colours. It draws as a picture or in braille in a terminal, and in VS Code. Options, colours of your own and what it reads are in [its README](plugins/pixel-map/README.md).

## pixel-cues

Press the speaker button in the session's title bar to turn the sound on. The cues are notes the desktop app synthesises from numbers, written for this mod: no recording is shipped.

| Cue | When |
| --- | --- |
| `done` | Claude finishes a turn |
| `ask` | a permission prompt or a question appears |
| `error` | the turn ends in an error |
| `send` | you send a message |
| `tool` | Claude starts a tool call (a soft tick) |
| `compact` | the conversation is compacted |

### Sounds of your own

Put a file named after a cue (`done.wav`, `ask.mp3`; `.wav`, `.mp3`, `.aiff`, `.m4a` or `.caf`) in the plugin's `sounds` folder. That moment then plays your file instead of the built-in cue, and the other cues stay. The folder is read when a session starts.

```bash
open ~/.claude/plugins/cache/claude-pixel/pixel-cues/*/sounds
```

**Use only sounds you have the right to use.** Audio from a game or an app you own is still its maker's: keep it on your own machine. This repository ships none, and its `.gitignore` keeps that folder out of git so a fork cannot publish yours by accident. A plugin update replaces the cached folder, so keep your own copies elsewhere too.

## What to expect

- **The pane** draws on the desktop app, a terminal and VS Code. **The cues** play in the desktop app; files of your own play wherever Claude Code runs on macOS.
- **One theme at a time.** pixel-cues sets its sound through the app's theme, so another theme mod (such as `theme-examples`) replaces it, and it replaces theirs.
- **Do not run pixel-map beside lot-map.** Both draw the same kind of pane.

## Requirements

Built and tested on Claude Code 2.1.336 on macOS. The cues need the desktop app's Code tab.

## Developing

```bash
claude plugin test plugins/pixel-map
claude plugin test plugins/pixel-cues
claude plugin validate plugins/pixel-map
claude plugin validate plugins/pixel-cues
```

`node assets/render.mjs` redraws every image in this repository (the icons, the banner and the two maps) from the mods' own code. It needs Chrome and the `playwright-core` package.

## License

MIT, in [LICENSE](LICENSE).

- **pixel-map** is a fork of lot-map, © 2026 Aleksei Volodin, under the MIT license. Its [LICENSE](plugins/pixel-map/LICENSE) keeps his notice beside this fork's.
- **Font.** The map's bitmap letters are the X.Org misc-fixed fonts, in the public domain ([FONTS.md](plugins/pixel-map/FONTS.md)).
- **Original work.** The sprites, the colours, the sound cues and the images are original to this repository.
- **Not affiliated.** Neither mod is affiliated with or endorsed by any game studio.
