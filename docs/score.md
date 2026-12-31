# The score

`unfuck score` reads the files git would commit, counts fourteen kinds of mess and adds them up. It runs nothing, changes nothing and sends nothing anywhere. Same code, same score.

Each kind has a cap, and the caps add up to 100. The first bit of mess costs the most: `points = cap × (1 − e^(−amount / scale))`. That way one kind of mess cannot fill the score alone.

| Signal | Cap | Amount | Scale |
|---|---|---|---|
| Copy-pasted lines | 18 | later copies of any 6 matching lines, as a share of the code | 0.08 |
| Files nobody uses | 12 | their lines, as a share of the code | 0.08 |
| Same function, written again | 8 | extra files with a function of that name, per 1,000 lines | 2 |
| Files named old, new, final, v2 | 8 | their share of all code files | 0.06 |
| Files over 500 lines | 8 | the lines past 500, as a share of the code | 0.2 |
| Errors caught and buried | 8 | empty or log-only catches, per 1,000 lines | 1.5 |
| Packages doing the same job | 7 | packages beyond the first for each job | 1.5 |
| "In a real app" leftovers | 6 | lines, per 1,000 lines | 1.5 |
| Packages nobody imports | 5 | packages | 3 |
| AI victory-lap .md files | 5 | files | 3 |
| Secrets sitting in the code | 5 | any at all is the full 5 | |
| Type checks told to shut up | 4 | lines, per 1,000 lines | 4 |
| console.log confetti | 3 | lines, per 1,000 lines | 5 |
| Commented-out code | 3 | runs of 4 lines or more, as a share of the code | 0.02 |

Small projects are measured as if they had 300 lines for shares and 1,000 for rates, so ten lines with one `console.log` is not a catastrophe. Tests, generated files, lock files and vendored folders stay out.

So does whatever `.unfuckignore` names: one path a line from the project root, `*` and `**` allowed, and a reason after ` # `. A line without a reason is refused. The score lists every line, says when one matches nothing, and names the first place in the code that mentions a path you left out. A file that is left out can still keep another one alive, and a leaked key in it still counts.

| Score | Name |
|---|---|
| 0 to 9 | Suspiciously clean |
| 10 to 24 | Slightly fucked |
| 25 to 44 | Moderately fucked |
| 45 to 64 | Properly fucked |
| 65 to 84 | Catastrophically fucked |
| 85 to 100 | Fucked beyond all recognition |

## For scale

Measured with version 0.1.0 on 31 December 2026, on the newest commit of each project that day.

| Project | Lines of code | Score |
|---|---|---|
| [Express](https://github.com/expressjs/express) at `2b40687` | 4,227 | 9 |
| [Memos](https://github.com/usememos/memos) at `2f20b8d` | 114,691 | 12 |
| [Ky](https://github.com/sindresorhus/ky) at `1feef4d` | 4,012 | 17 |
| Unfuck itself, without [what it leaves out](../.unfuckignore) | 2,280 | 18 |
| [Flask](https://github.com/pallets/flask) at `49943b5` | 8,051 | 19 |
| [Excalidraw](https://github.com/excalidraw/excalidraw) at `65d0ecd` | 162,387 | 21 |
| [Taxonomy](https://github.com/shadcn-ui/taxonomy) at `298a885` | 7,074 | 24 |
| [The shitshow](../examples/shitshow), wrecked on purpose | 862 | **75** |

## What it gets wrong

- It counts text. It does not know if the app works, and a clean mess is possible.
- "Nobody uses" means no other file names it. A file loaded by a computed name looks dead, and the tool says so when it sees that. The other way round, a dead file with a common name looks alive.
- Two functions with the same name can be different on purpose.
- The caps and scales are choices, tuned by eye on the projects above. They are not science.
- It can be gamed. Squash the lines, rename the files, watch the number drop. Congratulations, you played yourself.
