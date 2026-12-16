<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/banner.png">
    <img src="assets/banner.gif" alt="Asciimood: collectible animations for Claude Code" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://asciimood.com"><b>asciimood.com</b></a> ·
  <a href="#install">Install</a> ·
  <a href="#free-animations-and-chests">Free animations and chests</a> ·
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
| **2. Choose** | Type `/asciimood`: your chests open in the browser. `/asciimood setup` opens your studio: pick an animation for each state, one for everything, or shuffle. |
| **3. Watch** | Ask Claude anything and it plays. No message to send? `/asciimood demo` shows it without using a single token. |

No account for the free animations. The link is an anonymous id the plugin makes for itself, and the page stores only your picks.

## Free animations and chests

7 free animations, one per state, forever: Robot waiting (idle), Bolt (thinking), Scanner (reading), Character rain (writing), Robot (running), Robot error (error), Loading success (done). The plugin itself is complete and stays free.

Every other animation is won from chests on [asciimood.com/pack](https://asciimood.com/pack/): each chest holds 1 to 3 cards, each card unlocks one animation for good, and there are no duplicates ([the odds](https://asciimood.com/chances/)). Sign in with GitHub, Google or Apple and you get 6 free chests (one of them golden: epic or legendary only). After that: one a week, one every day you come back (day 7 of a streak is golden), one for every 100,000 tokens Claude Code uses (up to 3 a day), and 5 more for you and a friend when they join and link the plugin. More chests can be bought on the site. Type `/asciimood link` once to join this Claude Code to your account: your cards play here, and a quiet line under the animation shows the chests waiting and the tokens toward the next one.

Pick an animation you haven't won and the free one of that state plays instead.

## Commands

| Command | What it does |
|---|---|
| `/asciimood` | Opens your chests on asciimood.com |
| `/asciimood setup` | Opens your studio to choose animations |
| `/asciimood link` | Joins this Claude Code to your account on asciimood.com, so your cards play here |
| `/asciimood logout` | Leaves the account: this Claude Code plays the free animations again (your cards stay on your account) |
| `/asciimood chests` | Opens your chests on asciimood.com, already logged in |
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
- On first run it makes itself a random id (a UUID, not tied to your name, email or machine). It sends only that id to `asciimood.com` to read your animation picks, and to fetch the animations that are not built into the plugin (five of the free ones, and the cards you won).
- If you link it to your account (`/asciimood link`), it also keeps a random secret that proves it is the same install, and once a minute it sends the number of tokens Claude Code used (a count, never the content) so they can turn into free chests.
- `/asciimood`, `/asciimood setup`, `/asciimood link` and `/asciimood chests` open a page of asciimood.com in your browser. Nothing else is opened or run.
- The only host it contacts is `asciimood.com`. Full details: [asciimood.com/privacy](https://asciimood.com/privacy/).

## License

The plugin code is released under the [MIT license](LICENSE). The animations are drawn by Asciimood; the ones beyond the free seven are won from chests on [asciimood.com](https://asciimood.com).

---

<p align="center">If Asciimood makes your terminal nicer, a ⭐ helps other people find it.</p>
