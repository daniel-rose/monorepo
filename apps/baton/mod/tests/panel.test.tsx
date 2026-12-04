import { expect, test } from 'claude-code/testing'

import batonEngine from './batonEngine'

const { root, setUp, start, baton, context, seedNotes, notesOnDisk } =
  batonEngine
const { teamFiles, otherId } = batonEngine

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

const note = (id: string, text: string, status: 'active' | 'suggested') => ({
  id,
  text,
  status,
})

const seeded = (...notes: ReturnType<typeof note>[]) => seedNotes(notes)

for (const surface of ['terminal', 'desktop'] as const) {
  test(`approves a suggestion by its button (${surface})`, async ($, on) => {
    setUp(on, {
      files: seeded(note(otherId(1), 'Use pnpm, not npm.', 'suggested')),
    })
    await start($)
    const ui = await $.ui.mount({ ...PANE, surface })

    expect((await ui.find({ type: 'Text', text: /Zitat/ }))?.text).toBe(
      'Zitat: „immer pnpm statt npm“'
    )
    expect(await context($)).toBeUndefined()

    await ui.press({ key: 'approve-f9e8d7-1' })

    expect(await context($)).toContain(`- [#${otherId(1)}] Use pnpm, not npm.`)
    expect((await ui.find({ type: 'Text', text: /übernommen/ }))?.text).toBe(
      'Vorschlag #f9e8d7-1 übernommen.'
    )
    await ui.unmount()
  })

  test(`discards a suggestion by its button (${surface})`, async ($, on) => {
    const disk = setUp(on, {
      files: seeded(note(otherId(1), 'Use pnpm, not npm.', 'suggested')),
    })
    await start($)
    const ui = await $.ui.mount({ ...PANE, surface })

    await ui.press({ key: 'discard-f9e8d7-1' })

    expect(notesOnDisk(disk)).toEqual([])
    expect((await ui.find({ type: 'Text', text: /Keine offenen/ }))?.text).toBe(
      'Keine offenen Vorschläge.'
    )
    await ui.unmount()
  })

  test(`deletes a note and moves one to the team (${surface})`, async ($, on) => {
    const disk = setUp(on, {
      files: seeded(
        note(otherId(1), 'Squash merges only.', 'active'),
        note(otherId(2), 'Tests run headless.', 'active')
      ),
    })
    await start($)
    const ui = await $.ui.mount({ ...PANE, surface })

    await ui.press({ key: 'delete-f9e8d7-1' })
    await ui.press({ key: 'team-f9e8d7-2' })

    expect(teamFiles(disk)).toEqual([
      '20261201-100000-a1b2c3d4~-2-tests-run-headless.md: - Tests run headless.\n',
    ])
    expect(await baton($, 'remember list')).toBe(
      'Keine Notizen und keine Vorschläge.'
    )
    expect((await ui.find({ type: 'Text', text: /Team-Notizen/ }))?.text).toBe(
      'Team-Notizen: 1 in docs/baton'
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
