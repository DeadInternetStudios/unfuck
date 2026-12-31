// Every line the tool prints goes through say(), so boss mode has one switch.
let boss = process.env.UNFUCK_BOSS === '1';
export const setBoss = (on) => { boss = on; };

const CLEAN = [
  [/\bgives? a fuck\b/gi, 'cares'],
  [/\bclusterfuck\b/gi, 'tangle'],
  [/\bfuck[- ]ups?\b/gi, 'mistake'],
  [/\bfucked up\b/gi, 'broke'],
  [/\bfucked beyond all recognition\b/gi, 'tangled beyond all recognition'],
  [/\bunfucked\b/gi, 'untangled'],
  [/\bunfucking\b/gi, 'untangling'],
  [/\bfuckedness\b/gi, 'tangledness'],
  [/\bfucked\b/gi, 'tangled'],
  [/\bfucking\b/gi, 'very'],
  [/\bfucks\b/gi, 'breaks'],
  [/\bfuck all\b/gi, 'nothing'],
  [/\bfucker\b/gi, 'thing'],
  [/\bfuck\b/gi, 'heck'],
  [/\bbullshit\b/gi, 'nonsense'],
  [/\bshitshow\b/gi, 'muddle'],
  [/\bshitty\b/gi, 'poor'],
  [/\bshit\b/gi, 'stuff'],
  [/\bhalf-assed\b/gi, 'half-done'],
  [/\bdamn\b/gi, 'very'],
  [/\bhell\b/gi, 'heck'],
];

const matchCase = (from, to) => {
  if (from === from.toUpperCase()) return to.toUpperCase();
  return from[0] === from[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to;
};

export function clean(text) {
  return CLEAN.reduce((out, [pattern, word]) => out.replace(pattern, (hit) => matchCase(hit, word)), text);
}
export const say = (text) => (boss ? clean(text) : text);
export const print = (text = '') => process.stdout.write(say(text) + '\n');

// A problem the person can act on. Everything else is a bug in unfuck and keeps its stack trace.
export class Oops extends Error {}
export class WontReplay extends Oops {}

export const plural = (n, one, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

export const LEVELS = [
  [10, 'Suspiciously clean'],
  [25, 'Slightly fucked'],
  [45, 'Moderately fucked'],
  [65, 'Properly fucked'],
  [85, 'Catastrophically fucked'],
  [101, 'Fucked beyond all recognition'],
];
export const level = (score) => LEVELS.find(([under]) => score < under)[1];
