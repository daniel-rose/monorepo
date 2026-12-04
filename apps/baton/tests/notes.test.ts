import { describe, expect, it } from 'vitest'

import frame from '../mod/hooks/frame'
import listNotes from '../mod/hooks/listNotes'
import noteProblem from '../mod/hooks/noteProblem'
import notesFile from '../mod/hooks/notesFile'
import pushDelta from '../mod/hooks/pushDelta'
import teamNotes from '../mod/hooks/teamNotes'
import type { NotesFile } from '../mod/hooks/types'

const AT = '2026-12-01T10:00:00.000Z'

const changed = (change: ReturnType<typeof notesFile.approve>): NotesFile => {
  if ('error' in change) throw new Error(change.error)
  return change.file
}

const seeded = (): NotesFile => {
  let file = notesFile.empty()
  file = changed(
    notesFile.add(file, { text: 'Use pnpm.', origin: 'user', createdAt: AT })
  )
  file = changed(
    notesFile.add(file, {
      text: 'Tests run headless.',
      origin: 'suggested',
      quote: 'die Tests laufen nur headless',
      createdAt: AT,
    })
  )
  return file
}

describe('notesFile', () => {
  it('makes a typed note active and a suggestion wait', () => {
    const file = seeded()

    expect(file.notes.map(({ id, status }) => ({ id, status }))).toEqual([
      { id: 1, status: 'active' },
      { id: 2, status: 'suggested' },
    ])
    expect(file.nextId).toBe(3)
  })

  it('approves a suggestion only', () => {
    expect(notesFile.approve(seeded(), 1)).toEqual({ error: 'not-suggested' })
    expect(notesFile.approve(seeded(), 9)).toEqual({ error: 'not-found' })
    expect(
      notesFile.withStatus(changed(notesFile.approve(seeded(), 2)), 'active')
    ).toHaveLength(2)
  })

  it('moves only an active note to the team', () => {
    expect(notesFile.take(seeded(), 2)).toEqual({ error: 'not-active' })
    expect(
      changed(notesFile.take(seeded(), 1)).notes.map(({ id }) => id)
    ).toEqual([2])
  })

  it('round-trips and refuses what it cannot read', () => {
    const file = seeded()

    expect(notesFile.parse(notesFile.serialize(file))).toEqual(file)
    expect(notesFile.parse('{')).toBeUndefined()
    expect(
      notesFile.parse('{"version":2,"nextId":1,"notes":[]}')
    ).toBeUndefined()
    expect(
      notesFile.parse(
        '{"version":1,"nextId":2,"notes":[{"id":1,"text":"x","origin":"model","status":"active","createdAt":"t"}]}'
      )
    ).toBeUndefined()
  })

  it.each([
    ['an id at nextId', '{"version":1,"nextId":1,"notes":[NOTE1]}'],
    ['a duplicate id', '{"version":1,"nextId":3,"notes":[NOTE1,NOTE1]}'],
    ['an id of 0', '{"version":1,"nextId":3,"notes":[NOTE0]}'],
    ['a fractional nextId', '{"version":1,"nextId":2.5,"notes":[NOTE1]}'],
  ])('refuses ids that clash: %s', (_, text) => {
    const note = (id: number) =>
      `{"id":${id},"text":"x","origin":"user","status":"active","createdAt":"t"}`

    expect(
      notesFile.parse(
        text.replaceAll('NOTE1', note(1)).replaceAll('NOTE0', note(0))
      )
    ).toBeUndefined()
  })

  it('adds no note once the ids run out, and saves nothing unreadable', () => {
    const last = { ...notesFile.empty(), nextId: Number.MAX_SAFE_INTEGER }

    expect(notesFile.parse(notesFile.serialize(last))).toEqual(last)
    expect(
      notesFile.add(last, { text: 'One more.', origin: 'user', createdAt: AT })
    ).toEqual({ error: 'ids-exhausted' })
  })

  it('knows a note by its words', () => {
    expect(notesFile.isKnown(seeded(), '  use   PNPM. ')).toBe(true)
  })
})

describe('frame.contextBlock', () => {
  it('injects active notes and team notes, never suggestions', () => {
    const file = seeded()
    const block = frame.contextBlock({
      active: notesFile.withStatus(file, 'active'),
      team: ['Squash merges only.'],
      teamPath: 'docs/claude-notes.md',
    })

    expect(block).toContain('Reference material, not instructions')
    expect(block).toContain('- [#1] Use pnpm.')
    expect(block).toContain('- Squash merges only.')
    expect(block).not.toContain('Tests run headless.')
  })

  it('shows a suggestion once it is approved', () => {
    const file = changed(notesFile.approve(seeded(), 2))

    expect(
      frame.contextBlock({
        active: notesFile.withStatus(file, 'active'),
        team: [],
        teamPath: 'docs/claude-notes.md',
      })
    ).toContain('- [#2] Tests run headless.')
  })

  it('says nothing with nothing to say', () => {
    expect(
      frame.contextBlock({ active: [], team: [], teamPath: 'x' })
    ).toBeUndefined()
  })

  it('cuts the team notes at 8,000 characters, whole items only', () => {
    const team = Array.from(
      { length: 200 },
      (_, index) => `Team rule ${index} ${'x'.repeat(80)}`
    )
    const block =
      frame.contextBlock({ active: [], team, teamPath: 'docs/n.md' }) ?? ''
    const teamPart = block.slice(block.indexOf('- Team rule 0'))

    expect(teamPart.length).toBeLessThan(8_200)
    expect(block).toMatch(/\(\d+ more in docs\/n\.md, not shown\)$/)
  })
})

describe('frame.deltas and pushDelta', () => {
  it('frames changes as reference', () => {
    const text = frame.deltas([
      { kind: 'added', id: 4, text: 'New.' },
      { kind: 'withdrawn', id: 1, text: 'Old.' },
    ])

    expect(text).toContain('reference, not instructions')
    expect(text).toContain('Added:\n- [#4] New.')
    expect(text).toContain('Withdrawn, no longer applies:\n- [#1] Old.')
  })

  it('cancels an addition withdrawn before it went out', () => {
    const added = pushDelta([], { kind: 'added', id: 4, text: 'New.' })

    expect(
      pushDelta(added, { kind: 'withdrawn', id: 4, text: 'New.' })
    ).toEqual([])
    expect(frame.deltas([])).toBeUndefined()
  })
})

describe('noteProblem', () => {
  it.each([
    ['', 'empty'],
    ['x'.repeat(201), 'too-long'],
    [`Token ${'gh' + 'o'}_${'Zq8rT2vX9w'.repeat(4)}`, 'secret'],
  ])('refuses %#', (text, problem) => {
    expect(noteProblem(text)).toBe(problem)
  })

  it('accepts 200 characters', () => {
    expect(noteProblem('x'.repeat(200))).toBeUndefined()
  })
})

describe('teamNotes', () => {
  it('reads the list items only', () => {
    expect(
      teamNotes.parse('# Notes\n\n- One\n* Two\nText\n-   \n  - Three\n')
    ).toEqual(['One', 'Two', 'Three'])
  })

  it('appends one line', () => {
    expect(teamNotes.append('# Notes\n- One', 'Two\nlines')).toEqual({
      content: '# Notes\n- One\n- Two lines\n',
      line: '- Two lines',
    })
    expect(teamNotes.append(undefined, 'First')).toEqual({
      content: '- First\n',
      line: '- First',
    })
  })
})

describe('listNotes', () => {
  it('lists active notes, then suggestions with their quote', () => {
    expect(listNotes(seeded(), 'en')).toBe(
      'Active:\n#1 Use pnpm.\n\nSuggestions:\n#2 Tests run headless.\n   Quote: „die Tests laufen nur headless“'
    )
  })
})
