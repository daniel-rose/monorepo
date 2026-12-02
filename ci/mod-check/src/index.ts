import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import checkMod from './checkMod/index.ts'
import MOD_CHECK from './constants/MOD_CHECK/index.ts'
import createRunClaude from './createRunClaude/index.ts'
import readMarketplace from './readMarketplace/index.ts'
import selectMods from './selectMods/index.ts'
import type { ModResult } from './types.ts'

// pnpm mods:check [--update] [mod...]
const args = process.argv.slice(2)
const isUpdate = args.includes(MOD_CHECK.updateFlag)
const names = args.filter(arg => !arg.startsWith('--'))

// src → mod-check → ci → repository root
const root = resolve(import.meta.dirname, '../../..')
const print = (text: string) => process.stdout.write(`${text}\n`)
const configDir = mkdtempSync(join(tmpdir(), 'mod-check-'))

try {
  const mods = selectMods(readMarketplace(root), names)
  const runClaude = createRunClaude(configDir)
  const results: ModResult[] = []
  // One mod after the other: the test output of each stays together.
  for (const mod of mods) {
    print(`\n▸ ${mod.name}`)
    const result = await checkMod({ mod, runClaude, isUpdate })
    for (const line of result.lines) print(`${mod.name}: ${line}`)
    results.push(result)
  }

  const failed = results.filter(result => !result.isOk)
  print(
    failed.length === 0
      ? `\n✔ ${results.length} mod(s) checked`
      : `\n✘ ${failed.map(result => result.mod).join(', ')} failed`
  )
  process.exitCode = failed.length === 0 ? 0 : 1
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  rmSync(configDir, { recursive: true, force: true })
}
