// Break the app on purpose, in a copy, and see whether the flows notice. Flows that miss a planted bug would miss yours too.
import fs from 'node:fs';
import path from 'node:path';
import { WontStart } from './app.mjs';
import { makeCopy } from './copy.mjs';
import { browserFor, check } from './flows.mjs';
import { hash } from './git.mjs';
import { readSources } from './files.mjs';
import { IGNORE, leaveOut } from './ignore.mjs';
import { scan } from './scan.mjs';

const none = (file) => (/\.py$/.test(file) ? 'None' : /\.rb$/.test(file) ? 'nil' : 'null');
const BREAKS = [
  ['flips a check', / === /, () => ' !== '],
  ['flips a check', / !== /, () => ' === '],
  ['flips a check', / == /, () => ' != '],
  ['turns a limit around', / >= /, () => ' < '],
  ['turns a limit around', / <= /, () => ' > '],
  ['turns a limit around', / < (?=[\w(])/, () => ' >= '],
  ['turns a limit around', / > (?=[\w(])/, () => ' <= '],
  ['swaps and for or', / && /, () => ' || '],
  ['swaps or for and', / \|\| /, () => ' && '],
  ['subtracts instead of adding', /(?<=[\w)]) \+ (?=[\w(])/, () => ' - '],
  ['divides instead of multiplying', / \* (?=[\w(])/, () => ' / '],
  ['turns yes into no', /\btrue\b/, () => 'false'],
  ['turns yes into no', /\bTrue\b/, () => 'False'],
  ['forgets the answer', /\breturn (?!null|None|nil|undefined|;|\()[^;{([]+;?\s*$/, (file) => 'return ' + none(file) + (/\.(py|rb)$/.test(file) ? '' : ';')],
  ['answers with the wrong status', /\b(40[0-9]|422|500)\b/, () => '200'],
];

function plan(root, max) {
  const dead = new Set(scan(root).signals.find((s) => s.id === 'dead').top.map((f) => f.file));
  const byFile = new Map();
  const sources = readSources(root);
  leaveOut(root, sources);
  for (const { file, lines, code, test, out } of sources) {
    if (!code || test || out || dead.has(file) || /\.config\.|^scripts\/|(^|\/)migrations\//.test(file)) continue;
    lines.forEach((line, i) => {
      if (/^\s*(\/\/|#|\*|\/\*|import\b|from\b|export \* )/.test(line) || /console\.|require\(/.test(line)) return;
      for (const [what, pattern, make] of BREAKS) {
        const hit = line.match(pattern);
        if (!hit) continue;
        const after = line.slice(0, hit.index) + make(file) + line.slice(hit.index + hit[0].length);
        if (after === line) continue;
        if (!byFile.has(file)) byFile.set(file, []);
        byFile.get(file).push({ file, line: i + 1, what, before: line.trim(), after: after.trim(), text: after, order: hash(file + i + what) });
      }
    });
  }
  // Same project, same bugs, every time. One per file in turn, so one big file does not get them all.
  const queues = [...byFile.values()].map((q) => q.sort((a, b) => a.order.localeCompare(b.order))).sort((a, b) => a[0].order.localeCompare(b[0].order));
  const out = [];
  for (let i = 0; out.length < max && queues.some((q) => i < q.length); i++) for (const q of queues) if (i < q.length && out.length < max) out.push(q[i]);
  return out;
}

// only: replant just these earlier misses. excused: places somebody said no user can reach, with a reason the report prints.
export async function sabotage(root, spec, baseline, dir, { commit, max = 12, only = null, excused = [], jobs = 1, tell = () => {} }) {
  let bugs = only;
  if (!bugs) {
    const original = await makeCopy(root, { ...spec.app, copy: [] }, commit);
    // The recording is of the original commit. What to leave out was decided after it.
    if (fs.existsSync(path.join(root, IGNORE))) fs.copyFileSync(path.join(root, IGNORE), path.join(original.dir, IGNORE));
    try { bugs = plan(original.dir, max * 2 + 200); } finally { original.remove(); }
  }
  const limit = only ? only.length : max;
  const free = new Set(excused.map((e) => e.place));
  const browser = await browserFor(root, spec);
  const outcome = [];
  let next = 0;
  let counted = 0;
  const plant = async (bug) => {
    const copy = await makeCopy(root, spec.app, commit);
    try {
      const file = path.join(copy.dir, bug.file);
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines[bug.line - 1] = bug.text;
      fs.writeFileSync(file, lines.join('\n'));
      const problems = await check(root, spec, baseline, dir, { copy, browser, first: true });
      return problems.length ? { is: 'caught', flow: problems[0].flow } : { is: free.has(`${bug.file}:${bug.line}`) ? 'excused' : 'missed' };
    } catch (error) {
      // An app that will not even start is too easy a catch to count.
      if (!(error instanceof WontStart)) throw error;
      return { is: 'crashed' };
    } finally { copy.remove(); }
  };
  // A bug that crashed or was excused gives its place to the next one in line, so the same project always gets the same set.
  const worker = async () => {
    while (next < bugs.length && counted < limit) {
      const i = next++;
      counted++;
      outcome[i] = await plant(bugs[i]);
      if (!only && outcome[i].is !== 'caught' && outcome[i].is !== 'missed') counted--;
      tell(bugs[i], outcome[i], outcome.filter(Boolean).length);
    }
  };
  try { await Promise.all(Array.from({ length: jobs }, worker)); } finally { await browser?.close().catch(() => {}); }
  const of = (is) => bugs.filter((_, i) => outcome[i]?.is === is);
  return { caught: of('caught').length, missed: of('missed'), excused: of('excused').length, crashed: of('crashed').length };
}
