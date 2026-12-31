# Security

Found a hole? [Report it privately](https://github.com/DeadInternetStudios/unfuck/security/advisories/new), not in a public issue. Say what you found, the version (`unfuck version`), the steps, and what an attacker gains. The latest release gets fixes.

## What it does on your machine

- **It runs your project.** `start`, `check`, `step`, `sabotage` and `report` run the commands in `.unfuck/flows.json` with your permissions. Read that file before you run them in somebody else's repo. `score` runs nothing except `git ls-files`.
- **It is not a sandbox.** Flows run in a temporary copy of the project, so files your app writes by relative path stay out of the real one. An app that writes to an absolute path, a database server or a live service still reaches it.
- **It holds back your settings.** `.env` is not copied unless git tracks it or `copy` names it, and the app does not inherit your shell's variables. Requests go only to an address on this machine, and the browser blocks every other host. Your server's own outgoing calls are not blocked.
- **It commits to its own branch, and resets it.** `step` throws away a failed change with `git reset --hard`. `start` refuses to begin with unsaved work, and the rejected change is kept as a patch in `.git/unfuck/rejected/`.
- **It keeps recordings in `.git/unfuck/`.** They hold what your app answered during the flows. Git does not push them.
- **It sends nothing anywhere** and installs nothing. Your agent sends what it reads to its own model provider, as always.

## What the seal is worth

The flows, the recording and `.unfuckignore` are hashed, so an agent cannot quietly edit them to get a pass. An agent that sets out to forge the hash as well can. It stops a lazy cheat, not a determined one.
