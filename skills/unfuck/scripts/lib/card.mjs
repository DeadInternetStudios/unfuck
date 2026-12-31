// The picture to post. One self-contained SVG, no project name on it: whose mess it was is yours to tell.
import { DUMPSTER } from './card-art.mjs';
import { level, plural, say } from './words.mjs';

const INK = '#050c26';
const heat = (score) => (score >= 45 ? '#ff7a3a' : score >= 25 ? '#ffb24d' : '#7fe0c0');
const sans = 'font-family="system-ui,-apple-system,Segoe UI,Helvetica,Arial,sans-serif"';
const mono = 'font-family="ui-monospace,Menlo,Consolas,monospace"';
const line = (x, y, size, fill, text, more = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${sans} ${more}>${say(text).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;

export function card({ before, after = null, removed = 0, flows = 0, sabotage = null }) {
  const done = after !== null;
  const facts = done ? [
    removed > 0 ? `${plural(removed, 'line')} gone` : 'Same size, less mess',
    `${plural(flows, 'flow')} replayed, same as before`,
    sabotage ? `Those flows caught ${sabotage.caught} of ${sabotage.total} planted bugs` : null,
  ].filter(Boolean) : ['Copy-paste, dead files and', '"in a real app" leftovers, counted'];
  const big = (x, score, fill, anchor = 'start') => `<text x="${x}" y="330" font-size="190" font-weight="800" letter-spacing="-8" fill="${fill}" ${sans} text-anchor="${anchor}">${score}</text>`;
  const score = done
    ? `<text y="330" font-size="190" font-weight="800" ${sans}><tspan x="60" fill="${heat(before)}" letter-spacing="-8">${before}</tspan><tspan dx="34" dy="-22" font-size="90" fill="#5f79d6">→</tspan><tspan dx="30" dy="22" fill="${heat(after)}" letter-spacing="-8">${after}</tspan></text>`
    : big(60, before, heat(before)) + line(60, 384, 34, '#a9b9ff', 'out of 100');
  const title = done ? 'Unfucked' : 'How fucked is it?';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${say(`${title}: ${before}${done ? ' to ' + after : ''} out of 100`)}">
<defs><linearGradient id="fade"><stop stop-color="${INK}"/><stop offset="1" stop-color="${INK}" stop-opacity="0"/></linearGradient></defs>
<rect width="1200" height="630" fill="${INK}"/>
<image x="576" y="118" width="624" height="384" href="${DUMPSTER}" style="image-rendering:pixelated"/>
<rect x="570" y="118" width="110" height="384" fill="url(#fade)"/>
${line(62, 96, 44, '#fff9e2', title, 'font-weight="800"')}
${score}
${done ? line(62, 384, 28, '#a9b9ff', `From ${level(before).toLowerCase()}`) + line(62, 420, 28, '#a9b9ff', `to ${level(after).toLowerCase()}`) : line(62, 440, 40, '#fff9e2', level(before), 'font-weight="700"')}
${facts.map((fact, i) => line(62, (done ? 484 : 500) + i * 44, 28, '#fff9e2', fact)).join('\n')}
<text x="1140" y="586" font-size="24" fill="#5f79d6" text-anchor="end" ${mono}>github.com/DeadInternetStudios/unfuck</text>
</svg>
`;
}
