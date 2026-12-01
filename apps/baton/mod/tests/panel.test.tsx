import { expect, test } from 'claude-code/testing'

import batonEngine from './batonEngine'

const { root, setUp, start, baton, context, notesPath } = batonEngine

const PANE = {
  plugin: 'baton',
  component: 'Pane',
  requestId: 'baton',
  props: {
    title: 'baton',
    isFocused: true,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

const note = (id: number, text: string, status: 'active' | 'suggested') => ({
  id,
  text,
  origin: status === 'active' ? 'user' : 'suggested',
  status,
  ...(status === 'suggested' ? { quote: 'immer pnpm statt npm' } : {}),
  createdAt: '2026-11-30T10:00:00.000Z',
})

const seeded = (...notes: ReturnType<typeof note>[]) => ({
  [notesPath()]: JSON.stringify({ version: 1, nextId: 9, notes }),
})

for (const surface of ['terminal', 'desktop'] as const) {
  test(`approves a suggestion by its button (${surface})`, async ($, on) => {
    setUp(on, { files: seeded(note(1, 'Use pnpm, not npm.', 'suggested')) })
    await start($)
    const ui = await $.ui.mount({ ...PANE, surface })

    expect((await ui.find({ type: 'Text', text: /Zitat/ }))?.text).toBe(
      'Zitat: „immer pnpm statt npm“'
    )
    expect(await context($)).toBeUndefined()

    await ui.press({ key: 'approve-1' })

    expect(await context($)).toContain('- [#1] Use pnpm, not npm.')
    expect((await ui.find({ type: 'Text', text: /übernommen/ }))?.text).toBe(
      'Vorschlag #1 übernommen.'
    )
    await ui.unmount()
  })

  test(`discards a suggestion by its button (${surface})`, async ($, on) => {
    const disk = setUp(on, {
      files: seeded(note(1, 'Use pnpm, not npm.', 'suggested')),
    })
    await start($)
    const ui = await $.ui.mount({ ...PANE, surface })

    await ui.press({ key: 'discard-1' })

    expect(JSON.parse(disk.files.get(notesPath()) ?? '{}')).toMatchObject({
      notes: [],
    })
    expect((await ui.find({ type: 'Text', text: /Keine offenen/ }))?.text).toBe(
      'Keine offenen Vorschläge.'
    )
    await ui.unmount()
  })

  test(`deletes a note and moves one to the team (${surface})`, async ($, on) => {
    const disk = setUp(on, {
      files: seeded(
        note(1, 'Squash merges only.', 'active'),
        note(2, 'Tests run headless.', 'active')
      ),
    })
    await start($)
    const ui = await $.ui.mount({ ...PANE, surface })

    await ui.press({ key: 'delete-1' })
    await ui.press({ key: 'team-2' })

    expect(disk.files.get(`${root}/docs/claude-notes.md`)).toBe(
      '- Tests run headless.\n'
    )
    expect(await baton($, 'remember list')).toBe(
      'Keine Notizen und keine Vorschläge.'
    )
    expect((await ui.find({ type: 'Text', text: /Team-Notizen/ }))?.text).toBe(
      'Team-Notizen: 1 in docs/claude-notes.md'
    )
    await ui.unmount()
  })
}

test('says memory is off outside a repository', async ($, on) => {
  setUp(on, { isRepo: false })
  await start($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  expect((await ui.find({ type: 'Text', text: /Gedächtnis/ }))?.text).toBe(
    'Gedächtnis aus: kein Repository. Die Übergabe-Struktur bleibt aktiv.'
  )
  await ui.unmount()
})

test('/baton opens the panel', async ($, on) => {
  setUp(on)
  on('ui.open', () => ({ value: { isPlaced: true, requestId: 'baton' } }))
  await start($)

  expect(await baton($)).toBe('Panel geöffnet.')
})
