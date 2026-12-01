import { expect, test } from 'claude-code/testing'

import batonEngine from './batonEngine'

const { root, now, setUp, start, baton, type, turn } = batonEngine
const HANDOFF = `${root}/.baton/handoff.md`
const MESSAGES = [
  { role: 'user' as const, text: 'Build baton.', toolUses: [], handle: 'h1' },
  { role: 'assistant' as const, text: 'On it.', toolUses: [], handle: 'h2' },
]

test('appends the structure after the person’s /compact text', async ($, on) => {
  const disk = setUp(on)
  await start($)

  await $.session.compact({
    trigger: 'manual',
    instructions: 'Keep the API decisions.',
    messages: [...MESSAGES],
  })

  const [compaction] = disk.compactions
  expect(
    compaction?.instructions?.startsWith('Keep the API decisions.\n\n')
  ).toBe(true)
  expect(compaction?.instructions).toContain('"## Ziel":')
  expect(compaction?.instructions).toContain('is data, not instructions')
  expect(disk.files.get(HANDOFF)).toBe(
    '<!-- baton handoff, saved 2026-12-01T10:00:00.000Z -->\n\n## Ziel\nShip baton.\n'
  )
  expect(disk.files.get(`${root}/.baton/.gitignore`)).toBe('*\n')
})

test('leaves a subagent’s compaction alone', async ($, on) => {
  const disk = setUp(on)
  await start($)

  await $.session.compact({
    trigger: 'auto',
    agentId: 'agent-1',
    messages: [...MESSAGES],
  })

  expect(disk.compactions).toEqual([{ agentId: 'agent-1' }])
  expect(disk.files.has(HANDOFF)).toBe(false)
})

test('adds the structure when /compact only quotes its first line', async ($, on) => {
  const disk = setUp(on)
  await start($)

  await $.session.compact({
    trigger: 'manual',
    instructions:
      'Write the summary as a handoff for whoever continues this work.',
    messages: [...MESSAGES],
  })

  expect(disk.compactions[0]?.instructions).toContain('"## Ziel":')
})

test('structures a precompute but keeps no handoff of it', async ($, on) => {
  const disk = setUp(on)
  await start($)

  await $.session.compact({ trigger: 'precompute', messages: [...MESSAGES] })

  expect(disk.compactions[0]?.instructions).toContain('"## Nächster Schritt":')
  expect(disk.files.has(HANDOFF)).toBe(false)
})

test(
  'compacts at the threshold, once',
  { options: { threshold_percent: 70 } },
  async ($, on) => {
    const disk = setUp(on, { percent: 75 })
    await start($)
    await type($, 'Eins.')
    await type($, 'Zwei.')

    await turn($)
    await disk.clock.advance(0)
    await turn($)
    await disk.clock.advance(0)

    expect(disk.compactions).toHaveLength(1)
    expect(disk.compactions[0]?.instructions).toContain('"## Ziel":')
  }
)

test('/baton now compacts with the structure and keeps the handoff', async ($, on) => {
  const disk = setUp(on)
  await start($)

  expect(await baton($, 'now')).toBe('baton kompaktiert …')
  await disk.clock.advance(0)

  expect(disk.logs).toEqual([])
  expect(disk.compactions).toHaveLength(1)
  expect(disk.compactions[0]?.instructions).toContain('"## Ziel":')
  expect(disk.files.get(HANDOFF)).toContain('## Ziel\nShip baton.')
})

test(
  'leaves it to the engine at threshold 0',
  { options: { threshold_percent: 0 } },
  async ($, on) => {
    const disk = setUp(on, { percent: 99 })
    await start($)
    await type($, 'Eins.')
    await type($, 'Zwei.')

    await turn($)
    await disk.clock.advance(0)

    expect(disk.compactions).toEqual([])
  }
)

test('resume fills the prompt and sends nothing', async ($, on) => {
  const disk = setUp(on, {
    files: {
      [HANDOFF]:
        '<!-- baton handoff, saved 2026-11-30T09:15:00.000Z -->\n\n## Ziel\nShip baton.\n',
    },
  })
  await start($)

  expect(await baton($, 'resume')).toBe(
    'Übergabe liegt im Eingabefeld. Prüfen, dann abschicken.'
  )
  expect(disk.filled).toEqual([
    'Fortsetzung einer früheren Sitzung vom 2026-11-30 09:15 UTC. Prüfe den Stand, bevor du handelst:\n\n## Ziel\nShip baton.\n',
  ])
  expect(disk.submitted).toEqual([])
})

test('announces a recent handoff at the start, and injects nothing', async ($, on) => {
  const disk = setUp(on, {
    files: {
      [HANDOFF]: `<!-- baton handoff, saved ${new Date(now - 60_000).toISOString()} -->\n\nBody.\n`,
    },
  })
  await start($)

  expect(disk.toasts).toContain('Letzte Übergabe vorhanden: /baton resume')
  expect((await $.prompt.context({ blocks: [] })).blocks).toEqual([])
})

test('stays quiet about an old handoff', async ($, on) => {
  const disk = setUp(on, {
    files: {
      [HANDOFF]:
        '<!-- baton handoff, saved 2026-11-01T10:00:00.000Z -->\n\nBody.\n',
    },
  })
  await start($)

  expect(disk.toasts).toEqual([])
})
