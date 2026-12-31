# Unfucked

**75 -> 13** out of 100. From "catastrophically fucked" to "slightly fucked".

| | Before | After |
|---|---|---|
| Fuckedness | 75 | 13 |
| Lines of code | 862 | 385 |
| Code files | 16 | 11 |

633 lines out, 106 in. 16 flows (174 steps) work the same as before. Those flows caught 17 of 20 bugs planted on purpose.

## What changed

- Deleted five old and backup files that nothing uses
- Deleted two "all fixed" notes the AI wrote about itself
- Removed eight packages the app never uses
- Removed an old money formatter that was commented out
- Wrote the "are you logged in" check once instead of nine times
- Wrote the shape of an invoice answer once instead of five times
- Wrote the "is this your invoice" check once instead of four times
- Wrote the invoice form checks once instead of twice
- Exports now use the same total calculation as the rest of the app, and keep their own rounding
- The page now talks to the server through one function instead of five copies
- Removed the debug chatter that printed emails and invoices to the logs. The start and error messages stay
- The invoice table builds its cells in a loop instead of three copies
- The server hands out its three page files through one function
- Paying an invoice on the page no longer reads an answer it never used

## Tried, broke something, thrown out

- Delete an exporter nothing seems to use (Sign up, start empty, make the first invoice > GET /api/export?format=markdown)
- Merge the two money formatters, they look the same (Export my invoices, with cents that show how they are rounded > GET /api/export)

## Found and left alone

These look wrong. Fixing them changes what the app does, so that is your call.

- An exported file (CSV or Markdown) can show a total one cent lower than the screen. The screen rounds to the nearest cent, the export always rounds down: 1,250.50 with 15% off is $1,062.93 on screen and $1,062.92 in the file
- Even without a discount the export can be a cent short: an invoice for $19.99 is exported as $19.98
- A client name with a comma, like "Comma, Inc", breaks the columns of the CSV export
- Everything is kept in memory only: restart the server and every new account and invoice is gone
- Passwords are stored as plain text, and two built-in accounts (demo and other) have their passwords written in the code. Anyone who knows them can log in
- Login tokens are made with Math.random, which is not safe for keeping people out
- Reloading the page logs you out
- A discount that is not a number, like "abc", is silently treated as no discount
- After creating an invoice the form stays filled in, so a second click makes the same invoice again
- Sending odd data straight to the invoice API, such as a number as the client name, gives a 500 error instead of a message

## Not checked

- Whether the app was right before. Old bugs were recorded and kept, on purpose
- What the server prints to its logs. The debug lines were removed on purpose, and the replay does not look at logs
- src/routes/export.js: 1 planted bug went unnoticed, on line 19
- src/routes/invoices.js: 1 planted bug went unnoticed, on line 261
- src/routes/stats.js: 1 planted bug went unnoticed, on line 19
- 15 values that change on every run. Only the type was compared
- Speed, what the app writes to its log, and anything that talks to a live service

## Take it or leave it

The `.unfuck` folder comes along with a merge. Keep it and the next cleanup starts with these flows, or delete it.

Keep it: `git switch main && git merge unfuck/2026-12-31`
Bin it: `git switch main && git branch -D unfuck/2026-12-31`
