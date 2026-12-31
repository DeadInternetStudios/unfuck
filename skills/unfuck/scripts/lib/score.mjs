import fs from 'node:fs';
import path from 'node:path';
import { card } from './card.mjs';
import { scoreText } from './roast.mjs';
import { scan } from './scan.mjs';
import { Oops, print } from './words.mjs';

export const OPTIONS = { all: { type: 'boolean' }, json: { type: 'boolean' }, card: { type: 'string' }, boss: { type: 'boolean' } };

export function runScore(target, values) {
  const folder = path.resolve(target ?? '.');
  if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) throw new Oops(`There is no folder at ${folder}`);
  const result = scan(folder);
  if (values.json) process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  else print(scoreText(result, { all: values.all }));
  if (!values.card) return;
  fs.writeFileSync(values.card, card({ before: result.score, signals: result.signals }));
  if (!values.json) print(`Drew it in ${values.card}`);
}
