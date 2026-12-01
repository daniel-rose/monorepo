import { baseConfig, defaultExportConfig } from '@daniel-rose/eslint-config'

// The hooks module, the contract and the engine tests are typed against the
// declarations Claude Code writes beside a loaded mod (`claude-code`), which
// this repository and CI do not have: they are linted without type
// information, and type-checked by `claude plugin validate` / `claude plugin
// test` locally. The pure modules under mod/hooks (.ts) are in tsconfig.json
// and keep the typed rules.
const typescriptPlugin = baseConfig.find(
  config => config.plugins?.['@typescript-eslint'] !== undefined
).plugins['@typescript-eslint']

const typescriptParser = baseConfig.find(
  config => config.languageOptions?.parser !== undefined
).languageOptions.parser

const engineTyped = ['mod/hooks/**/*.tsx', 'mod/tests/**', 'mod/types/**']

// The release plugin is TypeScript as an ES module (.mts): it gets every
// rule a .ts file gets.
const withMts = config =>
  config.files?.includes('**/*.ts')
    ? { ...config, files: [...config.files, '**/*.mts'] }
    : config

export default [
  ...baseConfig.map(withMts),
  ...defaultExportConfig.map(withMts),
  {
    // baseConfig parses `.ts` only; the hooks module is JSX.
    files: ['mod/**/*.tsx'],
    languageOptions: {
      parser: typescriptParser,
      parserOptions: { ecmaFeatures: { jsx: true } },
      sourceType: 'module',
    },
    plugins: { '@typescript-eslint': typescriptPlugin },
  },
  {
    ...typescriptPlugin.configs['flat/disable-type-checked'],
    files: engineTyped,
  },
  { ignores: ['coverage', 'mod/.claude-plugin/types'] },
]
