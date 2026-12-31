import { leftOutText } from './ignore.mjs';
import { level, plural } from './words.mjs';

// Swear at the code. Never at the person.
const ROASTS = {
  'copy-paste': (s) => `${plural(s.count, 'line')} of copy-paste. Ctrl+C is not a fucking architecture.`,
  dead: (s) => `${plural(s.count, 'file')} nobody uses. This is not a codebase, it is a cemetery with a build step.`,
  reinvented: (s) => `${s.top[0].name} exists ${s.top[0].places.length} times. The AI forgot it wrote it, then wrote it again${s.top[0].places.length > 2 ? '. And again' : ''}, the forgetful fuck.`,
  graveyard: (s) => `There is a file called ${s.top[0].file.split('/').pop()}. We both know how this shit happened.`,
  monsters: (s) => `${s.top[0].file} is ${s.top[0].lines.toLocaleString('en-US')} lines long. That is not a file, that is a hostage situation.`,
  swallowed: (s) => `${plural(s.count, 'error')} caught and buried in silence. Nothing is broken if nobody fucking tells you.`,
  crowded: (s) => `${s.top[0].packages.join(' and ')}, both for ${s.top[0].job}. Pick one, for fuck's sake.`,
  leftovers: (s) => `${plural(s.count, 'line')} of "in a real app" and "for now". Fucking surprise: this IS the real app.`,
  unused: (s) => `${plural(s.count, 'package')} installed and never imported. You are downloading that shit for fun.`,
  droppings: (s) => `${plural(s.count, 'victory-lap .md file')}. The AI wrote itself a trophy and left it in your living room.`,
  secrets: (s) => `${plural(s.count, 'secret')} sitting in the code. Stop laughing and rotate that shit TODAY.`,
  types: (s) => `The type checker was told to shut the fuck up ${s.count === 1 ? 'once' : s.count + ' times'}.`,
  logs: (s) => `${plural(s.count, 'console.log')}. Your users can read your diary.`,
  commented: (s) => `${plural(s.count, 'line')} of commented-out code. Git remembers. Let the fucker go.`,
};
export const roast = (signal) => ROASTS[signal.id](signal);

function example(signal) {
  const t = signal.top[0];
  if (!t) return '';
  if (signal.id === 'copy-paste') return `${t.a.file}:${t.a.line} = ${t.b.file}:${t.b.line}`;
  if (signal.id === 'reinvented') return `${t.name} x${t.places.length}`;
  if (signal.id === 'crowded') return t.packages.join(' + ');
  if (signal.id === 'unused') return signal.top.slice(0, 3).map((u) => u.name).join(', ');
  return `${t.file}:${t.line}`;
}

export function scoreText(result, { all = false } = {}) {
  const bad = result.signals.filter((s) => s.count > 0).sort((a, b) => b.points - a.points);
  const full = Math.round(result.score / 4);
  const out = ['', 'How fucked am I?', '', `  ${'█'.repeat(full)}${'░'.repeat(25 - full)}  ${result.score}/100  ${level(result.score)}`, `  ${plural(result.lines, 'line')} of code in ${plural(result.files, 'file')}`, '', ...leftOutText(result.leftOut)];
  if (!result.files && result.leftOut.length) return ['', 'You left out all of the code. Of course it looks fucking clean.', ''].join('\n');
  if (!result.files) return ['', 'There is no code here. Can\'t get cleaner than fuck all.', ''].join('\n');
  for (const s of bad) {
    out.push(`  ${s.points.toFixed(1).padStart(4)} of ${String(s.most).padEnd(2)}  ${s.label.padEnd(33)}${s.count.toLocaleString('en-US').padStart(6)}   ${example(s)}`);
    if (all) for (const t of s.top.slice(1, 30)) out.push(' '.repeat(54) + example({ ...s, top: [t] }));
  }
  if (bad.length) out.push('', ...bad.slice(0, 3).map((s) => '  ' + roast(s)));
  else out.push('  Nothing. Not a damn thing. Did a human write this?');
  if (bad.some((s) => s.id === 'secrets') && !bad.slice(0, 3).some((s) => s.id === 'secrets')) out.push('  ' + roast(bad.find((s) => s.id === 'secrets')));
  if (bad.some((s) => s.dynamic)) out.push('', '  Some files here are loaded by a computed name, so check "nobody uses" by hand before you believe it.');
  out.push('', '  The score counts mess you can see in the text. It does not know if the app works.', '');
  return out.join('\n');
}
