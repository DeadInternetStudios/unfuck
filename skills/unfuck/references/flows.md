# Writing flows

`.unfuck/flows.json` says how to start the app and what people do in it. The tool plays it twice on the untouched code and keeps every answer. Later it plays it again and compares.

```json
{
  "app": {
    "setup": ["node scripts/seed.js"],
    "start": "npm start",
    "url": "http://127.0.0.1:{port}",
    "ready": "/",
    "env": { "JWT_SECRET": "not-a-real-one", "DATABASE_URL": "file:./test.db" },
    "copy": ["fixtures.local.json"]
  },
  "flows": [
    {
      "name": "Log in and see only my invoices",
      "steps": [
        { "http": "POST /api/login", "json": { "email": "a@example.com", "password": "secret" }, "save": { "token": "body.token" } },
        { "http": "GET /api/invoices", "headers": { "authorization": "Bearer {token}" } },
        { "http": "GET /api/invoices" }
      ]
    },
    {
      "name": "Send an invoice from the page",
      "steps": [
        { "visit": "/invoices/new" },
        { "fill": { "Client": "Bo", "Amount": "1250.50" }, "click": "Send" }
      ]
    },
    { "name": "The export command", "steps": [{ "run": "node cli.js export --year 2026", "files": ["out/2026.csv"] }] },
    { "name": "The project tests", "steps": [{ "run": "npm test", "compare": "exit" }] }
  ]
}
```

## The app

| Key | What it does |
|---|---|
| `start` | The command that starts it. Gets `PORT`, and `{port}` is replaced here, in `url`, `setup` and `env`. Leave it out for a command line tool |
| `url` | Where it answers. Local addresses only |
| `ready` | A path that answers once the app is up. Any status counts |
| `setup` | Commands to run first, such as a build or a seed |
| `env` | All the settings it gets. Your shell's variables and `.env` do not come along |
| `copy` | Ignored files to bring along. Never a real `.env` |
| `deps` | `"link"` or `"copy"` for installed packages. Copy if the build tool refuses links |
| `timeout` | Seconds to wait for the app. 60 by default |

Every run gets a fresh copy of the project in a temporary folder, and all flows share that one copy, in order. A database file inside the project starts clean each time. A database server does not: give it a throwaway one, and reset it in `setup`.

## The steps

**`http`** sends a request. Add `json`, `form` or `body`, and `headers`. It compares the status, content type, redirect, cookies and body. HTML is compared by its text, links, forms and ids, so class names may change. `save` keeps a value for later steps: `"save": { "id": "body.items.0.id" }`, then `{id}`. Cookies carry over inside a flow.

**`visit`, `fill`, `click`, `press`** use a real browser. Put several in one step and they run in that order. Names are what a person sees: a label, a placeholder, the words on a button. A CSS selector works too, starting with `#`, `.`, `[` or `css=`. After each step it compares the address, title, everything on the page as a screen reader sees it, script errors, failed requests, and a picture. Add `"looks": false` to skip the picture. Requests to other hosts are blocked.

**`run`** runs a command. It compares the exit code, the output, and any `files` you name. `input` goes to its stdin. `"compare": "exit"` compares only the exit code, for tests that print timings.

## Good flows

- **Do not request script or style files with `http`.** They are compared letter by letter, so nobody could ever clean them. A `visit` checks what they do.
- **Read back what you wrote.** A POST that answers 200 proves little. The GET after it proves it was saved.
- **Try the refusals.** No login, wrong login, someone else's id. That is where cleanups do damage.
- **Use numbers that bite.** `19.99` times `3` with a 15% discount finds a rounding change. `100` times `1` finds nothing.
- **Values that change by themselves** are found by recording twice, and only their type is compared. If something important lands there, like a total next to a random id, split it into its own step.
- **Dates.** A time within ten minutes of now is treated as "now". A date worked out from today, like a due date, changes at midnight: finish the same day, or record again.
```text
Same as before          the step is kept
1 step changed          the step is thrown out, and the difference is printed
```
