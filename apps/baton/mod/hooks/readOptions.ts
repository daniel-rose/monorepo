import OPTIONS from './OPTIONS'
import type { Language, Options, SuggestModel } from './types'

const oneOf = <T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T =>
  typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback

const wholeIn = (
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max
    ? value
    : fallback

// The values of the manifest's userConfig (`register`'s `options`), each
// outside its closed set or range replaced by its default.
const readOptions = (raw: Readonly<Record<string, unknown>>): Options => {
  const { defaults } = OPTIONS
  const teamNotesPath = raw['team_notes_path']
  return {
    language: oneOf<Language>(
      raw['language'],
      OPTIONS.languages,
      defaults.language
    ),
    thresholdPercent: wholeIn(
      raw['threshold_percent'],
      0,
      OPTIONS.thresholdMax,
      defaults.thresholdPercent
    ),
    suggestions:
      typeof raw['suggestions'] === 'boolean'
        ? raw['suggestions']
        : defaults.suggestions,
    suggestEvery: wholeIn(
      raw['suggest_every'],
      1,
      OPTIONS.suggestEveryMax,
      defaults.suggestEvery
    ),
    suggestModel: oneOf<SuggestModel>(
      raw['suggest_model'],
      OPTIONS.suggestModels,
      defaults.suggestModel
    ),
    teamNotesPath:
      typeof teamNotesPath === 'string' && teamNotesPath.trim() !== ''
        ? teamNotesPath.trim()
        : defaults.teamNotesPath,
  }
}

export default readOptions
