// The manifest's userConfig: its closed sets and the defaults a value
// outside them falls back to.
const OPTIONS = {
  languages: ['de', 'en'],
  suggestModels: ['haiku', 'sonnet'],
  defaults: {
    language: 'de',
    thresholdPercent: 70,
    suggestions: true,
    suggestEvery: 8,
    suggestModel: 'haiku',
    teamNotesPath: 'docs/claude-notes.md',
  },
  // A threshold above this would compact only after the engine did.
  thresholdMax: 95,
  suggestEveryMax: 100,
} as const

export default OPTIONS
