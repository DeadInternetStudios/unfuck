import js from '@eslint/js';

const names = (list) => Object.fromEntries(list.split(' ').map((name) => [name, 'readonly']));
const node = names('process console Buffer URL URLSearchParams setTimeout clearTimeout fetch AbortSignal structuredClone');

export default [
  // The shitshow is a mess on purpose.
  { ignores: ['examples/**'] },
  js.configs.recommended,
  { files: ['**/*.mjs'], languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: node }, rules: { 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }] } },
  // Part of this file runs inside the page.
  { files: ['skills/unfuck/scripts/lib/browser.mjs'], languageOptions: { globals: names('document Image') } },
];
