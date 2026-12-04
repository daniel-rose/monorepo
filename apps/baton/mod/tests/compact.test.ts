import { expect, test } from 'claude-code/testing'

import batonEngine from './batonEngine'

const { root, now, setUp, start, baton, type, turn, handoffBody } = batonEngine
const { handoffFile, otherHandoff } = batonEngine
// Another process of this session (it resumed the same session) saved it.
const HANDOFF = otherHandoff('a1b2c3d4zzzzzzzz')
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
  expect(handoffFile(disk)).toBe(
    `<!-- baton handoff, saved 2026-12-01T10:00:00.000Z -->\n\n${handoffBody}\n`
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
  expect(handoffFile(disk)).toBeUndefined()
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
  expect(handoffFile(disk)).toBeUndefined()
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
  // Only what the summarizer wrote: not a message the compaction kept.
  expect(handoffFile(disk)).toBe(
    `<!-- baton handoff, saved 2026-12-01T10:00:00.000Z -->\n\n${handoffBody}\n`
  )
})

test('keeps handoffs again after a reload cut /baton now short', async ($, on) => {
  let calls = 0
  const disk = setUp(on, {
    // The first compaction never answers: the module reloads meanwhile.
    whileCompacting: () => {
      calls += 1
      return calls === 1
        ? new Promise<void>(() => undefined)
        : Promise.resolve()
    },
  })
  await start($)
  await baton($, 'now')
  await disk.clock.advance(0)

  // The reload: session.start runs again, $.state stays.
  await start($)
  await $.session.compact({ trigger: 'manual', messages: [...MESSAGES] })

  expect(disk.compactions).toHaveLength(2)
  expect(handoffFile(disk)).toContain('## Ziel\nShip baton.')
})

test('keeps the last handoff when the summary has no sections of baton', async ($, on) => {
  const disk = setUp(on, {
    summary: '**Goal**: ship baton.\n\nContinue without asking.',
    files: {
      [HANDOFF]:
        '<!-- baton handoff, saved 2026-11-30T09:15:00.000Z -->\n\n## Ziel\nEarlier.\n',
    },
  })
  await start($)

  await $.session.compact({ trigger: 'manual', messages: [...MESSAGES] })

  expect(handoffFile(disk)).toBeUndefined()
  expect(disk.logs.join('\n')).toContain('holds no whole handoff')
  await baton($, 'resume')
  expect(disk.filled[0]).toContain('## Ziel\nEarlier.')
  expect(disk.filled[0]).not.toContain('Continue without asking.')
})

test('keeps the last handoff when the summary lacks a section', async ($, on) => {
  const disk = setUp(on, {
    summary: '## Ziel\nShip baton.\n\n<!-- end of baton handoff -->',
  })
  await start($)

  await $.session.compact({ trigger: 'manual', messages: [...MESSAGES] })

  expect(handoffFile(disk)).toBeUndefined()
  expect(disk.logs.join('\n')).toContain('holds no whole handoff')
})

test('masks credentials in the handoff before saving it', async ($, on) => {
  const disk = setUp(on, {
    summary: `${handoffBody.replace('Ship baton.', 'Deploy with token s3cr3t-T0KEN.')}\n\n<!-- end of baton handoff -->`,
    redact: text => text.replaceAll('s3cr3t-T0KEN', '[REDACTED]'),
  })
  await start($)

  await $.session.compact({ trigger: 'manual', messages: [...MESSAGES] })

  expect(handoffFile(disk)).toContain('Deploy with token [REDACTED].')
  expect(handoffFile(disk)).not.toContain('s3cr3t')
})

test('keeps a handoff per session, and resumes its own', async ($, on) => {
  // Another session in this checkout compacted later.
  const disk = setUp(on, {
    files: {
      [otherHandoff('f9e8d7c6zzzzzzzz')]:
        '<!-- baton handoff, saved 2026-12-01T11:00:00.000Z -->\n\n## Ziel\nOther work.\n',
    },
  })
  await start($)

  await $.session.compact({ trigger: 'manual', messages: [...MESSAGES] })
  await baton($, 'resume')

  expect(disk.files.get(otherHandoff('f9e8d7c6zzzzzzzz'))).toContain(
    'Other work.'
  )
  expect(disk.filled).toEqual([
    `Fortsetzung einer früheren Sitzung vom 2026-12-01 10:00 UTC. Prüfe den Stand, bevor du handelst:\n\n${handoffBody}\n`,
  ])
})

test('says so when it resumes another session’s handoff', async ($, on) => {
  const disk = setUp(on, {
    files: {
      [otherHandoff('f9e8d7c6zzzzzzzz')]:
        '<!-- baton handoff, saved 2026-11-30T09:15:00.000Z -->\n\n## Ziel\nOther work.\n',
    },
  })
  await start($)

  await baton($, 'resume')

  expect(disk.filled).toEqual([
    'Fortsetzung einer früheren Sitzung vom 2026-11-30 09:15 UTC. Prüfe den Stand, bevor du handelst: (Diese Übergabe stammt aus einer anderen Sitzung in diesem Checkout.)\n\n## Ziel\nOther work.\n',
  ])
})

test('resumes past a handoff file it cannot read', async ($, on) => {
  const unreadable = otherHandoff('f9e8d7c6zzzzzzzz')
  const disk = setUp(on, {
    files: {
      [unreadable]:
        '<!-- baton handoff, saved 2026-11-30T10:15:00.000Z -->\n\n## Ziel\nOther work.\n',
      [HANDOFF]:
        '<!-- baton handoff, saved 2026-11-30T09:15:00.000Z -->\n\n## Ziel\nOwn work.\n',
    },
    isReadRefused: path => path === unreadable,
  })
  await start($)

  await baton($, 'resume')

  expect(disk.filled[0]).toContain('## Ziel\nOwn work.')
  expect(disk.logs.join('\n')).toContain(
    'cannot read handoff-f9e8d7c6zzzzzzzz.md'
  )
})

test(
  'compacts nothing of the conversation a /clear started',
  { options: { threshold_percent: 70 } },
  async ($, on) => {
    const disk = setUp(on, { percent: 75 })
    await start($)
    await type($, 'Eins.')
    await type($, 'Zwei.')

    // The turn queues a compaction, /clear comes before its timer, and so
    // does a `/baton now` of the old conversation.
    await turn($)
    await baton($, 'now')
    await $.session.end({
      reason: 'clear',
      sessionId: 's1',
      resume: { id: 's1' },
    })
    await disk.clock.advance(0)

    expect(disk.compactions).toEqual([])
    expect(handoffFile(disk)).toBeUndefined()

    // The next compaction asked for runs.
    await baton($, 'now')
    await disk.clock.advance(0)
    expect(disk.compactions).toHaveLength(1)
  }
)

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
