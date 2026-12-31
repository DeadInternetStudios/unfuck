import fs from 'node:fs';
import path from 'node:path';
import { openBrowser, pixelsMoved } from './browser.mjs';
import { countMasks, mask } from './compare.mjs';
import { checkSpec, MOVED, runFlows, shotFile, stepKind } from './flows.mjs';
import { FLOWS, hash, stateDir } from './git.mjs';
import { Oops } from './words.mjs';

export function readSpec(root) {
  const file = path.join(root, FLOWS);
  if (!fs.existsSync(file)) throw new Oops(`There is no ${FLOWS}. Run "unfuck init" for a starter.`);
  const text = fs.readFileSync(file, 'utf8');
  let spec;
  try { spec = JSON.parse(text); } catch (error) { throw new Oops(`${FLOWS} is not valid JSON: ${error.message}`); }
  return { spec: checkSpec(spec), flowsHash: hash(text) };
}

// Record the ORIGINAL code twice. What differs between the two runs changes by itself, so later only its type is compared.
export async function record(root, commit) {
  const { spec, flowsHash } = readSpec(root);
  const wantsPage = spec.flows.some((f) => f.steps.some((s) => stepKind(s) === 'page'));
  const browser = wantsPage ? await openBrowser(root) : null;
  const dir = stateDir(root);
  try {
    const one = await runFlows(root, spec, { commit, browser, strict: true });
    const two = await runFlows(root, spec, { commit, browser, strict: true });
    fs.rmSync(path.join(dir, 'shots'), { recursive: true, force: true });
    fs.mkdirSync(path.join(dir, 'shots'), { recursive: true });
    const flows = [];
    let restless = 0;
    for (const [f, flow] of one.flows.entries()) {
      const steps = [];
      for (const [s, step] of flow.steps.entries()) {
        const other = two.flows[f].steps[s];
        const result = mask(step.result, other.result);
        restless += countMasks(result);
        const looks = Boolean(step.shot && other.shot && await pixelsMoved(browser, step.shot, other.shot) <= MOVED);
        if (step.shot && !looks) restless++;
        if (looks) fs.writeFileSync(shotFile(dir, f, s), step.shot);
        steps.push({ name: step.name, result, looks });
      }
      flows.push({ name: flow.name, steps });
    }
    const text = JSON.stringify({ commit, flows, restless }, null, 1);
    fs.writeFileSync(path.join(dir, 'baseline.json'), text);
    return { spec, flowsHash, baselineHash: hash(text), restless, flows: flows.length, steps: flows.reduce((n, f) => n + f.steps.length, 0), names: flows.map((f) => f.name) };
  } finally { await browser?.close().catch(() => {}); }
}
