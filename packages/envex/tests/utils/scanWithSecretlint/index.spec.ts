import { expect, test } from 'vitest'
import { CredentialReason } from '../../../src/types.ts'
import scanWithSecretlint from '../../../src/utils/scanWithSecretlint'

// Assembled from parts so GitHub push protection and secretlint do not flag
// this test fixture as a real GitHub token. The runtime value is a normal
// GitHub-shaped token so secretlint's recommended preset still detects it.
const GITHUB_TOKEN = ['ghp', 'aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789'].join('_')

test('flags a value that matches the recommended preset', async () => {
  const findings = await scanWithSecretlint({ NEXT_PUBLIC_GH: GITHUB_TOKEN })

  expect(findings).toEqual([
    { key: 'NEXT_PUBLIC_GH', reason: CredentialReason.KnownSecretPattern },
  ])
})

test('skips allowlisted keys', async () => {
  const findings = await scanWithSecretlint(
    { NEXT_PUBLIC_GH: GITHUB_TOKEN },
    { allowlist: ['NEXT_PUBLIC_GH'] }
  )

  expect(findings).toEqual([])
})

test('does not flag a harmless value', async () => {
  const findings = await scanWithSecretlint({
    NEXT_PUBLIC_ANALYTICS_ID: 'G-ABCDEF1234',
  })

  expect(findings).toEqual([])
})
