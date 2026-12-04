import COMMAND from './COMMAND'
import type { BatonCommand } from './types'

// The origins the engine stamps on the person's own words: Enter at the
// prompt, or a message through the Remote Control bridge.
const TYPED_ORIGINS: readonly string[] = ['composer', 'bridge']

// What changes the notes: only the person may ask for it, never a plugin's
// `$.command.run`, the SDK or a scheduled run.
const NOTE_CHANGES: readonly string[] = [
  COMMAND.remember,
  COMMAND.ok,
  COMMAND.drop,
  COMMAND.team,
]

// Whether the engine says the person typed it (a prompt or a slash command).
const isPersonOrigin = (origin: { kind: string } | undefined): boolean =>
  origin !== undefined && TYPED_ORIGINS.includes(origin.kind)

// Whether `/baton …` would change the notes: the person's own command only.
const isNoteChange = (command: BatonCommand): boolean =>
  NOTE_CHANGES.includes(command.kind)

const origins = { isPersonOrigin, isNoteChange }

export default origins
