import type { CommandError } from '../../bindings/CommandError'
import { COMMAND_ERROR_KIND } from '../../constants'

const KINDS: readonly unknown[] = Object.values(COMMAND_ERROR_KIND)

/** Whether a rejected command carries one of UserHop's own errors. */
const isCommandError = (value: unknown): value is CommandError =>
  typeof value === 'object' &&
  value !== null &&
  'kind' in value &&
  KINDS.includes(value.kind)

export default isCommandError
