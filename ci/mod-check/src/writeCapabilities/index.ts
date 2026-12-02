import { writeFile } from 'node:fs/promises'

import { format, resolveConfig } from 'prettier'

import type { Capabilities } from '../types.ts'

// Writes capabilities.json formatted by the Prettier config that applies
// where the file lives, so the app's own format check passes on it.
const writeCapabilities = async (
  file: string,
  capabilities: Capabilities
): Promise<void> => {
  const options = (await resolveConfig(file)) ?? {}
  const json = await format(JSON.stringify(capabilities), {
    ...options,
    filepath: file,
  })
  await writeFile(file, json)
}

export default writeCapabilities
