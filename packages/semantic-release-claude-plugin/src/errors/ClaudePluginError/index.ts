import type { ErrorCode } from '../../types'

// An error semantic-release reports as a configuration problem: it knows it
// by `semanticRelease` and prints its `code`, `message` and `details`.
class ClaudePluginError extends Error {
  readonly semanticRelease = true
  readonly code: ErrorCode
  readonly details: string

  constructor(code: ErrorCode, message: string, details: string) {
    super(message)
    this.name = 'ClaudePluginError'
    this.code = code
    this.details = details
  }
}

export default ClaudePluginError
