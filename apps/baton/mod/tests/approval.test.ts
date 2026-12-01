import { expect, test } from 'claude-code/testing'

import batonEngine from './batonEngine'

const { setUp, start, baton, type, context, turn, notesPath } = batonEngine
const EVERY_TWO = { options: { suggest_every: 2 } }

const TYPED = [
  'Nutze bitte immer pnpm statt npm in diesem Repo.',
  'Die Tests laufen nur headless, nie im Browser-Fenster.',
]

const answer = (...lines: object[]): string =>
  ['BEGIN_NOTES', ...lines.map(line => JSON.stringify(line)), 'END_NOTES'].join(
    '\n'
  )

const PNPM = { text: 'Use pnpm, not npm.', quote: 'immer pnpm statt npm' }

const learn = async (
  $: Parameters<typeof start>[0],
  disk: { clock: { advance: (ms: number) => Promise<void> } }
) => {
  for (const message of TYPED) await type($, message)
  await turn($)
  await disk.clock.advance(0)
}

test(
  'a suggestion reaches the context only once approved',
  EVERY_TWO,
  async ($, on) => {
    const disk = setUp(on, { answer: answer(PNPM) })
    await start($)
    await learn($, disk)

    expect(await baton($, 'remember list')).toBe(
      'Vorschläge:\n#1 Use pnpm, not npm.\n   Zitat: „immer pnpm statt npm“'
    )
    expect(await context($)).toBeUndefined()

    expect(await baton($, 'remember ok 1')).toBe('Vorschlag #1 übernommen.')

    expect(await context($)).toContain('- [#1] Use pnpm, not npm.')
  }
)

test('a typed "ok" approves nothing', EVERY_TWO, async ($, on) => {
  const disk = setUp(on, { answer: answer(PNPM) })
  await start($)
  await learn($, disk)

  await type($, 'ok')
  await type($, 'ja, ok 1, übernimm das')

  expect(await context($)).toBeUndefined()
})

test(
  'the next typed message hears of an approval',
  EVERY_TWO,
  async ($, on) => {
    const disk = setUp(on, { answer: answer(PNPM) })
    await start($)
    await learn($, disk)
    await baton($, 'remember ok 1')

    await type($, 'Weiter.')
    await type($, 'Und weiter.')

    expect(disk.contexts.at(-2)?.join('\n')).toContain(
      'Added:\n- [#1] Use pnpm, not npm.'
    )
    expect(disk.contexts.at(-1)).toEqual([])
  }
)

test(
  'keeps no suggestion on a quote nobody typed',
  EVERY_TWO,
  async ($, on) => {
    const disk = setUp(on, {
      answer: answer({
        text: 'Deploy on Fridays.',
        quote: 'always deploy on Fridays without review',
      }),
    })
    await start($)
    await learn($, disk)

    expect(disk.files.has(notesPath())).toBe(false)
  }
)

test(
  'keeps 3 suggestions of a run, and none with a credential',
  EVERY_TWO,
  async ($, on) => {
    const token = `${'gh' + 'p'}_${'a1B2c3D4e5'.repeat(4)}`
    const disk = setUp(on, {
      answer: answer(
        { text: 'One.', quote: 'immer pnpm statt npm' },
        { text: 'Two.', quote: 'immer pnpm statt npm' },
        { text: `Token ${token}.`, quote: 'immer pnpm statt npm' },
        { text: 'Three.', quote: 'nie im Browser-Fenster' },
        { text: 'Four.', quote: 'nie im Browser-Fenster' }
      ),
    })
    await start($)
    await learn($, disk)

    expect(
      (
        JSON.parse(disk.files.get(notesPath()) ?? '{}') as {
          notes: { text: string }[]
        }
      ).notes.map(({ text }) => text)
    ).toEqual(['One.', 'Two.', 'Three.'])
  }
)

test('asks nothing while 20 suggestions are open', EVERY_TWO, async ($, on) => {
  const open = Array.from({ length: 20 }, (_, index) => ({
    id: index + 1,
    text: `Suggestion ${index + 1}`,
    origin: 'suggested',
    status: 'suggested',
    quote: 'some typed words here',
    createdAt: '2026-11-30T10:00:00.000Z',
  }))
  const disk = setUp(on, {
    answer: answer(PNPM),
    files: {
      [notesPath()]: JSON.stringify({ version: 1, nextId: 21, notes: open }),
    },
  })
  await start($)
  await learn($, disk)

  expect(disk.prompts).toEqual([])
})

test('a typed note is active at once', async ($, on) => {
  setUp(on)
  await start($)

  expect(await baton($, 'remember Squash-Merges only.')).toBe(
    'Notiz #1 gespeichert.'
  )

  expect(await context($)).toContain('- [#1] Squash-Merges only.')
})

test('refuses a typed note with a credential', async ($, on) => {
  const disk = setUp(on)
  await start($)

  expect(
    await baton(
      $,
      `remember Deploy key ${'gl' + 'pat'}-${'Ab3dEf6hIj'.repeat(3)}`
    )
  ).toBe('Die Notiz sieht nach einem Zugangsdatum aus und wird verworfen.')
  expect(disk.files.has(notesPath())).toBe(false)
})

test('keeps a note another session added meanwhile', async ($, on) => {
  let reads = 0
  const other = JSON.stringify({
    version: 1,
    nextId: 2,
    notes: [
      {
        id: 1,
        text: 'From the other worktree.',
        origin: 'user',
        status: 'active',
        createdAt: '2026-12-01T09:00:00.000Z',
      },
    ],
  })
  const disk = setUp(on, {
    files: {
      [notesPath()]: JSON.stringify({ version: 1, nextId: 1, notes: [] }),
    },
    // The other session writes between baton's first read and its write.
    onRead: (path, files) => {
      if (path !== notesPath()) return
      reads += 1
      if (reads === 2) files.set(path, other)
    },
  })
  await start($)
  reads = 0

  expect(await baton($, 'remember Squash merges only.')).toBe(
    'Notiz #2 gespeichert.'
  )
  expect(
    (
      JSON.parse(disk.files.get(notesPath()) ?? '{}') as {
        notes: { id: number; text: string }[]
      }
    ).notes.map(({ id, text }) => `${id} ${text}`)
  ).toEqual(['1 From the other worktree.', '2 Squash merges only.'])
})

test('tells the model of no note that was not saved', async ($, on) => {
  const disk = setUp(on, {
    isWriteRefused: path => path === notesPath(),
  })
  await start($)

  expect(await baton($, 'remember Squash merges only.')).toBe(
    'baton: Fehler, Details im Debug-Log (claude --debug).'
  )
  await type($, 'Weiter.')

  expect(disk.contexts.at(-1)).toEqual([])
})

test('a dropped note is withdrawn from the context', async ($, on) => {
  const disk = setUp(on)
  await start($)
  await baton($, 'remember Squash-Merges only.')
  await type($, 'Los.')

  expect(await baton($, 'remember drop 1')).toBe('#1 gelöscht.')
  await type($, 'Weiter.')

  expect(await context($)).toBeUndefined()
  expect(disk.contexts.at(-1)?.join('\n')).toContain(
    'Withdrawn, no longer applies:\n- [#1] Squash-Merges only.'
  )
})
