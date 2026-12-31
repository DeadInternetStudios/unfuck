#!/usr/bin/env node
// The score without the cleanup. lib/ is a copy of the unfuck skill's files: edit those, then run "npm run sync".
import { parseArgs } from 'node:util';
import { OPTIONS, runScore } from './lib/score.mjs';
import { Oops, say, setBoss } from './lib/words.mjs';

try {
  let parsed;
  try { parsed = parseArgs({ allowPositionals: true, options: OPTIONS }); } catch (error) { throw new Oops(error.message.split('. ')[0]); }
  if (parsed.values.boss) setBoss(true);
  runScore(parsed.positionals[0], parsed.values);
} catch (error) {
  if (!(error instanceof Oops)) throw error;
  process.stderr.write(say(error.message) + '\n');
  process.exitCode = 1;
}
