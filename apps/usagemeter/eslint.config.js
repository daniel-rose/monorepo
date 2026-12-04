import {
  arrowFunctionRestrictions,
  baseConfig,
  defaultExportConfig,
} from '@daniel-rose/eslint-config'

// The mod is typed against the declarations Claude Code writes beside a
// loaded mod (`claude-code`), which this repository and CI do not have: it
// is linted without type information, and type-checked by `claude plugin
// validate` / `claude plugin test` (pnpm mods:check).
const typescriptPlugin = baseConfig.find(
  config => config.plugins?.['@typescript-eslint'] !== undefined
).plugins['@typescript-eslint']

// The mod's JSX compiles against Claude Code's `h`, not React: its .tsx files
// get the rules of the .ts files, not the React config's.
const tsxConfig = baseConfig
  .filter(config => config.files?.length === 1 && config.files[0] === '**/*.ts')
  .map(config => ({ ...config, files: ['**/*.tsx'] }))

export default [
  ...baseConfig,
  ...tsxConfig,
  ...defaultExportConfig,
  {
    // The engine loads the hooks module's named export `register`.
    files: ['mod/hooks/register.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...arrowFunctionRestrictions] },
  },
  {
    ...typescriptPlugin.configs['flat/disable-type-checked'],
    files: ['mod/**/*.ts', 'mod/**/*.tsx'],
  },
  { ignores: ['mod/.claude-plugin/types'] },
]
