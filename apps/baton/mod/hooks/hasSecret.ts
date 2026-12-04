import SECRETS from './SECRETS'

// Whether the text holds what looks like a credential (SECRETS). The mod
// also asks the engine's own masking (`$.session.redact`), which knows more.
const hasSecret = (text: string): boolean =>
  SECRETS.patterns.some(({ pattern }) => pattern.test(text))

export default hasSecret
