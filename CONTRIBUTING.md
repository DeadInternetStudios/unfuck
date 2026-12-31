# Contributing

Bug reports, fixes, new signals and better insults are welcome. For anything bigger than a fix, open an issue first.

```bash
git clone https://github.com/DeadInternetStudios/unfuck
cd unfuck
npm install                          # the linter and Playwright, for development only
npx playwright install chromium
```

Before a pull request:

```bash
npm run sync           # copies the shared files and stamps the version
npm test               # the tool, on real little servers, with cheating attempts
npm run test:browser   # the flows that need a browser
npm run lint
```

| Folder | What is in it |
|---|---|
| `skills/unfuck/` | The skill, and the whole tool in `scripts/`. It has no dependencies. Keep it that way |
| `skills/how-fucked/` | The score by itself. `scripts/lib/` is copied from the other skill by `npm run sync`, because a skill folder has to work alone |
| `examples/shitshow/` | A small app, wrecked on purpose. Do not clean it up |
| `.unfuckignore` | What our own score leaves out. If the score moves, change the number in the README and in `docs/score.md` |
| `scripts/art/` | The drawings |
| `test/` | `node --test`. A new rule needs a test that breaks it |

## Rules

- **Swear at the code, never at the person.** No slurs, nothing about who somebody is. If a joke needs a victim, the victim is the code.
- **Every line goes through boss mode.** Print with `print()` or throw an `Oops`. A test checks that `--boss` leaves nothing behind.
- **Plain words.** Short sentences, for someone who codes by asking an agent.
- **Never claim more than was checked.** "Same as before" is about the flows that ran.
- **Doubt throws the step out.** A good step lost costs a minute. A bad step kept costs the user their app.

## The drawings

They are drawn with [Wet Pixels](https://github.com/DeadInternetStudios/wet-pixels). With a checkout next to this one, Python 3.10+, Pillow and NumPy:

```bash
WP=../wet-pixels/skills/pixel/scripts
PYTHONPATH="$WP" python3 -B scripts/art/scene.py /tmp/frames
npm run art -- /tmp/frames
npm run sync
```

By contributing you agree that your work is released under the [MIT license](LICENSE).
