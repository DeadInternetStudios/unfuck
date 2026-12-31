// The picture to post. One self-contained SVG, no project name on it: whose mess it was is yours to tell.
import { BINS } from './card-art.mjs';
import { LEVELS, level, plural, say } from './words.mjs';

const NIGHT = '#0b0d1c';
const ZONES = ['#2fd08a', '#9bdc4a', '#ffd23f', '#ff8a2b', '#ff3b3b', '#ff1f5a'];
const zone = (score) => LEVELS.findIndex(([under]) => score < under);

// 5 by 7, one number a row, the highest bit on the left.
const FONT = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [15, 16, 16, 16, 16, 16, 15], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [15, 16, 16, 19, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], J: [1, 1, 1, 1, 1, 17, 14], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31], 0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 6, 8, 16, 31], 3: [30, 1, 1, 14, 1, 1, 30], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14],
  6: [14, 16, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 4, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 1, 14],
  '?': [14, 17, 1, 6, 4, 0, 4], '/': [1, 1, 2, 4, 8, 16, 16], ' ': [0, 0, 0, 0, 0, 0, 0],
};
const width = (text, cell) => (text.length * 6 - 1) * cell;
function pixels(x, y, cell, fill, text) {
  let d = '';
  [...text.toUpperCase()].forEach((ch, i) => (FONT[ch] ?? FONT['?']).forEach((row, r) => {
    for (const run of row.toString(2).padStart(5, '0').matchAll(/1+/g)) d += `M${x + (i * 6 + run.index) * cell} ${y + r * cell}h${run[0].length * cell}v${cell}h${-run[0].length * cell}z`;
  }));
  return `<path fill="${fill}" d="${d}"/>`;
}

// At most this many letters on a line, never a broken word.
function wrap(text, most) {
  const lines = [''];
  for (const word of text.split(' ')) {
    if (lines.at(-1) && lines.at(-1).length + word.length >= most) lines.push('');
    lines[lines.length - 1] = (lines.at(-1) + ' ' + word).trim();
  }
  return lines;
}

function meter(x, y, long, scores) {
  const edges = [0, ...LEVELS.map(([under]) => Math.min(100, under))];
  const at = (score) => x + Math.round((score / 100) * long);
  const bars = ZONES.map((fill, i) => `<rect x="${at(edges[i])}" y="${y}" width="${at(edges[i + 1]) - at(edges[i]) - 6}" height="24" fill="${fill}"/>`).join('');
  return bars + scores.map((score) => `<path fill="#fff6dc" d="M${at(score) - 18} ${y - 36}h36v10h-6v6h-6v44h-12v-44h-6v-6h-6z"/>`).join('');
}

const FACE = 'font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"';
const line = (x, y, size, fill, text, more = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${FACE} ${more}>${say(text).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;
const bin = (score, x, y, w) => `<image x="${x}" y="${y}" width="${w}" height="${w * 0.75}" href="${BINS[zone(score)]}" style="image-rendering:pixelated"/>`;

export function card({ before, after = null, removed = 0, flows = 0, sabotage = null, signals = [] }) {
  const done = after !== null;
  const title = say(done ? 'Unfucked' : 'How fucked am I?');
  const now = done ? after : before;
  const facts = done ? [
    removed > 0 ? `${plural(removed, 'line')} gone` : 'Same size, less mess',
    `${plural(flows, 'flow')} replayed, same as before`,
    sabotage ? `Caught ${sabotage.caught} of ${sabotage.total} planted bugs` : null,
  ].filter(Boolean) : signals.filter((s) => s.count > 0).sort((a, b) => b.points - a.points).slice(0, 3).map((s) => `${s.label}: ${s.count.toLocaleString('en-US')}`);
  const from = String(before);
  const number = done
    ? pixels(60, 134, 18, ZONES[zone(before)], from) + `<path fill="#8f9bd8" d="M${60 + width(from, 18) + 30} 188h48v-18h12v12h12v12h12v12h-12v12h-12v12h-12v-18h-48z"/>` + pixels(60 + width(from, 18) + 144, 134, 18, ZONES[zone(after)], String(after))
    : pixels(60, 134, 18, ZONES[zone(before)], from) + pixels(60 + width(from, 18) + 24, 218, 6, '#8f9bd8', '/100');
  const verdict = wrap(say(level(now)), 18);
  const art = done
    ? bin(before, 800, 36, 340) + bin(after, 800, 309, 340)
    : bin(before, 660, 36, 480);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${say(`${title}: ${done ? `${before} to ${after}` : before} out of 100`)}">
<rect width="1200" height="630" fill="${NIGHT}"/>
${art}
${pixels(60, 48, title.length > 16 ? 5 : 6, '#ffb347', title)}
${number}
${verdict.map((words, i) => pixels(60, 294 + i * 40, 4, '#fff6dc', words)).join('\n')}
${facts.map((fact, i) => line(60, 300 + verdict.length * 40 + 24 + i * 36, 24, '#c9d4ff', fact)).join('\n')}
${meter(60, 550, done ? 700 : 1080, done ? [before, after] : [before])}
${line(60, 608, 20, '#8f9bd8', 'github.com/DeadInternetStudios/unfuck')}
</svg>
`;
}
