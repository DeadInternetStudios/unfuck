import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SKIP_DIR = new Set(['node_modules', '.git', '.unfuck', 'dist', 'build', 'out', 'coverage', 'vendor', 'third_party', '__pycache__', '.next', '.nuxt', '.svelte-kit', '.output', '.venv', 'venv', '.turbo', '.vercel']);
const LOCKS = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|poetry\.lock|uv\.lock|Cargo\.lock|composer\.lock|Gemfile\.lock|go\.sum)$/;
export const CODE = /\.(m?[jt]s|c[jt]s|[jt]sx|vue|svelte|astro|py|rb|php|go|java|kt|swift|cs|rs|dart)$/i;
export const SCRIPT = /\.(m?[jt]s|c[jt]s|[jt]sx|vue|svelte|astro)$/i;
export const TEST = /(^|\/)(tests?|test-d|testing|testdata|__tests__|specs?|e2e|cypress|__mocks__|fixtures|bench|benchmarks?)\/|\.(test|spec|stories|cy)\.[^/]+$|(^|\/)(test_[^/]+|[^/]+_test)\.(py|go|rb)$/i;

function walk(root, dir = '', out = []) {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = dir ? dir + '/' + entry.name : entry.name;
    if (entry.isDirectory()) { if (!SKIP_DIR.has(entry.name)) walk(root, rel, out); }
    else if (entry.isFile()) out.push(rel);
  }
  return out;
}

// The files git would commit: tracked, plus new files that nothing ignores. A folder without git is walked.
export function projectFiles(root) {
  let list;
  try {
    list = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean);
  } catch { list = walk(root); }
  return [...new Set(list)].filter((file) => fs.lstatSync(path.join(root, file), { throwIfNoEntry: false })).sort();
}

// The files a person or an agent wrote, with their text. Generated, vendored, binary and huge files stay out.
export function readSources(root) {
  const out = [];
  for (const file of projectFiles(root)) {
    if (file.split('/').some((part) => SKIP_DIR.has(part)) || LOCKS.test(file) || /\.min\.|\.map$|(^|\/)generated\//.test(file)) continue;
    const full = path.join(root, file);
    const info = fs.lstatSync(full);
    if (!info.isFile() || info.size > 1_000_000) continue;
    const bytes = fs.readFileSync(full);
    if (bytes.subarray(0, 8000).includes(0)) continue;
    const text = bytes.toString('utf8');
    const lines = text.split(/\r?\n/);
    // A bundle that nobody named .min: a few lines, each as long as a novel.
    if (CODE.test(file) && (text.length / lines.length > 400 || /\bDO NOT EDIT\b|@generated\b/.test(text.slice(0, 600)))) continue;
    out.push({ file, text, lines, code: CODE.test(file), test: TEST.test(file) });
  }
  return out;
}
