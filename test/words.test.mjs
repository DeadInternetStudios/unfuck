import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { clean } from '../skills/unfuck/scripts/lib/words.mjs';
import { ROOT } from './helpers.mjs';

test('boss mode leaves no swearing in anything the tool can say', () => {
  const dir = path.join(ROOT, 'skills/unfuck/scripts');
  for (const file of ['unfuck.mjs', ...fs.readdirSync(path.join(dir, 'lib')).filter((f) => f !== 'words.mjs').map((f) => 'lib/' + f)]) {
    // "unfuck" stays: it is the name of the command.
    const left = clean(fs.readFileSync(path.join(dir, file), 'utf8')).replace(/unfuck/gi, '').match(/\w*(fuck|shit|bitch|asshole|bastard)\w*/gi);
    assert.equal(left, null, file);
  }
  assert.equal(clean('Properly fucked. FUCKED. Unfucked.'), 'Properly tangled. TANGLED. Untangled.');
});

test('the swearing is about the code and never about the person', () => {
  const roast = fs.readFileSync(path.join(ROOT, 'skills/unfuck/scripts/lib/roast.mjs'), 'utf8');
  assert.doesNotMatch(roast, /\byou('re| are)? (an? )?(\w+ )?(idiot|moron|stupid|shithead|asshole|dumb)/i);
});

test('every copy and every version is in line', () => {
  execFileSync(process.execPath, [path.join(ROOT, 'scripts/sync.mjs'), '--check'], { stdio: 'pipe' });
});

test('every command and file a skill names exists', () => {
  const help = fs.readFileSync(path.join(ROOT, 'skills/unfuck/scripts/unfuck.mjs'), 'utf8');
  for (const file of ['skills/unfuck/SKILL.md', 'README.md']) {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const [, name] of text.matchAll(/`unfuck ([a-z]+)/g)) assert.match(help, new RegExp(`^ {2}unfuck ${name}\\b`, 'm'), `${file} names ${name}`);
    for (const [, link] of text.matchAll(/\]\((?!https?:|#)([^)#]+)/g)) assert.ok(fs.existsSync(path.join(ROOT, path.dirname(file), link)), `${file} links to ${link}`);
  }
});
