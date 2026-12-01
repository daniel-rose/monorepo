import type { Submission } from './types'

// The origins the engine stamps on the person's own words: Enter at the
// prompt, or a message through the Remote Control bridge.
const TYPED_ORIGINS: readonly string[] = ['composer', 'bridge']

// Whether a `prompt.submit` is a message the person typed: the only text
// baton learns from. Not a prompt the person does not see as typed
// (`isMeta`: a skill's body, a hook's injection), not a slash command, not
// a notification, a peer, the SDK or a plugin.
const isTypedSubmission = ({ origin, isMeta, command }: Submission): boolean =>
  origin !== undefined &&
  TYPED_ORIGINS.includes(origin.kind) &&
  isMeta !== true &&
  command === undefined

export default isTypedSubmission
