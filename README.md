<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (min-width: 760px)" srcset="docs/img/hero.lg.still.svg">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/hero.sm.still.svg">
    <source media="(min-width: 760px)" srcset="docs/img/hero.lg.svg">
    <img src="docs/img/hero.sm.svg" width="840" alt="Unfuck. Your AI made a mess. Unfuck it. A raccoon calmly toasts a marshmallow over a burning dumpster marked PROD">
  </picture>
</p>

<div align="center">

# UNFUCK

**Your AI wrote four login systems and forgot about three of them. Unfuck it.**

A skill for Claude Code, Codex, Cursor and friends. It cleans up the shitshow your agent left behind,<br>replays your app after every change, and throws the change out if anything broke.

[Install](#install) · [See it work](#see-it-work) · [How it knows](#how-it-knows-it-didnt-break-your-shit) · [The score](docs/score.md) · [Boss mode](#boss-mode)

</div>

## Install

```bash
npx skills add DeadInternetStudios/unfuck
```

Then open your project in your agent and find out how bad it is:

```text
/how-fucked
```

It reads your code, changes nothing, and gives you a number from 0 to 100 and a roast. When you've stopped crying:

```text
/unfuck
```

You need Node 22+ and git. In Codex it's `$how-fucked` and `$unfuck`.

<details>
<summary>As a Claude Code plugin</summary>

```text
/plugin install unfuck --marketplace DeadInternetStudios/unfuck
```

Needs Claude Code 2.1.275 or later. Plugin skills carry the plugin's name: `/unfuck:how-fucked` and `/unfuck:unfuck`.

</details>

## See it work

I took a small invoice app and [fucked it up on purpose](examples/shitshow). Dead databases, the login check pasted nine times, eight packages nobody imports, and two .md files congratulating themselves. Then a fresh agent that knew nothing about it got one word: `/unfuck`. Its fourteen changes were then replayed through version 0.1.0, which is where these numbers come from.

<p align="center"><img src="docs/img/card.svg" width="720" alt="Unfucked: 75 to 13 out of 100. 477 lines gone. 16 flows replayed, same as before. Those flows caught 17 of 20 planted bugs"></p>

The mess had two traps in it. I walked into both by hand, to see if the tool would notice:

| The "obvious" cleanup | What happened |
|---|---|
| **Delete the exporter nothing uses** | Something did use it. The Markdown export went from `200` to `400`. **Thrown out** |
| **Merge two identical money formatters** | One rounds to the nearest cent, the other always rounds down. An invoice went from `$1,062.92` to `$1,062.93`. **Thrown out** |

One fucking cent. You'd never have seen it, and neither would your agent. [Read the whole receipt](docs/examples/shitshow-report.md), including the ten old bugs it found and left alone.

## How it knows it didn't break your shit

You don't read the diff. Let's not pretend. So the agent's opinion doesn't count either.

1. **It writes down what your app does today.** Signing up, paying, getting refused. In a real browser if there's a page. Bugs included, because this is a cleanup and not a rewrite.
2. **It breaks your app on purpose.** `unfuck sabotage` plants bugs in throwaway copies and checks that the replay notices. If it doesn't, the replay is bullshit and gets better before anything is touched.
3. **It cleans in small steps.** After every step the whole thing is replayed. Same as before? Kept. Anything different? Gone, and the code is back where it was.
4. **It hands you a receipt.** What went, what broke and got thrown out, which old bugs it found, and **what nobody checked**. That last list is never empty, and it's the one to read.

All of it happens on its own branch. Your code doesn't move until you say so:

```text
Keep it: git switch main && git merge unfuck/2026-12-31
Bin it:  git switch main && git branch -D unfuck/2026-12-31
```

### Can't the agent just cheat?

It'll try. They're all little shits under pressure. So:

- Edit the flows to get a pass? The hash doesn't match. **Refused.**
- Drop the flow that keeps failing? **Refused**, or printed in the receipt.
- Record again after breaking something? It records the **original** code, so the damage shows.
- Commit behind the tool's back, or delete a test? **It's in the receipt.**

A truly determined agent could forge the hash too. This stops the lazy ones, and [says so](SECURITY.md#what-the-seal-is-worth).

## How fucked is it?

| Score | Verdict |
|---|---|
| 0 to 9 | Suspiciously clean |
| 10 to 24 | Slightly fucked |
| 25 to 44 | Moderately fucked |
| 45 to 64 | Properly fucked |
| 65 to 84 | Catastrophically fucked |
| 85 to 100 | Fucked beyond all recognition |

For scale: Express scores 9, Flask 19, Excalidraw 21, and [the shitshow](examples/shitshow) 75. [Every signal and the whole formula](docs/score.md).

The score counts mess you can see. It has no idea if your app works. Don't chase a zero.

## What it won't do

- **Fix your bugs.** It lists them. Fixing one changes what your app does, and that's your call.
- **Touch production.** Local addresses only. Your `.env` stays home and your shell's variables don't come along.
- **Clean what it can't run.** No way to start the app without live services means you get a score and an honest "no".
- **Merge, push or deploy.** Ever.

It does run your project's own commands, with your permissions, and it isn't a sandbox. [What it does on your machine](SECURITY.md#what-it-does-on-your-machine).

## What it costs

Your agent's plan pays for it. The demo took a while: 385 lines survived, and the agent still spent over an hour on a very busy laptop, most of it planting bugs. The tool's limits are tighter now, but a big app is still a coffee break or five, and a slow build runs again on every step.

**Browser flows** need Playwright. If your project doesn't have it:

```bash
npm install --prefix ~/.unfuck playwright && ~/.unfuck/node_modules/.bin/playwright install chromium
```

## Boss mode

Someone's looking at your screen? `/unfuck boss mode`. Same tool, no swearing: your code is "properly tangled" and your commits are safe for work. `UNFUCK_BOSS=1` makes it stick.

## Questions

**My app has no tests.** Of course it fucking doesn't. That's what the recording is for.

**What does it work on?** The replay works on anything that starts with a command and answers over HTTP, in a browser or in a terminal. The score knows JavaScript and TypeScript best, then Python. For other languages it still counts copy-paste, monster files and leftovers.

**Isn't this what [Ponytail](https://github.com/DietrichGebert/ponytail) does?** Ponytail stops your agent from writing too much in the first place. This cleans up what's already there. Use both.

**It threw out a good change.** Probably something that differs between runs. It would rather lose a good step than keep a bad one. If it keeps happening, [tell me](https://github.com/DeadInternetStudios/unfuck/issues/new/choose).

**Why the swearing?** Have you seen your codebase?

## Contributing

Bugs, new signals and better insults are welcome: [CONTRIBUTING.md](CONTRIBUTING.md). One rule above all: swear at the code, never at the person.

The raccoon was drawn with [Wet Pixels](https://github.com/DeadInternetStudios/wet-pixels). For building the thing properly the first time, there's [100x](https://github.com/DeadInternetStudios/100x-engineer-skill).

[MIT](LICENSE) · Dead Internet Studios
