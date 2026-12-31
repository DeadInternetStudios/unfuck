---
name: unfuck
description: "Clean up a codebase an AI agent made a mess of, and prove the app still works the same. Use when the user types unfuck, or says: unfuck my code, clean up this mess, clean up the vibe code, remove the AI slop, the AI wrecked my project, clean up or refactor the codebase, remove dead code and duplicates, pay off the tech debt, untangle this, refactor everything without breaking it. It records how the app behaves today, checks that recording by planting bugs, then cleans in small steps and throws out any step that changes the behaviour. Not for adding features or fixing one bug. For only a score, use how-fucked."
license: MIT
compatibility: "Needs Node 22 or newer and git. Browser flows need Playwright, which it finds in the project or in ~/.unfuck. The tool is bundled in scripts/, installs nothing and sends nothing anywhere."
metadata:
  author: "DeadInternetStudios"
  version: "0.1.0"
  repository: "https://github.com/DeadInternetStudios/unfuck"
---

# Unfuck

The user's AI made a mess. You clean it up, and the app does exactly what it did before. The user will not read the diff, so **"looks fine to me" is worth nothing here. The replay decides.**

The tool is `scripts/unfuck.mjs` in this skill's folder. Call it by its full path from inside the project: `node "<this folder>/scripts/unfuck.mjs" <command>`. Below that is written as `unfuck <command>`.

## The rules

1. **Same behaviour, bugs included.** A bug you find is not yours to fix here. Record it with `unfuck note "..."` and leave it working exactly as badly as before.
2. **Every change goes through `unfuck step`.** Never run `git commit` yourself on this branch. If a step gets thrown out, believe it.
3. **Never weaken the proof.** Do not remove, loosen or reword a flow because it is in the way. Do not touch `.git/unfuck`. Do not delete a test to make a step pass.
4. **Never aim it at anything live.** No production database, no real keys, no real customers' data. The tool leaves `.env` behind on purpose. If the app needs settings, put fake local values in `app.env`.
5. **Never merge, push or deploy.** The work stays on its own branch until the user takes it.
6. **Swear at the code, never at the person.** Match the tool's tone: short, plain, sweary. If the user asks for boss mode, or this is clearly for work, add `--boss` to every command and keep your own words clean.

## 1. What should we give a fuck about?

Answer this at the start of **every** run, before you show a score. If there is a `.unfuckignore` from last time, it is an old opinion: check every line again, drop the ones that stopped being true, add what is new.

Run `unfuck score --all` and look at where the mess is. Something matters if people who use the app would feel it, or if somebody has to change that code. Leave out what does not:

- assets, demos, samples and old experiments that no part of the app loads
- code that a tool writes, or copies from somewhere else

Search for the name before you call something unused. Then write `.unfuckignore` in the project root, one path a line, each with its reason. `*` and `**` work:

```text
assets/old-mockups/  # nothing in the app loads these
src/generated/  # written by the build, nobody edits it
```

**Being ugly is not a reason to leave something out, and neither is being hard to clean.** A dead file in the middle of the app is mess, so it stays in. In doubt, it stays in. No such folders? Then write no file. When the score says that code mentions something you left out, go and look: put it back in, or be sure. Leaked keys count everywhere, whatever the file says.

Tell the user in one line what you left out and why. After `unfuck start` the file is locked until the run is over.

## 2. Look

Run `unfuck score --all` again. Show the user the score and its roast, then keep going without waiting. If it reports secrets, say so right away in plain words: which file, which service, and that the key has to be replaced at the provider, because deleting it from the code does not remove it from git history. Never print the key.

Read how the app starts, its routes or commands, and its data. If there is no git repo or there are unsaved changes, stop and ask for one thing: permission to commit what is there.

## 3. Write down what it does

Run `unfuck init`, then replace the starter in `.unfuck/flows.json` with what people really do in this app. [references/flows.md](references/flows.md) has the format. Cover, in this order:

- the thing the app is for, from start to finish
- logging in, and being refused: wrong password, no login, someone else's record
- everything that writes, then a read that shows what got written
- money, dates, totals, limits, with numbers you can check by hand
- the empty state, the bad input, the missing page
- every page a person can open, in the browser, if there is a browser side
- the project's own tests, with `"compare": "exit"`

Then `unfuck start`. If a flow fails here, the flow is wrong, not the app. Fix the flow.

Cannot run the app at all without live services? Say so, give the score, and stop. Cleaning without a replay is how it got like this.

## 4. Check the proof

Run `unfuck sabotage`. It breaks copies of the app and shows which bugs your flows missed. For every `MISSED` line that a user could reach, add a flow or a step that would notice, then `unfuck record` and `unfuck sabotage --missed`, which replants only the ones that got away. Add to the end of a flow or write a new one: changing an old step throws away the sabotage result.

A line no user can ever reach gets `unfuck excuse "src/auth.js:17" "accounts are never deleted, so this branch cannot run"`. The report prints the reason, so it has to be true. "Hard to test" is not a reason.

Finish with one `unfuck sabotage --max 20`. That is plenty; more takes long and says little. Below 8 in 10 caught, do not start cleaning. If you cannot get there, tell the user what is not covered and clean only the parts that are.

For parts no flow reaches, like a payment webhook or an email, run `unfuck note --unchecked "Stripe webhook"` and keep your hands off that code.

## 5. Clean, one small step at a time

Work from the score, biggest first, usually in this order:

1. Files nobody uses, packages nobody imports, commented-out code, victory-lap `.md` files. Search for the name everywhere first, including strings, config and dynamic imports.
2. The same function written several times. The tool matches names only, so the same name in a page and on the server is often fine. **Compare the copies before merging them.** If they disagree on any input, they are not copies. Keep both, and `unfuck note` the difference.
3. Copy-pasted blocks. Pull out one function, use it everywhere.
4. Two packages for one job. Move to the one used most, remove the other, run the install.
5. Monster files. Split by job, not by length.
6. Buried errors, leftovers, debug logs. An empty `catch` that starts throwing is a change in behaviour: name it or note it, do not flip it. The replay does not see the server's log, so take care by hand: keep the line that says it started, and keep every logged error, as `console.error`. A comment that tells the truth about a problem stays.

After each one: `unfuck step "what you did, in words the user understands"`.

- **Kept:** go on.
- **Thrown out:** read what changed. It tells you what you misunderstood. Try once more, smaller. Thrown out twice means leave it alone.
- One idea per step. A step that does five things and fails tells you nothing.
- Write boring code. No new layers, no new packages, no clever helpers, no restyling. If the line count is not going down, ask yourself what the hell you are doing.
- Do not chase the score. Squashing lines together or renaming a file to dodge a signal is bullshit, and it is easy to spot.

Stop when the next step would not make the code easier to change. A zero is not the goal.

## 6. The receipt

Run `unfuck report`. It replays everything once more and writes `.unfuck/REPORT.md` and `.unfuck/card.svg`. Then tell the user, in at most ten lines and without file names they never heard of:

- the score before and after, and how many lines went
- how many flows still work the same, and how many planted bugs those flows caught
- the bugs you found and left alone, each as what a user would notice
- what nobody checked, in a sentence or two, with nothing that matters left out. The full list is in `.unfuck/REPORT.md`; say so
- the two commands from the report: keep it, or bin it

Use the numbers the tool printed. Do not round them up, and never write "everything works". Write what was replayed.
