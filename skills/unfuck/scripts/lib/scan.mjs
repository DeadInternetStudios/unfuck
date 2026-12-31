// How fucked is it? Reads the project, changes nothing, sends nothing anywhere.
// Every signal is counted from the text. The formula is at the bottom and docs/score.md explains it.
import path from 'node:path';
import { readSources, SCRIPT } from './files.mjs';
import { leaveOut } from './ignore.mjs';

const WINDOW = 6;
const LONG_FILE = 500;
const isComment = (line) => /^\s*(\/\/|#(?!!|\[|include|define)|\*|\/\*|<!--)/.test(line);
const squash = (line) => line.trim().replace(/\s+/g, ' ');
const at = (file, line) => ({ file, line });

function copyPaste(sources) {
  const seen = new Map();
  const extra = new Map();
  const pairs = new Map();
  for (const { file, lines } of sources) {
    const kept = [];
    lines.forEach((line, i) => {
      const text = squash(line);
      if (!text || /^[\W_]*$/.test(text) || isComment(line) || /^(import|from|export \* from|use|using|package)\b/.test(text) || /^(const|let|var) .*\brequire\(/.test(text)) return;
      kept.push({ text, line: i + 1 });
    });
    for (let i = 0; i + WINDOW <= kept.length; i++) {
      const block = kept.slice(i, i + WINDOW);
      const key = block.map((l) => l.text).join('\n');
      if (key.length < 80) continue;
      const first = seen.get(key);
      if (!first) { seen.set(key, { file, line: block[0].line, index: i }); continue; }
      if (first.file === file && i - first.index < WINDOW) continue;
      if (!extra.has(file)) extra.set(file, new Set());
      for (const l of block) extra.get(file).add(l.line);
      const id = first.file + '\0' + file;
      const pair = pairs.get(id) ?? { a: at(first.file, first.line), b: at(file, block[0].line), lines: new Set() };
      for (const l of block) pair.lines.add(l.line);
      pairs.set(id, pair);
    }
  }
  const lines = [...extra.values()].reduce((sum, set) => sum + set.size, 0);
  const top = [...pairs.values()].map((p) => ({ a: p.a, b: p.b, lines: p.lines.size })).sort((x, y) => y.lines - x.lines);
  return { lines, top };
}

const COMMON = new Set(('main default handler handle render setup init index get post put patch delete head options page layout loader action load up down run start stop create update remove constructor tostring next close open reset submit onsubmit handlesubmit handleclick handlechange onclick onchange fetchdata app root meta links head error loading notfound test it describe metadata generatemetadata generatestaticparams create_app getserversideprops getstaticprops getstaticpaths validate save connect middleware wrapper inner callback cb fn').split(' '));
function reinvented(sources) {
  const names = new Map();
  for (const { file, lines } of sources) {
    lines.forEach((line, i) => {
      const hit = line.match(/^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*[(<]/)
        ?? line.match(/^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*(?::[^=]+)?=>/)
        ?? line.match(/^(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/);
      if (!hit || hit[1].length < 4 || COMMON.has(hit[1].toLowerCase()) || hit[1].startsWith('__')) return;
      const key = hit[1].toLowerCase().replace(/_/g, '');
      if (!names.has(key)) names.set(key, { name: hit[1], places: [] });
      const { places } = names.get(key);
      if (!places.some((p) => p.file === file)) places.push(at(file, i + 1));
    });
  }
  const top = [...names.values()].filter((n) => n.places.length > 1).sort((a, b) => b.places.length - a.places.length);
  return { count: top.reduce((sum, n) => sum + n.places.length - 1, 0), top };
}

// A framework or a person starts these by name, so nothing in the code has to mention them.
const ENTRY_NAME = /^(index|main|app|_app|_document|server|cli|page|layout|route|loading|error|not-found|global-error|middleware|proxy|instrumentation|template|default|sitemap|robots|manifest|opengraph-image|icon|root|entry[.-].*|\+.*|__init__|__main__|conftest|manage|wsgi|asgi|settings|urls|models|admin|apps|views|tests|tasks|signals|setup|env|gulpfile|gruntfile|rakefile|sw|service-worker|.*\.config|.*\.d|\..*|.*rc)$/i;
const ENTRY_DIR = /(^|\/)(pages|routes|api|functions|migrations|commands|management|scripts|bin|public|static|examples?|supabase|prisma|netlify|plugins|composables|\.[^/]+)\//i;
function deadFiles(all) {
  const stemOf = (file) => path.posix.basename(file).replace(/\.[^.]+$/, '');
  const candidates = new Set(all.filter((s) => !s.out && (SCRIPT.test(s.file) || s.file.endsWith('.py')) && !s.test && !ENTRY_NAME.test(stemOf(s.file)) && (!ENTRY_DIR.test(s.file) || GRAVE.test(stemOf(s.file)))).map((s) => s.file));
  // import('./exporters/' + name) can reach every file in that folder, so all of them are alive.
  for (const s of all.filter((x) => x.code)) {
    // A star only counts inside a call that loads files. Tailwind and test configs name folders with stars too, and load nothing.
    const named = [...s.text.matchAll(/["'`][^"'`\s]*?([\w@.-]+)\/(?=["'`]\s*\+|\$\{)/g), ...s.text.matchAll(/\b(?:glob\w*|require\.context)\(\s*\[?\s*["'`][^"'`\s*]*?([\w@.-]+)\/(?=\*)/gi)];
    for (const [, folder] of named) {
      for (const file of candidates) if (path.posix.basename(path.posix.dirname(file)) === folder) candidates.delete(file);
    }
  }
  const mentions = new Map();
  for (const s of all) {
    if (/\.(md|mdx|txt)$/i.test(s.file)) continue;
    // In JavaScript a file is reached through a string. Elsewhere any word counts, which errs on the side of alive.
    const text = /\.(m?[jt]s|c[jt]s|[jt]sx)$/.test(s.file) ? (s.text.match(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g) ?? []).join('\n') : s.text;
    mentions.set(s.file, { words: new Set(text.match(/[\w$-]+/g) ?? []), text });
  }
  const dead = new Set();
  for (let again = true; again;) {
    again = false;
    for (const file of candidates) {
      if (dead.has(file)) continue;
      const stem = stemOf(file);
      const alive = [...mentions].some(([other, m]) => other !== file && !dead.has(other) && (/^[\w$-]+$/.test(stem) ? m.words.has(stem) : m.text.includes(stem)));
      if (!alive) { dead.add(file); again = true; }
    }
  }
  const dynamic = all.some((s) => /import\.meta\.glob|(import|require)\(\s*(`[^`\n]*\$\{|[^)\n]*\+)|importlib|\bnuxt\b/.test(s.code ? s.text : ''));
  const top = all.filter((s) => dead.has(s.file)).map((s) => ({ file: s.file, line: 1, lines: s.lines.length })).sort((a, b) => b.lines - a.lines);
  return { count: top.length, lines: top.reduce((n, f) => n + f.lines, 0), top, dynamic };
}

const GRAVE = /^(old|backup|bak|deprecated|unused|temp|tmp)$|[-_. ](old|older|backup|bak|copy|copy\d+|deprecated|unused|temp|tmp|final|final\d+|fixed|orig|original|legacy|new|improved|enhanced|v[2-9]|working)$|(Old|Backup|Copy|Deprecated|Unused|Temp|Final|Fixed|Legacy|New|Improved|Enhanced|V[2-9])$|^(app|index|main|utils?|helpers?|page|server|styles?|component)[2-9]$| copy( \d+)?$/;
const graveyard = (all) => all.filter((s) => !s.out && ((s.code && !s.test && !/api[-_.]?v\d/i.test(s.file) && GRAVE.test(path.posix.basename(s.file).replace(/\.[^.]+$/, ''))) || /\.(bak|old|orig|backup)$/i.test(s.file))).map((s) => at(s.file, 1));

const DROPPING = /(^|\/)[^/]*(SUMMARY|IMPLEMENTATION|_COMPLETE|COMPLETED|FIXES|FIX_|_FIX|_GUIDE|QUICK_?START|CHECKLIST|_STATUS|_REPORT|_PLAN|PHASE_?\d|MIGRATION_|REFACTOR|DEBUG_|_NOTES|BEFORE_AFTER)[^/]*\.(md|txt)$/;
const droppings = (all) => all.filter((s) => !s.out && DROPPING.test(s.file) && !/^(docs|\.github)\//.test(s.file)).map((s) => at(s.file, 1));

const JOBS = {
  'calling an API': ['axios', 'got', 'node-fetch', 'ky', 'superagent', 'request', 'cross-fetch', 'isomorphic-fetch'],
  'telling the time': ['moment', 'dayjs', 'date-fns', 'luxon', 'moment-timezone'],
  'holding state': ['redux', '@reduxjs/toolkit', 'zustand', 'jotai', 'recoil', 'mobx', 'valtio'],
  'fetching with a cache': ['@tanstack/react-query', 'react-query', 'swr'],
  'drawing buttons': ['@mui/material', 'antd', '@chakra-ui/react', '@mantine/core', 'react-bootstrap', '@headlessui/react', 'semantic-ui-react'],
  'styling': ['styled-components', '@emotion/styled', 'tailwindcss', 'sass', 'less'],
  'talking to the database': ['prisma', 'drizzle-orm', 'typeorm', 'sequelize', 'mongoose', 'knex', 'kysely'],
  'checking a form': ['zod', 'yup', 'joi', 'ajv', 'valibot', 'superstruct', 'class-validator'],
  'building a form': ['react-hook-form', 'formik', 'react-final-form'],
  'drawing icons': ['react-icons', 'lucide-react', '@heroicons/react', '@fortawesome/react-fontawesome', 'feather-icons', '@mui/icons-material'],
  'popping up a toast': ['react-hot-toast', 'react-toastify', 'sonner', 'notistack'],
  'moving things': ['framer-motion', 'motion', 'gsap', 'react-spring', '@react-spring/web', 'animejs'],
  'drawing charts': ['recharts', 'chart.js', 'd3', 'victory', 'apexcharts', '@nivo/core', 'echarts'],
  'logging people in': ['next-auth', 'passport', '@clerk/nextjs', 'lucia', 'better-auth', '@auth/core', 'firebase-auth', '@supabase/auth-helpers-nextjs'],
  'making ids': ['uuid', 'nanoid', 'cuid', '@paralleldrive/cuid2', 'shortid', 'ulid'],
  'hashing passwords': ['bcrypt', 'bcryptjs', 'argon2'],
};
const QUIET_DEPS = /^(@types\/|eslint|prettier|babel|@babel\/)|^(react|react-dom|next|sharp|typescript|autoprefixer|postcss|tailwindcss|pg|mysql2|sqlite3|better-sqlite3|encoding|pino-pretty|tslib|expo.*|react-native.*|@expo\/.*|core-js|regenerator-runtime|dotenv-cli|ts-node|tsx|nodemon|concurrently|vite|webpack|esbuild)$/;
function packages(all) {
  const crowded = [];
  const unused = [];
  for (const pkg of all.filter((s) => !s.out && path.posix.basename(s.file) === 'package.json')) {
    let json;
    try { json = JSON.parse(pkg.text); } catch { continue; }
    const deps = Object.keys(json.dependencies ?? {});
    const every = new Set([...deps, ...Object.keys(json.devDependencies ?? {})]);
    for (const [job, list] of Object.entries(JOBS)) {
      const used = list.filter((name) => every.has(name));
      if (used.length > 1) crowded.push({ job, packages: used, file: pkg.file, line: 1 });
    }
    const dir = path.posix.dirname(pkg.file);
    const near = all.filter((s) => s !== pkg && (dir === '.' || s.file.startsWith(dir + '/')) && !/\.(md|mdx|txt)$/i.test(s.file));
    const scripts = JSON.stringify({ ...json, dependencies: 0, devDependencies: 0, peerDependencies: 0 });
    for (const dep of deps) {
      if (QUIET_DEPS.test(dep) || scripts.includes(dep) || near.some((s) => s.text.includes(dep))) continue;
      unused.push({ name: dep, file: pkg.file, line: 1 });
    }
  }
  return { crowded, extra: crowded.reduce((n, c) => n + c.packages.length - 1, 0), unused };
}

const LINE_SIGNALS = {
  leftovers: /\b(in a real (app|application|world|implementation)|in production,? (you|we|this) (would|should)|for now\b|simplified version|placeholder (for|implementation|data)|TODO:? ?(implement|add|replace|fix)|mock (data|implementation|response)|rest of (your|the) (code|component)|your (api )?key here|not implemented( yet)?|temporary (fix|solution|workaround)|quick fix|hack:)/i,
  types: /@ts-ignore|@ts-nocheck|eslint-disable|\bas any\b|:\s*any\b(?!\w)|# type: ignore|# noqa/,
  logs: /\bconsole\.(log|debug)\(|^\s*print\(\s*f?["'](debug|here|test|\W*>>>|\W*---)/i,
};
function lineSignals(sources) {
  const out = { leftovers: [], types: [], logs: [], swallowed: [], commented: [] };
  for (const { file, lines, text } of sources) {
    const cli = /^#!/.test(text) || /(^|\/)(scripts|bin|cli)\//.test(file);
    let run = 0;
    const flush = (end) => { if (run >= 4) for (let k = end - run; k < end; k++) out.commented.push(at(file, k + 1)); run = 0; };
    lines.forEach((line, i) => {
      for (const [name, pattern] of Object.entries(LINE_SIGNALS)) if (pattern.test(line) && !(name === 'logs' && (cli || isComment(line)))) out[name].push(at(file, i + 1));
      const body = line.replace(/^\s*(\/\/|#)\s?/, '');
      if (/^\s*(\/\/|#)/.test(line) && /([;{}]|\),?)\s*$|^\s*(const|let|var|if|return|import|def|await|<\w)\b.*[=(:]/.test(body)) run++; else flush(i);
    });
    flush(lines.length);
    // An error that goes nowhere: an empty catch, or one that only logs. A catch with a comment in it was a decision, so it does not count.
    for (const hit of text.matchAll(/\bcatch\s*(?:\([^)]*\))?\s*\{\s*(?:console\.\w+\([^;\n]*\);?\s*)*\}|\.catch\(\s*\(?\w*\)?\s*=>\s*(?:\{\s*\}|null|undefined)\s*\)|\bexcept[^\n:]*:\s*\n?\s*pass\b/g)) {
      out.swallowed.push(at(file, text.slice(0, hit.index).split('\n').length));
    }
  }
  return out;
}

const SECRET = /\b(sk-(?:proj-|ant-|live-)?[A-Za-z0-9_-]{24,}|sk_live_[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{36,}|xox[baprs]-[A-Za-z0-9-]{20,}|AIza[0-9A-Za-z_-]{35}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/;
const ENV_SECRET = /^\s*(?:export\s+)?(?!NEXT_PUBLIC_|VITE_|REACT_APP_|EXPO_PUBLIC_)\w*(SECRET|TOKEN|PASSWORD|PRIVATE|API_?KEY|DATABASE_URL|MONGO\w*_URI)\w*\s*=\s*["']?[^\s"'#]{8,}/i;
// A leaked key is a leaked key, also in a folder nobody gives a fuck about.
function secrets(all) {
  const out = [];
  for (const s of all) {
    if (s.test) continue;
    if (/(^|\/)\.env($|\.(?!example|sample|template|test))/.test(s.file)) {
      s.lines.forEach((line, i) => { if (ENV_SECRET.test(line)) out.push({ ...at(s.file, i + 1), what: 'a secret in an .env file that git can see' }); });
      continue;
    }
    s.lines.forEach((line, i) => { if (SECRET.test(line)) out.push({ ...at(s.file, i + 1), what: 'something shaped like a live key' }); });
  }
  return out;
}

// points = most * (1 - e^(-amount / scale)): the first bit of mess costs the most, and no signal can go past its cap. The caps add up to 100.
const curve = (most, amount, scale) => most * (1 - Math.exp(-amount / scale));

export function scan(root) {
  const all = readSources(root);
  const leftOut = leaveOut(root, all);
  const code = all.filter((s) => s.code && !s.test && !s.out);
  const total = code.reduce((n, s) => n + s.lines.filter((l) => l.trim()).length, 0);
  // A tiny project gets a floor, so one console.log in ten lines is not a catastrophe.
  const share = Math.max(total, 300);
  const perK = Math.max(total, 1000) / 1000;
  const dup = copyPaste(code);
  const again = reinvented(code);
  const dead = deadFiles(all);
  const graves = graveyard(all);
  const long = code.filter((s) => s.lines.length > LONG_FILE).map((s) => ({ file: s.file, line: 1, lines: s.lines.length })).sort((a, b) => b.lines - a.lines);
  const over = long.reduce((n, f) => n + f.lines - LONG_FILE, 0);
  const pkg = packages(all);
  const per = lineSignals(code);
  const keys = secrets(all);
  const drops = droppings(all);
  const signals = [
    { id: 'copy-paste', label: 'Copy-pasted lines', most: 18, count: dup.lines, points: curve(18, dup.lines / share, 0.08), top: dup.top },
    { id: 'dead', label: 'Files nobody uses', most: 12, count: dead.count, points: curve(12, dead.lines / share, 0.08), top: dead.top, dynamic: dead.dynamic },
    { id: 'reinvented', label: 'Same function, written again', most: 8, count: again.count, points: curve(8, again.count / perK, 2), top: again.top },
    { id: 'graveyard', label: 'Files named old, new, final, v2', most: 8, count: graves.length, points: curve(8, graves.length / Math.max(code.length, 20), 0.06), top: graves },
    { id: 'monsters', label: `Files over ${LONG_FILE} lines`, most: 8, count: long.length, points: curve(8, over / share, 0.2), top: long },
    { id: 'swallowed', label: 'Errors caught and buried', most: 8, count: per.swallowed.length, points: curve(8, per.swallowed.length / perK, 1.5), top: per.swallowed },
    { id: 'crowded', label: 'Packages doing the same job', most: 7, count: pkg.extra, points: curve(7, pkg.extra, 1.5), top: pkg.crowded },
    { id: 'leftovers', label: '"In a real app" leftovers', most: 6, count: per.leftovers.length, points: curve(6, per.leftovers.length / perK, 1.5), top: per.leftovers },
    { id: 'unused', label: 'Packages nobody imports', most: 5, count: pkg.unused.length, points: curve(5, pkg.unused.length, 3), top: pkg.unused },
    { id: 'droppings', label: 'AI victory-lap .md files', most: 5, count: drops.length, points: curve(5, drops.length, 3), top: drops },
    { id: 'secrets', label: 'Secrets sitting in the code', most: 5, count: keys.length, points: keys.length ? 5 : 0, top: keys },
    { id: 'types', label: 'Type checks told to shut up', most: 4, count: per.types.length, points: curve(4, per.types.length / perK, 4), top: per.types },
    { id: 'logs', label: 'console.log confetti', most: 3, count: per.logs.length, points: curve(3, per.logs.length / perK, 5), top: per.logs },
    { id: 'commented', label: 'Commented-out code, in lines', most: 3, count: per.commented.length, points: curve(3, per.commented.length / share, 0.02), top: per.commented },
  ];
  return { score: Math.round(signals.reduce((n, s) => n + s.points, 0)), lines: total, files: code.length, leftOut, signals };
}
