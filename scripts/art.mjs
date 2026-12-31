// Builds the README pictures from the frames that scripts/art/dumpster.py drew.
// node scripts/art.mjs FRAMES_DIR   (PNG exports need the Playwright from npm install)
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const from = process.argv[2];
if (!from) { console.error('Say where the frames are: node scripts/art.mjs <folder>. See CONTRIBUTING.md.'); process.exit(1); }
const frames = fs.readdirSync(from).filter((f) => /^frame-\d+\.png$/.test(f)).sort().map((f) => fs.readFileSync(path.join(from, f)).toString('base64'));
const data = (b64) => 'data:image/png;base64,' + b64;
const put = (file, text) => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), text); };

const FONT = {
  U: ['11.11', '11.11', '11.11', '11.11', '11.11', '11.11', '.111.'],
  N: ['11..11', '111.11', '111111', '11.111', '11..11', '11..11', '11..11'],
  F: ['11111', '11...', '11...', '1111.', '11...', '11...', '11...'],
  C: ['.1111', '11...', '11...', '11...', '11...', '11...', '.1111'],
  K: ['11..11', '11.11.', '1111..', '111...', '1111..', '11.11.', '11..11'],
};
// Top to bottom: white hot, then down through the fire.
const HEAT = ['#fff9e2', '#fff9e2', '#ffe28a', '#ffc568', '#ffb24d', '#ff7a3a', '#d63a3f'];
function lettering(word, x, y, cell) {
  let out = '';
  let at = x;
  for (const letter of word) {
    FONT[letter].forEach((row, r) => {
      for (const run of row.matchAll(/1+/g)) {
        const box = (dy, fill) => `<rect x="${at + run.index * cell}" y="${y + r * cell + dy}" width="${run[0].length * cell}" height="${cell + 0.5}" fill="${fill}"/>`;
        if (FONT[letter][r + 1]?.slice(run.index, run.index + run[0].length) !== run[0]) out += box(cell * 0.6, '#7a2340');
        out += box(0, HEAT[r]);
      }
    });
    at += (FONT[letter][0].length + 1) * cell;
  }
  return { svg: out, width: at - x - cell };
}

const STYLE = '.s{font-family:system-ui,-apple-system,"Segoe UI",Helvetica,Arial,sans-serif}.m{font-family:ui-monospace,Menlo,Consolas,monospace}image{image-rendering:pixelated}';
const SECONDS = 1.2;
const motion = `@keyframes f{0%{opacity:1}${(100 / frames.length).toFixed(3)}%{opacity:0}100%{opacity:0}}.f{opacity:0;animation:f ${SECONDS}s step-end infinite}${frames.map((_, i) => `.f${i}{animation-delay:-${(SECONDS * (1 - i / frames.length)).toFixed(3)}s}`).join('')}`;
const scene = (x, y, w, h, still) => (still ? [frames[0]] : frames).map((f, i) => `<image${still ? '' : ` class="f f${i}"`} x="${x}" y="${y}" width="${w}" height="${h}" href="${data(f)}"/>`).join('');
const ALT = 'Unfuck. Your AI made a mess. A raccoon sits on a crate and calmly toasts a marshmallow over a burning dumpster marked PROD.';
const wrap = (w, h, body, still) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${ALT}"><style>${STYLE}${still ? '' : motion}</style><defs><clipPath id="c"><rect width="${w}" height="${h}" rx="28"/></clipPath><linearGradient id="g"><stop stop-color="#050c26"/><stop offset="1" stop-color="#050c26" stop-opacity="0"/></linearGradient></defs><g clip-path="url(#c)"><rect width="${w}" height="${h}" fill="#050c26"/>${body}</g><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="27" fill="none" stroke="#26397f" stroke-width="2"/></svg>\n`;

const studio = (x, y, size) => `<text class="m" x="${x}" y="${y}" font-size="${size}" font-weight="700" letter-spacing="${size / 6}" fill="#a9b9ff">DEAD INTERNET STUDIOS</text>`;
for (const still of [false, true]) {
  const word = lettering('UNFUCK', 72, 122, 15);
  put(`docs/img/hero.lg${still ? '.still' : ''}.svg`, wrap(1480, 512, `${scene(648, 0, 832, 512, still)}<rect x="640" width="120" height="512" fill="url(#g)"/>${studio(74, 84, 20)}${word.svg}<text class="s" x="72" y="314" font-size="42" font-weight="800" fill="#fff9e2">Your AI made a mess.</text><text class="s" x="72" y="366" font-size="42" font-weight="800" fill="#ffb24d">Unfuck it.</text><text class="s" x="72" y="424" font-size="26" fill="#c9d4ff">If a change breaks the app, the change is gone.</text>`, still));
  const small = lettering('UNFUCK', 60, 590, 19);
  put(`docs/img/hero.sm${still ? '.still' : ''}.svg`, wrap(832, 940, `${scene(0, 0, 832, 512, still)}${small.svg}<text class="s" x="58" y="808" font-size="56" font-weight="800" fill="#fff9e2">Your AI made a mess.</text><text class="s" x="58" y="880" font-size="56" font-weight="800" fill="#ffb24d">Unfuck it.</text>`, still));
}
put('docs/img/social.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="640" viewBox="0 0 1280 640"><style>${STYLE}</style><defs><linearGradient id="g"><stop stop-color="#050c26"/><stop offset="1" stop-color="#050c26" stop-opacity="0"/></linearGradient></defs><rect width="1280" height="640" fill="#050c26"/>${scene(448, 64, 832, 512, true)}<rect x="440" width="110" height="640" fill="url(#g)"/><rect y="575" width="1280" height="65" fill="#0a1233" opacity=".6"/>${lettering('UNFUCK', 60, 150, 12).svg}<text class="s" x="60" y="318" font-size="40" font-weight="800" fill="#fff9e2">Your AI made a mess.</text><text class="s" x="60" y="368" font-size="40" font-weight="800" fill="#ffb24d">Unfuck it.</text></svg>\n`);
// The share card carries its own picture, because a card is a single file.
put('skills/unfuck/scripts/lib/card-art.mjs', `// Drawn by scripts/art/dumpster.py, written by scripts/art.mjs.\nexport const DUMPSTER = '${data(frames[0])}';\n`);
console.log(`${frames.length} frames, ${Math.round(fs.statSync(path.join(root, 'docs/img/hero.lg.svg')).size / 1024)} KB header`);
