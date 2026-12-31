# The shitshow

A small invoice app, made a mess of on purpose. It works. That is the worst part.

It has dead databases, three copies of the same helpers, the login check pasted nine times, packages nobody imports and two .md files congratulating themselves. It also has two traps:

- Nothing in the code names `src/exporters/markdown.js`, so it looks dead. It is loaded by a computed name, and people use it.
- `formatMoney` exists three times. Two are the same. The third rounds the other way, and one cent is enough to be wrong.

Try it on a copy, in its own git repo. From this folder:

```bash
cp -R . /tmp/shitshow && cd /tmp/shitshow && git init -q && git add -A && git commit -qm "it works, do not touch it"
```

Then open it in your agent and type `/unfuck`.
