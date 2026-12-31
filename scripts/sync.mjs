// One source for everything that has to match: the version in every manifest, and the scoring files both skills carry.
// node scripts/sync.mjs writes, --check only looks and fails on a difference.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const check = process.argv.includes('--check');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const { version, description } = JSON.parse(read('package.json'));
const wrong = [];

function put(file, text) {
  const full = path.join(root, file);
  if (fs.existsSync(full) && read(file) === text) return;
  wrong.push(file);
  if (check) return;
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
}

for (const name of ['card', 'card-art', 'files', 'ignore', 'roast', 'scan', 'score', 'words']) put(`skills/how-fucked/scripts/lib/${name}.mjs`, read(`skills/unfuck/scripts/lib/${name}.mjs`));
for (const skill of ['unfuck', 'how-fucked']) put(`skills/${skill}/SKILL.md`, read(`skills/${skill}/SKILL.md`).replace(/^ {2}version: ".*"$/m, `  version: "${version}"`));
put('skills/unfuck/scripts/unfuck.mjs', read('skills/unfuck/scripts/unfuck.mjs').replace(/^const VERSION = '.*';$/m, `const VERSION = '${version}';`));

const author = { name: 'DeadInternetStudios', url: 'https://github.com/DeadInternetStudios' };
const home = 'https://github.com/DeadInternetStudios/unfuck';
const json = (data) => JSON.stringify(data, null, 2) + '\n';
const plugin = { name: 'unfuck', version, description, author, homepage: home, repository: home, license: 'MIT', keywords: ['refactoring', 'technical-debt', 'vibe-coding', 'dead-code', 'regression-testing'] };
put('.claude-plugin/plugin.json', json(plugin));
put('.codex-plugin/plugin.json', json({ ...plugin, skills: './skills' }));
put('.cursor-plugin/plugin.json', json({ ...plugin, skills: './skills' }));
put('.claude-plugin/marketplace.json', json({ name: 'unfuck', description: 'Marketplace for the unfuck plugin.', owner: author, plugins: [{ name: 'unfuck', source: './', version, description, license: 'MIT' }] }));

if (wrong.length) console.log((check ? 'Out of date, run "npm run sync": ' : 'Wrote ') + wrong.join(', '));
if (check && wrong.length) process.exitCode = 1;
