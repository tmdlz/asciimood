<p align="center">
  <img src="assets/banner.png" alt="Asciimood: ASCII animations for Claude Code" width="100%">
</p>

<p align="center">
  <a href="https://asciimood.com"><b>asciimood.com</b></a> ·
  <a href="#install">Install</a> ·
  <a href="#free-and-pro">Free and Pro</a> ·
  <a href="LICENSE">MIT license</a>
</p>

# Asciimood

**Make your terminal beautiful while Claude works.**

Asciimood replaces the wall of tool calls in Claude Code with a looping ASCII animation that reacts to what the agent is doing: thinking, reading, writing, running a command, hitting an error, done. Errors and permission prompts always stay visible.

<p align="center">
  <img src="assets/demo.gif" alt="Install Asciimood, pick an animation, watch it play in Claude Code" width="100%">
</p>

## Install

Paste this at the prompt of a Claude Code session:

```
/plugin install asciimood --marketplace tmdlz/asciimood
```

Press `Enter`, answer `y`, press `Enter` again. That's it.

<details>
<summary>From a shell, or in the desktop app</summary>

```
claude plugin install asciimood --marketplace tmdlz/asciimood
```

Desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `tmdlz/asciimood`, then **Add plugin**.
</details>

## Your first two minutes

| | |
|---|---|
| **1. Install** | Paste the command above. |
| **2. Choose** | Type `/asciimood`. Your studio opens in the browser: pick an animation for each state, one for everything, or shuffle. |
| **3. Watch** | Ask Claude anything and it plays. No message to send? `/asciimood demo` shows it without using a single token. |

No account. The link is an anonymous id the plugin makes for itself, and the page stores only your picks.

## Free and Pro

| | Free | Pro |
|---|---|---|
| The plugin, complete | ✅ forever | ✅ |
| 7 free animations, one per state | ✅ | ✅ |
| Works on Mac, Linux, Windows | ✅ | ✅ |
| All the other animations, and every new one | | ✅ |
| Price | 0 € | 9 €, once, for 3 computers |

7 free animations, one per state; the rest with Pro. The free ones: Robot waiting (idle), Bolt (thinking), Scanner (reading), Character rain (writing), Robot (running), Robot error (error), Loading success (done). The plugin itself is complete and stays free. Pick a Pro animation without a key and the free one of that state plays instead. Bought Pro? Type `/asciimood` followed by the key from your purchase email (`/asciimood ASCIIMOOD-…`).

## Commands

| Command | What it does |
|---|---|
| `/asciimood` | Opens your studio to choose animations |
| `/asciimood demo` | Plays a made-up session with your setup. No model call, no tokens |
| `/asciimood tour` | Walks the animations you can play, 4 seconds each (`/asciimood tour 6` for 6 seconds, add `clean` to hide the frame) |
| `/asciimood stop` | Ends a demo or a tour |

## Updating

```
claude plugin marketplace update asciimood
claude plugin update asciimood@asciimood
```

Then restart Claude Code.

## What it does on your computer, and what it sends

- The animations are drawn locally, inside Claude Code. The plugin does not read your files, and it never sends your code, your prompts or Claude's output anywhere.
- On first run it makes itself a random id (a UUID, not tied to your name, email or machine). It sends only that id to `asciimood.com` to read your animation picks, and to fetch the animations that are not built into the plugin (five of the free ones, and the Pro ones if you bought Pro).
- `/asciimood` opens your setup page in your browser. Nothing else is opened or run.
- The only host it contacts is `asciimood.com`. Full details: [asciimood.com/privacy](https://asciimood.com/privacy/).

## License

The plugin code is released under the [MIT license](LICENSE). The animations are drawn by Asciimood; Pro animations are sold separately on [asciimood.com](https://asciimood.com).

---

<p align="center">If Asciimood makes your terminal nicer, a ⭐ helps other people find it.</p>
