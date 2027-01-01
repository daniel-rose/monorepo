import type { CommandError } from './bindings/CommandError'
import type { SettingsView } from './bindings/SettingsView'
import type { RECORDING_KIND } from './constants'

/** What a key press means while a shortcut is being recorded. */
export type Recording =
  | { kind: typeof RECORDING_KIND.pending }
  | { kind: typeof RECORDING_KIND.cancel }
  | { kind: typeof RECORDING_KIND.modifierRequired }
  | { kind: typeof RECORDING_KIND.shortcut; shortcut: string }

/** Runs a command; resolves to its error, or to null once the new view is shown. */
export type Apply = (
  action: () => Promise<SettingsView>
) => Promise<CommandError | null>
