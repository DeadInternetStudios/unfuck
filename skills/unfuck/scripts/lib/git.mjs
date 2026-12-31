import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { IGNORE } from './ignore.mjs';
import { Oops } from './words.mjs';

export const git = (root, args, options = {}) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'], ...options });
export const hash = (data) => crypto.createHash('sha256').update(data).digest('hex');

export function findRoot(cwd) {
  try { return path.resolve(git(cwd, ['rev-parse', '--show-toplevel']).trim()); } catch {
    throw new Oops('There is no git here, so there is no way back if this goes wrong. Run these two first, then try again:\n  git init\n  git add -A && git commit -m "before the unfucking"');
  }
}

// State lives inside .git: outside the files being cleaned, so no edit, revert or commit touches it.
export const stateDir = (root) => path.resolve(root, git(root, ['rev-parse', '--git-path', 'unfuck']).trim());
export const FLOWS = '.unfuck/flows.json';

export const ignoreHash = (root) => { const file = path.join(root, IGNORE); return fs.existsSync(file) ? hash(fs.readFileSync(file)) : null; };

export function readState(root) {
  const file = path.join(stateDir(root), 'state.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}
export function writeState(root, state) {
  const dir = stateDir(root);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'state.json');
  fs.writeFileSync(file + '.tmp', JSON.stringify(state, null, 2));
  fs.renameSync(file + '.tmp', file);
}
export const branchOf = (root) => git(root, ['branch', '--show-current']).trim();
export const headOf = (root) => {
  try { return git(root, ['rev-parse', 'HEAD']).trim(); } catch { throw new Oops('This repo has no commits yet, so there is nothing to go back to. Commit once, then try again.'); }
};
export const changes = (root) => git(root, ['status', '--porcelain', '-z', '--untracked-files=all']).split('\0').filter(Boolean);

// The flows and the recording may not change under a run. This catches a lazy cheat, not a determined one: see SECURITY.md.
export function checkSeal(root, state) {
  const flows = path.join(root, FLOWS);
  const base = path.join(stateDir(root), 'baseline.json');
  if (!fs.existsSync(flows) || hash(fs.readFileSync(flows)) !== state.flowsHash) {
    throw new Oops(`${FLOWS} changed after it was recorded. Nice try. Run "unfuck record" to record the new flows against the ORIGINAL code.`);
  }
  if (!fs.existsSync(base) || hash(fs.readFileSync(base)) !== state.baselineHash) throw new Oops('The recording was edited. Run "unfuck record" to make an honest one.');
  if (ignoreHash(root) !== state.ignoreHash) throw new Oops(`${IGNORE} changed in the middle of a run, so before and after would not count the same things. Put it back with "git checkout -- ${IGNORE}", or "unfuck bail" and start again.`);
  return { spec: JSON.parse(fs.readFileSync(flows, 'utf8')), baseline: JSON.parse(fs.readFileSync(base, 'utf8')) };
}
export function needState(root) {
  const state = readState(root);
  if (!state) throw new Oops('Nothing is recorded yet. Write .unfuck/flows.json ("unfuck init" makes a starter), then run "unfuck start".');
  if (branchOf(root) !== state.branch) throw new Oops(`This run lives on the branch ${state.branch} and you are on ${branchOf(root) || 'no branch'}. Run: git switch ${state.branch}`);
  return state;
}
