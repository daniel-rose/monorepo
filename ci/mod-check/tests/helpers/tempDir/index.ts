import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import type { TempDir } from '../../types.ts'

const tempDir = (): TempDir => {
  const path = mkdtempSync(join(tmpdir(), 'mod-check-test-'))

  return {
    path,
    write: (file, content) => {
      const target = join(path, file)
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(
        target,
        typeof content === 'string' ? content : JSON.stringify(content)
      )
    },
    remove: () => rmSync(path, { recursive: true, force: true }),
  }
}

export default tempDir
