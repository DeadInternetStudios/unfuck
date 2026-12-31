<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (min-width: 760px)" srcset="docs/img/hero.lg.still.svg">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/hero.sm.still.svg">
    <source media="(min-width: 760px)" srcset="docs/img/hero.lg.svg">
    <img src="docs/img/hero.sm.svg" width="840" alt="Unfuck. Rain in an alley at night. A neon sign says UNFUCK. Under it a board asks: how fucked am I? Its needle is deep in the red. A raccoon in a hoodie calmly toasts a marshmallow over a burning dumpster marked PROD">
  </picture>
</p>

<div align="center">

# UNFUCK

**Your AI wrote four login systems and forgot about three of them<br>Find out how fucked you are, then unfuck it**

A vibe code cleanup specialist for Claude Code, Codex, Cursor and friends

[Install](#install) · [How fucked am I?](#how-fucked-am-i) · [Unfuck it](#unfuck-it) · [How it knows](#how-it-knows-it-didnt-break-your-shit) · [Boss mode](#boss-mode)

</div>

## Install

```bash
npx skills add DeadInternetStudios/unfuck
```

You need Node 22+ and git. Then open your project in your agent. There are two commands:

| Type this | What you get |
|---|---|
| `/how-fucked` | **How fucked am I?** A number from 0 to 100 and a roast. It doesn't touch your code |
| `/unfuck` | **The unfucking.** It cleans up in small steps, and throws a step out if it breaks your app |

In Codex it's `$how-fucked` and `$unfuck`.

<details>
<summary>As a Claude Code plugin<br>&nbsp;</summary>

```text
/plugin install unfuck --marketplace DeadInternetStudios/unfuck
```

Needs Claude Code 2.1.275 or later. Plugin skills carry the plugin's name: `/unfuck:how-fucked` and `/unfuck:unfuck`.

</details>

## How fucked am I?

Go on, ask:

```text
/how-fucked
```

This is [a small invoice app](examples/shitshow) I wrecked on purpose. Dead databases, the login check pasted nine times, eight packages nobody imports, and two .md files congratulating themselves:

<p align="center"><img src="docs/img/how-fucked.svg" width="720" alt="How fucked am I? 75 out of 100. Catastrophically fucked. Copy-pasted lines: 295. Files nobody uses: 5. Same function, written again: 12"></p>

> 295 lines of copy-paste. Ctrl+C is not a fucking architecture.
>
> payInvoice exists 3 times. The AI forgot it wrote it, then wrote it again. And again, the forgetful fuck.

Ask for the card and you get that picture with your own number on it. It never shows your project's name, so whose mess it was stays your secret.

### The official scale

<table>
<tr>
<td align="center" width="33%"><img src="docs/img/level-0.png" width="250" alt="A spotless dumpster with its lid shut and a flower on it"><br><b>0 to 9</b><br>Suspiciously clean</td>
<td align="center" width="33%"><img src="docs/img/level-1.png" width="250" alt="A shut dumpster with one sheet of paper sticking out"><br><b>10 to 24</b><br>Slightly fucked</td>
<td align="center" width="33%"><img src="docs/img/level-2.png" width="250" alt="An overflowing dumpster with one small flame"><br><b>25 to 44</b><br>Moderately fucked</td>
</tr>
<tr>
<td align="center"><img src="docs/img/level-3.png" width="250" alt="A dumpster on fire"><br><b>45 to 64</b><br>Properly fucked</td>
<td align="center"><img src="docs/img/level-4.png" width="250" alt="A dumpster completely ablaze"><br><b>65 to 84</b><br>Catastrophically fucked</td>
<td align="center"><img src="docs/img/level-5.png" width="250" alt="A black hole opening above the burning dumpster"><br><b>85 to 100</b><br>Fucked beyond all recognition</td>
</tr>
</table>

For scale: Express scores 9, Flask 19 and Excalidraw 21. [Every signal and the whole formula](docs/score.md).

### How fucked is Unfuck?

**18 out of 100. Slightly fucked.** Nine errors caught and buried, a drawing script of 818 lines, and three lines of AI leftovers that are really the jokes about AI leftovers. A test fails if this number is a lie.

Count everything in here and it's 70, because the wrecked demo lives in this repo. Which brings us to:

### What should we give a fuck about?

A folder of old mockups can be a disaster, and if your app never loads it, who cares? So before every run your agent asks that question and writes down what doesn't matter, with a reason. [Ours](.unfuckignore) looks like this:

```text
examples/shitshow/  # the demo app, wrecked on purpose, and only the tests load it
```

It isn't forever. The agent goes through `.unfuckignore` again on every run, and the tool tells on any line that points at nothing or that your code still mentions. The score always lists what was left out. Leaked keys count everywhere.

It counts the mess you can see: copy-paste, dead code, functions written twice, buried errors, technical debt and AI slop. It has no idea if your app works. Don't chase a zero.

## Unfuck it

When you've stopped crying:

```text
/unfuck
```

I pointed a fresh agent at that invoice app with `/unfuck` and told it nothing about what was wrong. Its fourteen changes were then replayed through version 0.1.0, which is where these numbers come from.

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
- Hide the mess in `.unfuckignore` halfway through? **Refused.** Before the start? It's in the receipt, with the excuse.
- Commit behind the tool's back, or delete a test? **It's in the receipt.**

A truly determined agent could forge the hash too. This stops the lazy ones, and [says so](SECURITY.md#what-the-seal-is-worth).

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

**Is it a linter?** No. A linter tells you about line 40. This tells you that lines 40 to 300 are a copy of another file, and then deals with it.

**Why the swearing?** Have you seen your codebase?

## Contributing

Bugs, new signals and better insults are welcome: [CONTRIBUTING.md](CONTRIBUTING.md). One rule above all: swear at the code, never at the person.

The raccoon, the rain and the black hole were drawn with [Wet Pixels](https://github.com/DeadInternetStudios/wet-pixels). For building the thing properly the first time, there's [100x](https://github.com/DeadInternetStudios/100x-engineer-skill).

[MIT](LICENSE) · Dead Internet Studios
