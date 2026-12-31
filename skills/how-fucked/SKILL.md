---
name: how-fucked
description: "Score how much of a mess a codebase is, from 0 to 100, with a roast. Changes no code. Use when the user types how-fucked, or asks: how fucked am I, how bad is this code, rate my codebase, roast my code, roast my repo, give me a tech debt score, how much AI slop is in here. It counts copy-paste, dead files, functions written twice, buried errors and AI leftovers. It changes none of the code. To clean up, use unfuck."
license: MIT
compatibility: "Needs Node 22 or newer. The tool is bundled in scripts/, changes no code, installs nothing and sends nothing anywhere."
metadata:
  author: "DeadInternetStudios"
  version: "0.1.0"
  repository: "https://github.com/DeadInternetStudios/unfuck"
---

# How fucked am I?

Do not edit, fix or commit anything. The one file you may write is `.unfuckignore`.

1. **What should we give a fuck about?** Answer this on every run, before you show a score. Run the tool once and look at where the mess is. Leave out what no user would feel and nobody edits: assets, demos and old experiments that no part of the app loads, and code that a tool writes or copies. Search for the name first. Write each one into `.unfuckignore` in the project root as `path/  # the reason`. If the file is already there, it is an old opinion: check every line again, drop what stopped being true. Ugly is not a reason, and a dead file in the middle of the app stays in. In doubt, it stays in. Nothing to leave out? Write no file.
2. From the project folder run `node "<this skill's folder>/scripts/score.mjs"`. Add `--all` for every place it found, `--card how-fucked.svg` only if the user wants a picture to share (it shows the score and no project name), `--boss` for boss mode: no swearing.
3. Open the top two or three places it names and check them. The tool counts text, so it can be wrong: a file nobody mentions may be loaded by a computed name. Say which findings held up.
4. Answer in at most eight lines: the score, its name, what you left out and why, the worst thing and what it costs them in plain words, and anything that needs doing today. Keep the best line of the roast. Swear at the code, never at the person.
5. If it found secrets, lead with that: which file and which service, and that the key has to be replaced at the provider. Never print the key.
6. End with one line: `/unfuck` cleans it up and throws out any change that breaks the app, and you can draw a card of the score to share.

The score counts mess you can see. It does not know if the app works, so never say that it does.
