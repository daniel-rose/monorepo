import { readFile } from 'node:fs/promises'

import ClaudePluginError from '../../errors/ClaudePluginError'
import type { ErrorCode } from '../../types'

type Codes = { missing: ErrorCode; invalid: ErrorCode }

const isMissing = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && error.code === 'ENOENT'

// A JSON file's parsed content; a missing file or invalid JSON is a
// ClaudePluginError with the given codes.
const readJson = async (
  path: string,
  label: string,
  codes: Codes
): Promise<unknown> => {
  let text: string
  try {
    text = await readFile(path, 'utf8')
  } catch (error) {
    if (!isMissing(error)) throw error
    throw new ClaudePluginError(
      codes.missing,
      `The ${label} does not exist.`,
      `Expected it at ${path}.`
    )
  }

  try {
    return JSON.parse(text) as unknown
  } catch (error) {
    throw new ClaudePluginError(
      codes.invalid,
      `The ${label} is not valid JSON.`,
      `${path}: ${error instanceof Error ? error.message : String(error)}`
    )
  }
}

export default readJson
