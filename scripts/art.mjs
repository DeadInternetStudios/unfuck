// Builds the README pictures and the card art from what scripts/art/scene.py drew.
// node scripts/art.mjs FRAMES_DIR   See CONTRIBUTING.md.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const from = process.argv[2];
if (!from) { console.error('Say where the frames are: node scripts/art.mjs <folder>. See CONTRIBUTING.md.'); process.exit(1); }
const read = (file) => fs.readFileSync(path.join(from, file)).toString('base64');
const files = fs.readdirSync(from).sort();
const put = (file, text) => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), text); };

const LOOP = 1.6; // seconds, one turn of the fire
const TURNS = 6; // the loose wire acts up in one turn out of six
const ALT = 'Rain in an alley at night. A neon sign says UNFUCK. Under it a board asks: how fucked am I? Its needle is deep in the red. A raccoon in a hoodie calmly toasts a marshmallow over a burning dumpster marked PROD.';

function hero(name, w, h, still) {
  const image = (file, cls = '') => `<image${cls} width="${w}" height="${h}" href="data:image/webp;base64,${read(file)}"/>`;
  const open = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t d"><title id="t">Unfuck</title><desc id="d">${ALT}</desc>`;
  if (still) return `${open}<style>image{image-rendering:pixelated}</style>${image(name + '-still.webp')}</svg>\n`;
  const frames = files.filter((f) => new RegExp(`^${name}-\\d+\\.webp$`).test(f));
  const loose = files.filter((f) => f.startsWith(name + '-loose-'));
  const step = LOOP / frames.length;
  // Frame 0 is the picture underneath. The others lay their changed pixels over it, one at a time.
  const css = `image{image-rendering:pixelated}.f,.l{opacity:0}.f{animation:f ${LOOP}s step-end infinite}.l{animation:l ${LOOP * TURNS}s step-end infinite}@keyframes f{0%{opacity:1}${(100 / frames.length).toFixed(3)}%,100%{opacity:0}}@keyframes l{0%{opacity:1}${(100 / frames.length / TURNS).toFixed(3)}%,100%{opacity:0}}`
    + frames.map((_, i) => `.f${i}{animation-delay:${(i * step - LOOP).toFixed(3)}s}`).slice(1).join('')
    + loose.map((f) => Number(f.match(/\d+/)[0])).map((i) => `.l${i}{animation-delay:${(i * step - LOOP * (TURNS - 2)).toFixed(3)}s}`).join('')
    + '@media (prefers-reduced-motion:reduce){.f,.l{animation:none}}';
  return `${open}<style>${css}</style>${image(name + '-still.webp')}${frames.map((f, i) => (i ? image(f, ` class="f f${i}"`) : '')).join('')}${loose.map((f) => image(f, ` class="l l${Number(f.match(/\d+/)[0])}"`)).join('')}</svg>\n`;
}

for (const [name, w, h] of [['lg', 420, 196], ['sm', 200, 262]]) {
  put(`docs/img/hero.${name}.svg`, hero(name, w, h, false));
  put(`docs/img/hero.${name}.still.svg`, hero(name, w, h, true));
}
fs.copyFileSync(path.join(from, 'social.png'), path.join(root, 'docs/img/social.png'));
const bins = [0, 1, 2, 3, 4, 5].map((n) => `bin-${n}.png`);
for (const n of bins.keys()) fs.copyFileSync(path.join(from, `level-${n}.png`), path.join(root, `docs/img/level-${n}.png`));
// The share card carries its own pictures, because a card is a single file.
put('skills/unfuck/scripts/lib/card-art.mjs', `// Drawn by scripts/art/scene.py, written by scripts/art.mjs. One picture for each level in words.mjs.\nexport const BINS = [\n${bins.map((file) => `  'data:image/png;base64,${read(file)}',`).join('\n')}\n];\n`);
for (const f of fs.readdirSync(path.join(root, 'docs/img')).sort()) console.log(f, Math.round(fs.statSync(path.join(root, 'docs/img', f)).size / 1024) + ' KB');
