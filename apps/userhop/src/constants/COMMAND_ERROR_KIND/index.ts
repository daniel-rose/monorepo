import type { CommandError } from '../../bindings/CommandError'

type Kind = CommandError['kind']

// Every kind of CommandError, to recognise one in a rejected command.
const COMMAND_ERROR_KIND = {
  invalidShortcut: 'invalidShortcut',
  modifierRequired: 'modifierRequired',
  takenByTarget: 'takenByTarget',
  takenBySystem: 'takenBySystem',
  unavailable: 'unavailable',
  unknownAccount: 'unknownAccount',
  autostart: 'autostart',
  storage: 'storage',
  systemSettings: 'systemSettings',
} as const satisfies Record<Kind, Kind>

export default COMMAND_ERROR_KIND
