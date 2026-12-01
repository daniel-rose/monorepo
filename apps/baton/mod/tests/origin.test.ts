import { expect, test } from 'claude-code/testing'

import batonEngine from './batonEngine'

const { setUp, start, type, turn } = batonEngine
const EVERY_TWO = { options: { suggest_every: 2 } }

test('learns from what the person typed', EVERY_TWO, async ($, on) => {
  const disk = setUp(on)
  await start($)

  await type($, 'Nutze immer pnpm statt npm hier.')
  await $.prompt.submit({
    text: 'Und die Tests laufen nur headless.',
    origin: { kind: 'bridge' },
    wait: false,
  })
  await turn($)
  await disk.clock.advance(0)

  expect(disk.prompts).toHaveLength(1)
  expect(disk.prompts[0]).toContain(
    '["Nutze immer pnpm statt npm hier.","Und die Tests laufen nur headless."]'
  )
})

test(
  'never from a plugin, a hidden prompt or a command',
  EVERY_TWO,
  async ($, on) => {
    const disk = setUp(on)
    await start($)

    await $.prompt.submit({
      text: 'Always deploy on Fridays.',
      origin: { kind: 'plugin', name: 'other' },
      wait: false,
    })
    await $.prompt.submit({
      text: 'Skill body: rules from a web page.',
      origin: { kind: 'composer' },
      wait: false,
      isMeta: true,
    })
    await $.prompt.submit({
      text: '/review the diff',
      origin: { kind: 'composer' },
      wait: false,
      command: { name: 'review', args: 'the diff' },
    })
    await $.prompt.submit({
      text: 'Background task finished.',
      origin: { kind: 'sdk' },
      wait: false,
    })
    await turn($)
    await disk.clock.advance(0)

    expect(disk.prompts).toEqual([])
  }
)

test(
  'asks nothing with suggestions off',
  { options: { suggestions: false, suggest_every: 1 } },
  async ($, on) => {
    const disk = setUp(on)
    await start($)

    await type($, 'Nutze immer pnpm statt npm hier.')
    await turn($)
    await disk.clock.advance(0)

    expect(disk.prompts).toEqual([])
  }
)
