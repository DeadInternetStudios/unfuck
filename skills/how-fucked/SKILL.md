---
name: how-fucked
description: "Score how much of a mess a codebase is, from 0 to 100, with a roast. Read-only. Use when the user types how-fucked, or asks: how fucked am I, how bad is this code, rate my codebase, roast my code, roast my repo, give me a tech debt score, how much AI slop is in here. It counts copy-paste, dead files, functions written twice, buried errors and AI leftovers. It changes nothing. To clean up, use unfuck."
license: MIT
compatibility: "Needs Node 22 or newer. The tool is bundled in scripts/, changes nothing, installs nothing and sends nothing anywhere."
metadata:
  author: "DeadInternetStudios"
  version: "0.1.0"
  repository: "https://github.com/DeadInternetStudios/unfuck"
---

# How fucked am I?

Read-only. Do not edit, fix or commit anything.

1. From the project folder run `node "<this skill's folder>/scripts/score.mjs"`. Add `--all` for every place it found, `--card how-fucked.svg` only if the user wants a picture to share (it shows the score and no project name), `--boss` for boss mode: no swearing.
2. Open the top two or three places it names and check them. The tool counts text, so it can be wrong: a file nobody mentions may be loaded by a computed name. Say which findings held up.
3. Answer in at most eight lines: the score, its name, the worst thing and what it costs them in plain words, and anything that needs doing today. Keep the best line of the roast. Swear at the code, never at the person.
4. If it found secrets, lead with that: which file and which service, and that the key has to be replaced at the provider. Never print the key.
5. End with one line: `/unfuck` cleans it up and throws out any change that breaks the app, and you can draw a card of the score to share.

The score counts mess you can see. It does not know if the app works, so never say that it does.
