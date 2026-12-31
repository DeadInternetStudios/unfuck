// Every flow runs in a throwaway copy, so a signup, a delete or a planted bug never reaches the real project folder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { projectFiles } from './files.mjs';
import { git } from './git.mjs';
import { Oops } from './words.mjs';

const DEPS = ['node_modules', '.venv', 'venv', 'vendor'];

export async function makeCopy(root, app = {}, commit = null) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'unfuck-')));
  try {
    if (commit) {
      const env = { ...process.env, GIT_INDEX_FILE: path.join(dir, '.unfuck-index') };
      git(root, ['read-tree', commit], { env });
      git(root, ['checkout-index', '-a', '-f', '--prefix=' + dir.split(path.sep).join('/') + '/'], { env });
      fs.rmSync(env.GIT_INDEX_FILE, { force: true });
    } else {
      for (const file of projectFiles(root)) copyOne(root, dir, file);
    }
    for (const file of app.copy ?? []) {
      const from = path.resolve(root, file);
      if (path.relative(root, from).startsWith('..')) throw new Oops(`"copy" may only name files inside the project, not ${file}`);
      if (!fs.existsSync(from)) throw new Oops(`flows.json says to copy ${file} and it does not exist`);
      fs.cpSync(from, path.join(dir, file), { recursive: true, verbatimSymlinks: true });
    }
    linkPackages(root, dir, app.deps);
    return { dir, remove: () => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }) };
  } catch (error) { fs.rmSync(dir, { recursive: true, force: true }); throw error; }
}

function copyOne(root, dir, file) {
  const from = path.join(root, file);
  const to = path.join(dir, file);
  const info = fs.lstatSync(from);
  if (info.isDirectory()) return; // a submodule
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (info.isSymbolicLink()) fs.symlinkSync(fs.readlinkSync(from), to);
  else fs.copyFileSync(from, to, fs.constants.COPYFILE_FICLONE);
}

// Installed packages are linked, which is instant. A workspace is copied instead: its links point back at the project's own source.
function linkPackages(root, dir, mode) {
  let workspace = fs.existsSync(path.join(root, 'pnpm-workspace.yaml'));
  try { workspace ||= Boolean(JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).workspaces); } catch { /* no package.json, or a broken one the app will complain about */ }
  const copy = mode ? mode === 'copy' : workspace;
  const homes = new Set(['']);
  for (const file of projectFiles(dir)) if (/(^|\/)(package\.json|pyproject\.toml|requirements\.txt|composer\.json)$/.test(file)) homes.add(path.dirname(file) === '.' ? '' : path.dirname(file));
  for (const home of homes) for (const name of DEPS) {
    const from = path.join(root, home, name);
    const to = path.join(dir, home, name);
    if (!fs.existsSync(from) || fs.existsSync(to)) continue;
    if (copy) fs.cpSync(from, to, { recursive: true, verbatimSymlinks: true, mode: fs.constants.COPYFILE_FICLONE });
    else fs.symlinkSync(fs.realpathSync(from), to, process.platform === 'win32' ? 'junction' : 'dir');
  }
}
