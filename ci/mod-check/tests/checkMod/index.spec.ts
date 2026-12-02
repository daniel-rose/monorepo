import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import checkMod from '../../src/checkMod/index.ts'
import type { ClaudeResult, RunClaude } from '../../src/types.ts'
import tempDir from '../helpers/tempDir/index.ts'
import validateReport from '../helpers/validateReport/index.ts'
import type { TempDir } from '../types.ts'

const USES = { events: ['session.start'], calls: ['env.get'], reads: ['HOME'] }
const CAPABILITIES = {
  hooks: ['session.start'],
  calls: ['env.get'],
  envReads: ['HOME'],
  hosts: { named: [], unread: [] },
}

describe('checkMod', () => {
  let dir: TempDir
  let calls: string[][]

  beforeEach(() => {
    dir = tempDir()
    calls = []
  })

  afterEach(() => {
    dir.remove()
  })

  const fakeClaude =
    (validated: ClaudeResult, testStatus = 0): RunClaude =>
    args => {
      calls.push(args)

      return args[1] === 'validate'
        ? validated
        : { status: testStatus, stdout: '' }
    }

  const valid = (): ClaudeResult => ({
    status: 0,
    stdout: JSON.stringify(validateReport(dir.path, [USES])),
  })

  const check = (runClaude: RunClaude, isUpdate = false) =>
    checkMod({ mod: { name: 'demo', dir: dir.path }, runClaude, isUpdate })

  it('passes when the mod does what its capabilities.json says', async () => {
    dir.write('capabilities.json', CAPABILITIES)

    expect(await check(fakeClaude(valid()))).toEqual({
      mod: 'demo',
      isOk: true,
      lines: [],
    })
    expect(calls).toEqual([
      ['plugin', 'validate', '--json', '--strict', dir.path],
      ['plugin', 'test', dir.path],
    ])
  })

  it('fails on a call the file does not list', async () => {
    dir.write('capabilities.json', { ...CAPABILITIES, calls: [] })

    const result = await check(fakeClaude(valid()))

    expect(result.isOk).toBe(false)
    expect(result.lines).toContain('  + calls: env.get')
  })

  it('fails without a capabilities.json', async () => {
    const result = await check(fakeClaude(valid()))

    expect(result.isOk).toBe(false)
    expect(result.lines[0]).toContain('pnpm mods:check --update demo')
  })

  it('writes the file with isUpdate, formatted by Prettier', async () => {
    expect((await check(fakeClaude(valid()), true)).isOk).toBe(true)

    const written = readFileSync(join(dir.path, 'capabilities.json'), 'utf8')
    expect(JSON.parse(written)).toEqual(CAPABILITIES)
    expect(written).toContain('"hooks": ["session.start"],')
  })

  it('stops at what the strict validation reports', async () => {
    const report = validateReport(dir.path, [USES], { success: false })
    report.manifest.warnings.push({
      path: 'version',
      message: 'No version specified.',
    })

    expect(
      await check(fakeClaude({ status: 1, stdout: JSON.stringify(report) }))
    ).toEqual({
      mod: 'demo',
      isOk: false,
      lines: [
        'claude plugin validate --strict failed:',
        '.claude-plugin/plugin.json version: No version specified.',
      ],
    })
    expect(calls).toHaveLength(1)
  })

  it('fails when the mod tests fail', async () => {
    dir.write('capabilities.json', CAPABILITIES)

    const result = await check(fakeClaude(valid(), 1))

    expect(result.isOk).toBe(false)
    expect(result.lines).toEqual(['claude plugin test failed (exit code 1).'])
  })

  it('fails when the validator prints no JSON', async () => {
    await expect(
      check(fakeClaude({ status: 2, stdout: 'oops' }))
    ).rejects.toThrow('printed no JSON report (exit code 2)')
  })
})
