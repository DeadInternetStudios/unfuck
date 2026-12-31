// What should we give a fuck about? The agent answers that at the start of every run and writes the rest into .unfuckignore.
// One path a line, from the project root, with a reason. Each line is checked again on every score.
import fs from 'node:fs';
import path from 'node:path';
import { projectFiles } from './files.mjs';
import { Oops, plural } from './words.mjs';

export const IGNORE = '.unfuckignore';

function readIgnore(root) {
  const file = path.join(root, IGNORE);
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).flatMap((line, i) => {
    if (!line.trim() || /^\s*#/.test(line)) return [];
    const [what, ...why] = line.trim().split(/\s+#\s*/);
    const reason = why.join(' # ').trim();
    const clean = what.replaceAll('\\', '/').replace(/^(\.?\/)+|\/+$/g, '');
    if (/^[*./]*$/.test(clean) || clean.startsWith('!') || clean.split('/').includes('..')) throw new Oops(`${IGNORE}:${i + 1} says "${what}". It takes paths inside the project, like "examples/demo/", and never the whole thing.`);
    if (reason.length < 10) throw new Oops(`${IGNORE}:${i + 1} leaves out ${what} and does not say why. Write it like this:\n  ${what}  # nothing in the app uses it`);
    const pattern = clean.split(/(\*\*|\*)/).map((part) => (part === '**' ? '.*' : part === '*' ? '[^/]*' : part.replace(/[\\^$+?.()|[\]{}]/g, '\\$&'))).join('');
    return [{ path: what, reason, match: new RegExp('^' + pattern + '(/|$)') }];
  });
}

// Does code that counts load any of these files? Paths are read from the strings in it. It errs on the side of asking.
function findUser(sources, files) {
  for (const s of sources) {
    if (s.out || s.test || /\.config\.\w+$/.test(s.file) || !(s.code || /\.html?$|(^|\/)package\.json$/.test(s.file))) continue;
    for (const [i, line] of s.lines.entries()) {
      const words = [...line.matchAll(/(["'`])((?:\\.|(?!\1)[^\\])*)\1/g)].flatMap((m) => m[2].split(/\s+/)).map((w) => w.split('$' + '{')[0]).filter((w) => w.includes('/') && !/^[./]*$/.test(w));
      const dotted = s.file.endsWith('.py') ? [...line.matchAll(/^\s*(?:from|import)\s+(\w[\w.]*)/g)].map((m) => m[1].replaceAll('.', '/')) : [];
      const targets = [...words, ...dotted].flatMap((w) => [path.posix.join(path.posix.dirname(s.file), w), path.posix.normalize(w.replace(/^[@~]?\//, ''))]).map((t) => t.replace(/\/$/, ''));
      if (targets.some((t) => files.some((f) => f === t || f.startsWith(t + '/') || f.startsWith(t + '.')))) return { file: s.file, line: i + 1 };
    }
  }
  return null;
}

// Marks what is left out and says how each line is holding up: how much it covers, and who uses it after all.
export function leaveOut(root, sources) {
  const entries = readIgnore(root);
  if (!entries.length) return [];
  for (const s of sources) s.out = entries.some((e) => e.match.test(s.file));
  const every = projectFiles(root);
  return entries.map(({ path: what, reason, match }) => {
    const files = every.filter((f) => match.test(f));
    return { path: what, reason, files: files.length, usedBy: files.length ? findUser(sources, files) : null };
  });
}

export function leftOutText(list) {
  if (!list.length) return [];
  return [`  Left out by ${IGNORE}:`, ...list.flatMap((e) => [
    `    ${e.path}  ${e.files ? plural(e.files, 'file') : 'nothing'}: ${e.reason}`,
    ...(e.files ? [] : ['      That path is gone. Delete the line.']),
    ...(e.usedBy ? [`      ${e.usedBy.file}:${e.usedBy.line} mentions it. Still sure nobody gives a fuck?`] : []),
  ]), ''];
}
