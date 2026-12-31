// The run itself: start, step, report, bail. One change at a time, and a change that breaks something does not stay.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WontStart } from './app.mjs';
import { card } from './card.mjs';
import { TEST } from './files.mjs';
import { check } from './flows.mjs';
import { branchOf, changes, checkSeal, FLOWS, git, headOf, ignoreHash, needState, readState, stateDir, writeState } from './git.mjs';
import { IGNORE, leftOutText } from './ignore.mjs';
import { record } from './record.mjs';
import { sabotage } from './sabotage.mjs';
import { scan } from './scan.mjs';
import { level, Oops, plural, print, say } from './words.mjs';

const LOCKS = ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock'];
const NOT_CODE = /^\.unfuck(\/|ignore$)|(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|poetry\.lock|uv\.lock)$/;
const tidy = (text) => text.replace(/\s+/g, ' ').trim();

const STARTER = {
  app: { start: 'npm start', url: 'http://127.0.0.1:{port}', ready: '/', env: {}, setup: [], copy: [] },
  flows: [
    { name: 'Open the front page', steps: [{ visit: '/' }] },
    { name: 'Log in and see my stuff', steps: [{ http: 'POST /api/login', json: { email: 'a@example.com', password: 'secret' }, save: { token: 'body.token' } }, { http: 'GET /api/me', headers: { authorization: 'Bearer {token}' } }] },
    { name: 'The project tests still end the same way', steps: [{ run: 'npm test', compare: 'exit' }] },
  ],
};

export function init(root) {
  const file = path.join(root, FLOWS);
  if (fs.existsSync(file)) throw new Oops(`${FLOWS} is already here. I am not about to overwrite your shit.`);
  let scripts = {};
  try { scripts = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).scripts ?? {}; } catch { /* not a Node project */ }
  const spec = structuredClone(STARTER);
  if (!scripts.start && scripts.dev) spec.app.start = 'npm run dev';
  if (!scripts.test || /no test specified/.test(scripts.test)) spec.flows.pop();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(spec, null, 2) + '\n');
  print(`Wrote ${FLOWS}. It is a starter and it is wrong on purpose: replace the flows with what people really do in this app.`);
}

const keptSteps = (state) => state.steps.filter((s) => s.kept);
const outside = (list) => list.filter((entry) => !/^\.unfuck(\/|ignore$)/.test(entry.slice(3)));

export async function start(root) {
  const old = readState(root);
  if (old && branchOf(root) === old.branch) throw new Oops(`A run is already going on ${old.branch}. Carry on with "unfuck step", or get out with "unfuck bail".`);
  const base = headOf(root);
  const dirty = outside(changes(root));
  if (dirty.length) throw new Oops(`You have ${plural(dirty.length, 'unsaved change')}. Commit or stash first, because a failed step gets thrown away and I refuse to throw away YOUR work:\n${dirty.slice(0, 8).map((d) => '  ' + d.slice(3)).join('\n')}`);
  print('Recording how it works today, twice, bugs and all...');
  const done = await record(root, base);
  const from = branchOf(root);
  const day = new Date().toISOString().slice(0, 10);
  let branch = 'unfuck/' + day;
  for (let n = 2; git(root, ['branch', '--list', branch]).trim(); n++) branch = `unfuck/${day}-${n}`;
  git(root, ['switch', '-c', branch]);
  const before = scan(root);
  writeState(root, { version: 1, base, from, branch, startedAt: new Date().toISOString(), before: { score: before.score, lines: before.lines, files: before.files }, flowsHash: done.flowsHash, baselineHash: done.baselineHash, ignoreHash: ignoreHash(root), names: done.names, recorded: done.spec, flows: done.flows, flowSteps: done.steps, restless: done.restless, dropped: [], steps: [], notes: [], unchecked: [], excused: [], sabotage: null });
  if (changes(root).some((entry) => entry.slice(3) === IGNORE)) git(root, ['add', '-A', '--', IGNORE]);
  commitFlows(root, 'unfuck: write down how it works today');
  print(`Recorded ${plural(done.flows, 'flow')}, ${plural(done.steps, 'step')}. ${done.restless ? plural(done.restless, 'value changes', 'values change') + ' on every run, so only the type is compared.' : 'Every value holds still between runs.'}`);
  if (before.leftOut.length) print(leftOutText(before.leftOut).join('\n').trimEnd());
  print(`Score before: ${before.score}/100, ${level(before.score).toLowerCase()}. You are on ${branch}; ${from || 'your old commit'} is untouched.`);
  print('Next: "unfuck sabotage", to find out if these flows would notice a broken app.');
}

function commitFlows(root, message) {
  git(root, ['add', '--', FLOWS]);
  if (git(root, ['diff', '--cached', '--name-only']).trim()) git(root, ['commit', '-m', message]);
}

export async function rerecord(root, { drop = false } = {}) {
  const state = needState(root);
  if (outside(changes(root)).length) throw new Oops('There is a change waiting. Finish it with "unfuck step" first, so the recording and the cleanup stay apart.');
  const names = JSON.parse(fs.readFileSync(path.join(root, FLOWS), 'utf8')).flows?.map((f) => f.name) ?? [];
  const gone = state.names.filter((n) => !names.includes(n));
  if (gone.length && !drop) throw new Oops(`These flows vanished: ${gone.join(', ')}. Dropping a flow because it is in the way is cheating. If it was wrong from the start, use --drop and the report will say so.`);
  print('Recording the ORIGINAL code again, not the cleaned one...');
  const done = await record(root, state.base);
  // Flows that only grew still catch what they caught, so "sabotage --missed" can carry on from the last result.
  const grew = JSON.stringify(state.recorded.app) === JSON.stringify(done.spec.app) && state.recorded.flows.every((old) => {
    const now = done.spec.flows.find((f) => f.name === old.name);
    return now && JSON.stringify(now.steps.slice(0, old.steps.length)) === JSON.stringify(old.steps);
  });
  Object.assign(state, { flowsHash: done.flowsHash, baselineHash: done.baselineHash, names: done.names, recorded: done.spec, flows: done.flows, flowSteps: done.steps, restless: done.restless, sabotage: grew ? state.sabotage : null, dropped: [...state.dropped, ...gone] });
  writeState(root, state);
  commitFlows(root, 'unfuck: record more of how it works');
  print(`Recorded ${plural(done.flows, 'flow')}, ${plural(done.steps, 'step')}.${state.sabotage?.missed.length ? ' Now "unfuck sabotage --missed" replants only the bugs that got away.' : ''}`);
  if (keptSteps(state).length && (await runCheck(root)).length) throw new Oops('The new flows caught something an EARLIER step broke. Find it in "git log", revert it with "git revert <commit>", and run "unfuck check" again.');
}

function problemText(problems) {
  return problems.slice(0, 8).map((p) => `  ${p.flow} > ${p.step}\n${p.found.slice(0, 5).map((d) => `    ${d.where || 'answer'}\n      was  ${d.was}\n      now  ${d.now}`).join('\n')}${p.found.length > 5 ? `\n    and ${p.found.length - 5} more` : ''}`).join('\n') + (problems.length > 8 ? `\n  and ${plural(problems.length - 8, 'more step')}` : '');
}

export async function runCheck(root) {
  const state = needState(root);
  const { spec, baseline } = checkSeal(root, state);
  let problems;
  try { problems = await check(root, spec, baseline, stateDir(root)); } catch (error) {
    if (!(error instanceof WontStart)) throw error;
    problems = [{ flow: 'Start the app', step: spec.app.start ?? 'setup', found: [{ where: '', was: 'it started', now: error.message }] }];
  }
  if (problems.length) print(`${plural(problems.length, 'step')} changed:\n${problemText(problems)}`);
  else print(`Same as before: ${plural(state.flows, 'flow')}, ${plural(state.flowSteps, 'step')}.`);
  return problems;
}

// A package taken out of package.json still sits in node_modules, so the replay would pass and the next clean install would not.
function ghostPackages(root) {
  let was;
  let now;
  try { was = JSON.parse(git(root, ['show', 'HEAD:package.json'])); now = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')); } catch { return []; }
  const list = (pkg) => Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  const lock = LOCKS.map((f) => path.join(root, f)).find((f) => fs.existsSync(f));
  const text = lock ? fs.readFileSync(lock, 'utf8') : '';
  return list(was).filter((name) => !list(now).includes(name) && fs.existsSync(path.join(root, 'node_modules', name)) && !(text.includes(`node_modules/${name}"`) || (!lock?.endsWith('package-lock.json') && text.includes(name))));
}

export async function step(root, message) {
  const state = needState(root);
  if (!tidy(message ?? '')) throw new Oops('Say what you did: unfuck step "kill the three dead login forms"');
  const todo = changes(root);
  if (!todo.length) throw new Oops('Nothing changed. Do something first.');
  checkSeal(root, state);
  const ghosts = ghostPackages(root);
  if (ghosts.length) throw new Oops(`${ghosts.join(', ')} left package.json and still sits in node_modules, so this check would be bullshit. Run your package manager's install first, then step again.`);
  const began = Date.now();
  const problems = await runCheck(root);
  const entry = { n: state.steps.length + 1, message: tidy(message), kept: !problems.length, seconds: Math.round((Date.now() - began) / 1000) };
  git(root, ['add', '-A']);
  if (problems.length) {
    const dir = path.join(stateDir(root), 'rejected');
    fs.mkdirSync(dir, { recursive: true });
    const patch = path.join(dir, String(entry.n).padStart(3, '0') + '.patch');
    const deps = git(root, ['diff', '--cached', '--name-only']).split('\n').some((f) => /(^|\/)package\.json$/.test(f));
    fs.writeFileSync(patch, git(root, ['diff', '--cached', '--binary', 'HEAD']));
    git(root, ['reset', '--hard', 'HEAD']);
    entry.why = `${problems[0].flow} > ${problems[0].step}`;
    state.steps.push(entry);
    writeState(root, state);
    print(`\nThat fucked it up, so it is gone. Step ${entry.n} was thrown out: ${entry.message}`);
    print(`The code is back to the last good step. The rejected change is in ${patch}`);
    if (deps) print('Packages changed too: run your install again to get node_modules back in line.');
    return false;
  }
  const words = say('unfuck: ' + entry.message);
  try { git(root, ['commit', '-m', words]); } catch (error) {
    git(root, ['reset']);
    throw new Oops(`The app still works, but git refused the commit, probably a hook. Nothing was thrown away:\n${(error.stderr || error.stdout || error.message).trim().slice(-1500)}`);
  }
  entry.commit = headOf(root);
  state.steps.push(entry);
  writeState(root, state);
  const now = scan(root);
  print(`Kept step ${entry.n}: ${entry.message}. Score ${state.before.score} -> ${now.score}, ${plural(now.lines, 'line')} left.`);
  return true;
}

export async function runSabotage(root, { max, missed }) {
  const state = needState(root);
  const { spec, baseline } = checkSeal(root, state);
  const last = state.sabotage;
  if (missed && !last?.missed.length) throw new Oops(last ? 'Nothing got away last time. Run "unfuck sabotage" with a higher --max if you want more.' : 'There is no sabotage to pick up from. Run "unfuck sabotage" first.');
  const goal = missed ? last.missed.length : max;
  print(missed ? `Replanting ${plural(goal, 'bug')} that got away...` : `Breaking the app on purpose, up to ${goal} times, in throwaway copies...`);
  const tell = (bug, { is, flow }, n) => print(`  [${n}/${goal}] ${(is === 'missed' ? 'MISSED' : is).padEnd(7)} ${bug.file}:${bug.line} ${bug.what}${is === 'caught' ? `  (by "${flow}")` : is === 'missed' ? `\n            ${bug.before}\n         -> ${bug.after}` : ''}`);
  const now = await sabotage(root, spec, baseline, stateDir(root), { commit: state.base, max, only: missed ? last.missed : null, excused: state.excused, jobs: Math.max(1, Math.min(4, Math.floor(os.availableParallelism() / 2))), tell });
  const result = { caught: now.caught + (missed ? last.caught : 0), missed: now.missed, crashed: now.crashed + (missed ? last.crashed : 0) };
  result.total = result.caught + result.missed.length;
  // This can take minutes. Whatever was noted in the meantime stays.
  writeState(root, { ...readState(root), sabotage: result });
  if (!result.total) { print('Found nothing to break here, so this says nothing about your flows.'); return; }
  print(`\nThe flows caught ${result.caught} of ${result.total} planted bugs.${result.crashed ? ` ${plural(result.crashed, 'more bug')} stopped the app from starting; too easy, not counted.` : ''}${now.excused ? ` ${plural(now.excused, 'more bug')} sat in places you excused; the report says so.` : ''}`);
  if (result.missed.length) print('A bug that got past them now would get past them later. Add a flow for each one a user can reach, "unfuck record", then "unfuck sabotage --missed".\nTruly out of reach? unfuck excuse "file:line" "why nobody can get there"');
}

export function excuse(root, place, reason) {
  const state = needState(root);
  const known = (state.sabotage?.missed ?? []).filter((m) => `${m.file}:${m.line}` === place);
  if (!known.length) throw new Oops(`No missed bug at "${place ?? ''}". Copy the file:line from a MISSED line.`);
  if (tidy(reason ?? '').length < 10) throw new Oops('Say why no user can get there. "Because" is not a reason, and the report prints it.');
  state.excused.push({ place, reason: tidy(reason) });
  state.sabotage.missed = state.sabotage.missed.filter((m) => !known.includes(m));
  state.sabotage.total = state.sabotage.caught + state.sabotage.missed.length;
  writeState(root, state);
  print(`Excused ${place}. The report will print your reason. Caught ${state.sabotage.caught} of ${state.sabotage.total} now.`);
}

export function note(root, text, unchecked) {
  const state = needState(root);
  if (!tidy(text ?? '')) throw new Oops('Write something: unfuck note "the discount is applied twice"');
  state[unchecked ? 'unchecked' : 'notes'].push(tidy(text));
  writeState(root, state);
  print('Noted. It goes in the report.');
}

// One line per file. Twenty lines of file:line is a list nobody reads.
function gotAway(missed) {
  const files = Map.groupBy(missed, (m) => m.file);
  return [...files].map(([file, list]) => `${file}: ${plural(list.length, 'planted bug')} went unnoticed, on line ${[...new Set(list.map((m) => m.line))].sort((a, b) => a - b).join(', ')}`);
}

export async function report(root) {
  const state = needState(root);
  const waiting = outside(changes(root));
  if (waiting.length) throw new Oops('There is a change nobody checked. Run "unfuck step" or throw it away, then ask for the report.');
  if ((await runCheck(root)).length) throw new Oops('The app does not behave like it did. No receipt for that shit. Fix it or revert it first.');
  const now = scan(root);
  const files = git(root, ['diff', '--numstat', '--no-renames', '-z', state.base, 'HEAD']).split('\0').filter(Boolean).map((l) => l.split('\t')).filter(([, , f]) => !NOT_CODE.test(f));
  const added = files.reduce((n, [a]) => n + (Number(a) || 0), 0);
  const removed = files.reduce((n, [, d]) => n + (Number(d) || 0), 0);
  const goneFiles = git(root, ['diff', '--diff-filter=D', '--name-only', '--no-renames', '-z', state.base, 'HEAD']).split('\0').filter(Boolean);
  const goneTests = goneFiles.filter((f) => TEST.test(f));
  const kept = keptSteps(state);
  const outsideSteps = git(root, ['rev-list', state.base + '..HEAD']).split('\n').filter((c) => c && !kept.some((k) => k.commit === c)).length - git(root, ['log', '--format=%s', state.base + '..HEAD', '--', FLOWS, IGNORE]).split('\n').filter(Boolean).length;
  const s = state.sabotage;
  const gaps = [
    'Whether the app was right before. Old bugs were recorded and kept, on purpose',
    ...now.leftOut.map((e) => `${e.path}, left out of the score and the cleanup. The reason: ${e.reason}`),
    ...state.unchecked,
    ...(!s ? ['How good these flows are. Nobody ran "unfuck sabotage"'] : gotAway(s.missed)),
    ...state.excused.map((e) => `${e.place}, where a planted bug went unnoticed. The excuse: ${e.reason}`),
    ...(state.restless ? [`${plural(state.restless, 'value that changes', 'values that change')} on every run. Only the type was compared`] : []),
    ...(state.dropped.length ? [`Flows dropped along the way: ${state.dropped.join(', ')}`] : []),
    ...(goneTests.length ? [`${plural(goneTests.length, 'test file')} got deleted: ${goneTests.slice(0, 5).join(', ')}`] : []),
    ...(outsideSteps > 0 ? [`${plural(outsideSteps, 'commit')} on this branch did not go through "unfuck step"`] : []),
    'Speed, what the app writes to its log, and anything that talks to a live service',
  ];
  const list = (items) => items.map((i) => `- ${i}`).join('\n');
  const thrown = state.steps.filter((x) => !x.kept);
  const text = say(`# Unfucked

**${state.before.score} -> ${now.score}** out of 100. From "${level(state.before.score).toLowerCase()}" to "${level(now.score).toLowerCase()}".

| | Before | After |
|---|---|---|
| Fuckedness | ${state.before.score} | ${now.score} |
| Lines of code | ${state.before.lines.toLocaleString('en-US')} | ${now.lines.toLocaleString('en-US')} |
| Code files | ${state.before.files} | ${now.files} |

${plural(removed, 'line')} out, ${added.toLocaleString('en-US')} in. ${plural(state.flows, 'flow')} (${plural(state.flowSteps, 'step')}) work the same as before.${s?.total ? ` Those flows caught ${s.caught} of ${s.total} bugs planted on purpose.` : ''}

## What changed

${list(kept.map((k) => k.message)) || '- Fuck all'}

${thrown.length ? `## Tried, broke something, thrown out\n\n${list(thrown.map((k) => `${k.message} (${k.why})`))}\n\n` : ''}${state.notes.length ? `## Found and left alone\n\nThese look wrong. Fixing them changes what the app does, so that is your call.\n\n${list(state.notes)}\n\n` : ''}## Not checked

${list(gaps)}

## Take it or leave it

The \`.unfuck\` folder comes along with a merge. Keep it and the next cleanup starts with these flows, or delete it.

Keep it: \`git switch ${state.from || state.base} && git merge ${state.branch}\`
Bin it: \`git switch ${state.from || state.base} && git branch -D ${state.branch}\`
`);
  const dir = path.join(root, '.unfuck');
  fs.writeFileSync(path.join(dir, 'REPORT.md'), text);
  fs.writeFileSync(path.join(dir, 'card.svg'), card({ before: state.before.score, after: now.score, removed: state.before.lines - now.lines, flows: state.flows, sabotage: s?.total ? s : null }));
  git(root, ['add', '--', '.unfuck/REPORT.md', '.unfuck/card.svg']);
  if (git(root, ['diff', '--cached', '--name-only']).trim()) git(root, ['commit', '-m', say('unfuck: the receipt')]);
  print('\n' + text);
  print('Saved to .unfuck/REPORT.md, with a picture to show off in .unfuck/card.svg');
}

export function bail(root) {
  const state = needState(root);
  if (outside(changes(root)).length) throw new Oops('There is an unfinished change here. Commit it or throw it away, then bail.');
  git(root, ['switch', state.from || state.base]);
  fs.rmSync(path.join(stateDir(root), 'state.json'));
  print(`Out. You are back on ${state.from || state.base}, exactly as it was. The work is still on ${state.branch} if you change your mind.`);
}

export function status(root) {
  const state = needState(root);
  const now = scan(root);
  const s = state.sabotage;
  print(`${state.branch}: score ${state.before.score} -> ${now.score}, lines ${state.before.lines} -> ${now.lines}\nFlows: ${state.flows} (${state.flowSteps} steps). Sabotage: ${s ? `caught ${s.caught} of ${s.total}` : 'not run'}\nSteps: ${keptSteps(state).length} kept, ${state.steps.length - keptSteps(state).length} thrown out`);
}
