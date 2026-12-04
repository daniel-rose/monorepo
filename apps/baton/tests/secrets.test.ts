import { lintSource } from '@secretlint/core'
// secretlint 14 builds the recommended preset into its core.
import { presetRecommend } from '@secretlint/core/builtin'
import { describe, expect, it } from 'vitest'

import hasSecret from '../mod/hooks/hasSecret'
import SECRETS from '../mod/hooks/SECRETS'

const PREFIX = '@secretlint/secretlint-rule-'

// Deterministic filler, so no sample is a run of one character (some rules
// skip those) and none is a real credential. Every sample is put together at
// run time: the repository holds no string a scanner would flag. A 31-bit
// linear congruential generator in 32-bit integer arithmetic (a plain
// multiplication would pass 2^53 and lose the low bits); the character
// comes from its high bits, the low ones repeat soon.
const fill = (length: number, alphabet: string, seed: number): string => {
  let state = seed
  let out = ''
  for (let index = 0; index < length; index += 1) {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff
    out += alphabet[(state >>> 16) % alphabet.length]
  }
  return out
}
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const LOWER = 'abcdefghijklmnopqrstuvwxyz'
const DIGITS = '0123456789'
const ALNUM = UPPER + LOWER + DIGITS
const HEX = '0123456789abcdef'
const B64 = ALNUM + '+/'

const opsBody = (): string => {
  for (let pad = 0; ; pad += 1) {
    const body = btoa(
      JSON.stringify({
        email: `${fill(12 + pad, LOWER, 25)}@serviceaccounts.example`,
        secretKey: fill(40, UPPER + DIGITS, 26),
        srpX: fill(64, HEX, 27),
      })
    )
    if (body.endsWith('fQ==')) return body
  }
}

// One sample per detecting rule of the preset, as secretlint reports it;
// `ext` is the file type a rule reads (gcp: a service account's .json only).
const SAMPLES: { rule: string; text: string; ext?: string }[] = [
  {
    rule: 'aws',
    text: `${'AWS_SECRET'}_ACCESS_KEY=${fill(40, ALNUM, 2)}`,
  },
  {
    rule: 'gcp',
    ext: '.json',
    text: JSON.stringify({
      type: 'service_account',
      project_id: 'acme-build',
      private_key_id: fill(40, HEX, 44),
      private_key: `-----BEGIN ${'PRIVATE'} KEY-----\nMI${fill(120, B64, 45)}\n-----END ${'PRIVATE'} KEY-----\n`,
      client_email: 'ci@acme-build.iam.gserviceaccount.com',
    }),
  },
  {
    rule: 'privatekey',
    text: [
      `-----BEGIN RSA ${'PRIVATE'} KEY-----`,
      `MI${fill(120, B64, 3)}`,
      `-----END RSA ${'PRIVATE'} KEY-----`,
    ].join('\n'),
  },
  { rule: 'npm', text: `token ${'npm' + '_'}${fill(36, ALNUM, 4)}` },
  {
    rule: 'basicauth',
    text: `https://deploy:${fill(16, ALNUM, 5)}@build.acme.dev/repo`,
  },
  {
    rule: 'slack',
    text: `${'xo' + 'xb'}-${fill(10, DIGITS, 6)}-${fill(13, DIGITS, 7)}-${fill(24, ALNUM, 8)}`,
  },
  {
    rule: 'sendgrid',
    text: `${'S' + 'G'}.${fill(22, ALNUM, 9)}.${fill(43, ALNUM, 10)}`,
  },
  { rule: 'shopify', text: `${'shp' + 'at'}_${fill(32, HEX, 11)}` },
  { rule: 'stripe', text: `${'sk' + '_live'}_${fill(24, ALNUM, 12)}` },
  { rule: 'github', text: `${'gh' + 'p'}_${fill(36, ALNUM, 13)}` },
  { rule: 'gitlab', text: `${'gl' + 'pat'}-${fill(20, ALNUM, 14)}` },
  {
    rule: 'grafana',
    text: `${'gl' + 'sa'}_${fill(32, ALNUM, 15)}_${fill(8, HEX, 16)}`,
  },
  {
    rule: 'openai',
    text: `${'sk' + '-proj'}-${fill(74, ALNUM, 17)}${'T3Blbk' + 'FJ'}${fill(74, ALNUM, 18)}`,
  },
  {
    rule: 'anthropic',
    text: `${'sk' + '-ant'}-api03-${fill(93, ALNUM, 19)}AA`,
  },
  { rule: 'groq', text: `${'gs' + 'k'}_${fill(52, ALNUM, 20)}` },
  { rule: 'huggingface', text: `${'h' + 'f'}_${fill(34, UPPER + LOWER, 21)}` },
  { rule: 'linear', text: `${'lin' + '_api'}_${fill(40, ALNUM, 22)}` },
  {
    rule: 'notion',
    text: `${'nt' + 'n'}_${fill(11, DIGITS, 23)}${fill(35, ALNUM, 24)}`,
  },
  {
    // A service account token is a base64 JSON object whose encoding ends
    // on its closing brace (`fQ==`).
    rule: '1password',
    text: `${'op' + 's'}_${opsBody()}`,
  },
  {
    rule: 'database-connection-string',
    text: `postgres://app:${fill(16, ALNUM, 26)}@db.acme.dev:5432/app`,
  },
  { rule: 'hashicorp-vault', text: `${'hv' + 's'}.${fill(95, ALNUM, 27)}` },
  { rule: 'vercel', text: `${'vc' + 'p'}_${fill(24, ALNUM, 28)}` },
  { rule: 'databricks', text: `${'da' + 'pi'}${fill(32, HEX, 29)}` },
  { rule: 'docker', text: `${'dckr' + '_pat'}_${fill(27, ALNUM, 30)}` },
  { rule: 'figma', text: `${'fig' + 'd'}_${fill(40, ALNUM, 31)}` },
  {
    rule: 'cloudflare',
    text: `${'cf' + 'ut'}_${fill(40, ALNUM, 32)}${fill(8, HEX, 33)}`,
  },
  {
    rule: 'tailscale',
    text: `${'ts' + 'key'}-auth-${fill(12, ALNUM, 34)}-${fill(30, ALNUM, 35)}`,
  },
]

const secretlintRules = async (
  text: string,
  ext = '.txt'
): Promise<string[]> => {
  const result = await lintSource({
    source: {
      content: text,
      contentType: 'text',
      filePath: `note${ext}`,
      ext,
    },
    options: {
      config: {
        rules: [
          {
            id: `${PREFIX}preset-recommend`,
            rule: presetRecommend,
            options: {},
          },
        ],
      },
      maskSecrets: true,
      noPhysicFilePath: true,
    },
  })
  return result.messages.map(message => message.ruleId.replace(PREFIX, ''))
}

describe('SECRETS', () => {
  it('covers or skips every rule of the recommended preset', () => {
    const covered = new Set<string>([
      ...SECRETS.patterns.map(({ rule }) => rule),
      ...Object.keys(SECRETS.skippedRules),
    ])
    const presetRules = presetRecommend.rules.map(rule =>
      rule.meta.id.replace(PREFIX, '')
    )

    expect(presetRules.filter(rule => !covered.has(rule))).toEqual([])
  })

  it.each(SAMPLES)('finds what secretlint finds ($rule)', async sample => {
    const own = SECRETS.patterns.filter(({ rule }) => rule === sample.rule)

    expect(await secretlintRules(sample.text, sample.ext)).toContain(
      sample.rule
    )
    // The rule's own pattern, not a looser one of another rule.
    expect(own.some(({ pattern }) => pattern.test(sample.text))).toBe(true)
    expect(hasSecret(sample.text)).toBe(true)
  })

  it('varies its samples', () => {
    const hex = fill(64, HEX, 27)

    expect(new Set(hex).size).toBeGreaterThan(10)
  })

  it.each([
    'Use pnpm, not npm.',
    'Commit messages follow Conventional Commits with the scope baton.',
    'Der Token-Fallback steht in RELEASING.md, nicht in der README.',
    'Never push to main directly; open a PR.',
    'The API key lives in .envrc and is read with direnv exec.',
    'token: use the one from the keychain',
  ])('leaves an ordinary note alone: %s', text => {
    expect(hasSecret(text)).toBe(false)
  })

  // Stricter than the preset: secretlint reports an AWS key id only with
  // its `enableIDScanRule` option.
  it.each([
    `key ${'AK' + 'IA'}${fill(16, UPPER + DIGITS, 1)}`,
    `password = ${'hunter2' + 'xyz'}`,
    `api_key: "${fill(20, ALNUM, 40)}"`,
    `{"password":"${'hunter2' + 'xyz'}"}`,
    `'api_key': '${fill(20, ALNUM, 46)}'`,
    `${'ey' + 'J'}${fill(20, ALNUM, 41)}.${'ey' + 'J'}${fill(30, ALNUM, 42)}.${fill(30, ALNUM, 43)}`,
  ])('finds a key id, an assignment or a JWT: %s', text => {
    expect(hasSecret(text)).toBe(true)
  })

  it('answers fast on a long hostile text', () => {
    const hostile = `${'aws '.repeat(5_000)}${'a:'.repeat(10_000)}`
    const started = performance.now()
    hasSecret(hostile)

    expect(performance.now() - started).toBeLessThan(500)
  })
})
