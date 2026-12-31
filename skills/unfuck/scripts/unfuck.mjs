#!/usr/bin/env node
import { parseArgs } from 'node:util';

const VERSION = '0.1.0';
const HELP = `unfuck ${VERSION}. Your AI made a mess. Unfuck it.

  unfuck score [folder]     How fucked is it? Reads, changes nothing
                            --all lists every place, --json is for machines, --card <file.svg> draws it
  unfuck init               Write a starter .unfuck/flows.json
  unfuck start              Record how the app works today, twice, and open a branch
  unfuck sabotage           Break copies of the app on purpose. Do the flows notice? (--max 12)
                            --missed replants only the ones that got away
  unfuck step "what I did"  Replay everything. Same as before: commit. Not the same: gone
  unfuck check              Replay everything and show what changed. Keeps and discards nothing
  unfuck record             Record the ORIGINAL code again, after adding flows (--drop to lose one)
  unfuck excuse <file:line> "why"   No user can reach that missed bug. Printed in the report
  unfuck note "a bug"       Put something in the report (--unchecked for a part no flow reaches)
  unfuck status             Where this run is
  unfuck report             The receipt: before, after, and what nobody checked
  unfuck bail               Back to your own branch, as if nothing happened

  --boss                    Boss mode. Same tool, no swearing. Or set UNFUCK_BOSS=1`;

async function main() {
  if (Number(process.versions.node.split('.')[0]) < 22) { console.error(`unfuck needs Node 22 or newer. This is ${process.versions.node}.`); process.exit(1); }
  const { Oops, print, say, setBoss } = await import('./lib/words.mjs');
  try {
    const { values, positionals } = (() => {
      try { return parseArgs({ allowPositionals: true, options: { all: { type: 'boolean' }, json: { type: 'boolean' }, card: { type: 'string' }, max: { type: 'string' }, drop: { type: 'boolean' }, missed: { type: 'boolean' }, unchecked: { type: 'boolean' }, boss: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' } } }); }
      catch (error) { throw new Oops(error.message.split('. ')[0] + '. Try "unfuck help".'); }
    })();
    if (values.boss) setBoss(true);
    const [command, ...rest] = positionals;
    if (values.version || command === 'version') return print(VERSION);
    if (values.help || !command || command === 'help') return print(HELP);
    if (command === 'score') return (await import('./lib/score.mjs')).runScore(rest[0], values);
    const run = await import('./lib/clean.mjs');
    const jobs = {
      init: (root) => run.init(root),
      start: (root) => run.start(root),
      record: (root) => run.rerecord(root, { drop: values.drop }),
      check: async (root) => { if ((await run.runCheck(root)).length) process.exitCode = 1; },
      step: async (root) => { if (!(await run.step(root, rest.join(' ')))) process.exitCode = 1; },
      sabotage: (root) => {
        const max = Number(values.max ?? 12);
        if (!Number.isInteger(max) || max < 1) throw new Oops('--max takes a whole number, 1 or more.');
        return run.runSabotage(root, { max, missed: values.missed });
      },
      excuse: (root) => run.excuse(root, rest[0], rest.slice(1).join(' ')),
      note: (root) => run.note(root, rest.join(' '), values.unchecked),
      status: (root) => run.status(root),
      report: (root) => run.report(root),
      bail: (root) => run.bail(root),
    };
    if (!Object.hasOwn(jobs, command)) throw new Oops(`What the fuck is "${command}"? Try "unfuck help".`);
    const { findRoot } = await import('./lib/git.mjs');
    await jobs[command](findRoot(process.cwd()));
  } catch (error) {
    if (!(error instanceof Oops)) throw error;
    process.stderr.write(say(error.message) + '\n');
    process.exitCode = 1;
  }
}
await main();
