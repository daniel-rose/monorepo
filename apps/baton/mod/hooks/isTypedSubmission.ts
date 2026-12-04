import origins from './origins'
import type { Submission } from './types'

// Whether a `prompt.submit` is a message the person typed: the only text
// baton learns from. Not a prompt the person does not see as typed
// (`isMeta`: a skill's body, a hook's injection), not a slash command, not
// a notification, a peer, the SDK or a plugin.
const isTypedSubmission = ({ origin, isMeta, command }: Submission): boolean =>
  origins.isPersonOrigin(origin) && isMeta !== true && command === undefined

export default isTypedSubmission
