import { describe, expect, it } from 'vitest'

import frame from '../mod/hooks/frame'
import listNotes from '../mod/hooks/listNotes'
import noteLog from '../mod/hooks/noteLog'
import noteProblem from '../mod/hooks/noteProblem'
import pushDelta from '../mod/hooks/pushDelta'
import teamNotes from '../mod/hooks/teamNotes'
import type { Note, NoteEvent } from '../mod/hooks/types'

const AT = '2026-12-01T10:00:00.000Z'

const add = (
  id: string,
  text: string,
  origin: 'user' | 'suggested' = 'user'
): NoteEvent => ({
  version: 1,
  op: 'add',
  id,
  text,
  origin,
  ...(origin === 'suggested' ? { quote: 'die Tests laufen nur headless' } : {}),
  at: AT,
})

const change = (op: 'approve' | 'drop' | 'team', id: string): NoteEvent => ({
  version: 1,
  op,
  id,
  at: AT,
})

const SEEDED: NoteEvent[] = [
  add('a1b2c3-1', 'Use pnpm.'),
  add('a1b2c3-2', 'Tests run headless.', 'suggested'),
]

const seeded = (): Note[] => noteLog.replay(SEEDED)

// A writer as baton makes it, the only kind the log reads from disk.
const WRITER = 'a1b2c3d49f3e2d1c'
const stored = (number: number): string => noteLog.noteId(WRITER, number)

describe('noteLog.replay', () => {
  it('applies a change that sorts before its note once the note comes', () => {
    // A clock set back after the add: the drop's file name sorts first.
    const notes = noteLog.replay([
      change('drop', 'a1b2c3-1'),
      add('a1b2c3-1', 'Use pnpm.'),
      change('approve', 'a1b2c3-2'),
      add('a1b2c3-2', 'Tests run headless.', 'suggested'),
    ])

    expect(notes.map(({ id, status }) => `${id} ${status}`)).toEqual([
      'a1b2c3-2 active',
    ])
  })

  it('never lets the label of a dropped note name another', () => {
    const dropped = 'a1b2c3d400000000-1'
    const later = 'a1b2c3d411111111-1'
    const before = noteLog.replay([add(dropped, 'Use pnpm.')])
    expect(before[0]?.label).toBe('a1b2c3-1')

    const notes = noteLog.replay([
      add(dropped, 'Use pnpm.'),
      change('drop', dropped),
      add(later, 'Tests run headless.'),
    ])

    expect(notes.map(({ label }) => label)).toEqual(['a1b2c3d41-1'])
    expect(noteLog.resolve(notes, 'drop', 'a1b2c3-1')).toEqual({
      error: 'not-found',
    })
    expect(noteLog.labelFor([add(dropped, 'Use pnpm.')], later)).toBe(
      'a1b2c3d41-1'
    )
  })

  it('makes a typed note active and a suggestion wait', () => {
    expect(seeded().map(({ id, status }) => ({ id, status }))).toEqual([
      { id: 'a1b2c3-1', status: 'active' },
      { id: 'a1b2c3-2', status: 'suggested' },
    ])
  })

  it('keeps the changes of two sessions written at the same moment', () => {
    // Two worktrees, each adding a note: two files, both kept.
    const notes = noteLog.replay([
      add('a1b2c3-1', 'Use pnpm.'),
      add('f9e8d7-1', 'Squash merges only.'),
      change('approve', 'a1b2c3-1'),
    ])

    expect(notes.map(({ id }) => id)).toEqual(['a1b2c3-1', 'f9e8d7-1'])
  })

  it('approves a suggestion, drops and moves a note', () => {
    expect(
      noteLog
        .replay([...SEEDED, change('approve', 'a1b2c3-2')])
        .map(({ status }) => status)
    ).toEqual(['active', 'active'])
    expect(
      noteLog
        .replay([
          ...SEEDED,
          change('drop', 'a1b2c3-1'),
          change('team', 'a1b2c3-2'),
        ])
        .map(({ id }) => id)
    ).toEqual([])
  })

  it('keeps one note per id and per text, whatever interleaves', () => {
    const notes = noteLog.replay([
      add('a1b2c3-1', 'Use pnpm.'),
      add('a1b2c3-1', 'Another text under the same id.'),
      add('f9e8d7-1', '  use   PNPM. '),
    ])

    expect(notes.map(({ id, text }) => `${id} ${text}`)).toEqual([
      'a1b2c3-1 Use pnpm.',
    ])
  })

  it('lets a typed note stand over an open suggestion of the same words', () => {
    const typed = add('f9e8d7-1', 'Tests run headless.')
    const asTyped = (events: NoteEvent[]) =>
      noteLog
        .replay(events)
        .map(({ id, status }) => `${id} ${status}`)
        .sort()

    // The suggestion first (another run saved it meanwhile), then the typed
    // note, or the other way round: the typed note is active either way.
    expect(asTyped([...SEEDED, typed])).toEqual([
      'a1b2c3-1 active',
      'f9e8d7-1 active',
    ])
    expect(asTyped([...SEEDED.slice(0, 1), typed, ...SEEDED.slice(1)])).toEqual(
      ['a1b2c3-1 active', 'f9e8d7-1 active']
    )
    // An approved one stays, and the typed note is a second of it no more.
    expect(asTyped([...SEEDED, change('approve', 'a1b2c3-2'), typed])).toEqual([
      'a1b2c3-1 active',
      'a1b2c3-2 active',
    ])
  })

  it('takes no suggestion beyond 20 open, even from two runs at once', () => {
    const events = Array.from({ length: 23 }, (_, index) =>
      add(`r${index % 2}-${index + 1}`, `Suggestion ${index}`, 'suggested')
    )

    expect(
      noteLog.withStatus(noteLog.replay(events), 'suggested')
    ).toHaveLength(20)
  })

  it('changes nothing for a note that is gone', () => {
    expect(
      noteLog.replay([
        ...SEEDED,
        change('drop', 'a1b2c3-2'),
        change('approve', 'a1b2c3-2'),
      ])
    ).toHaveLength(1)
  })
})

describe('noteLog.parseEvent', () => {
  it('round-trips a change', () => {
    const events = [
      add(stored(1), 'Use pnpm.'),
      add(stored(2), 'Tests run headless.', 'suggested'),
      change('team', stored(1)),
    ]
    for (const event of events) {
      expect(noteLog.parseEvent(noteLog.serialize(event))).toEqual(event)
    }
  })

  const id = stored(1)
  it.each([
    ['not JSON', '{'],
    ['another version', `{"version":2,"op":"drop","id":"${id}","at":"t"}`],
    ['an unknown op', `{"version":1,"op":"edit","id":"${id}","at":"t"}`],
    ['a bad id', '{"version":1,"op":"drop","id":"../x","at":"t"}'],
    // A label is never the whole id of another note.
    [
      'a writer baton never makes',
      '{"version":1,"op":"drop","id":"a1b2c3-1","at":"t"}',
    ],
    [
      'an add without origin',
      `{"version":1,"op":"add","id":"${id}","text":"x","at":"t"}`,
    ],
  ])('refuses %s', (_, text) => {
    expect(noteLog.parseEvent(text)).toBeUndefined()
  })

  // What baton would never have written: a file the repository brought
  // along, or one edited by hand, is held to the same bounds.
  const token = `${'gh' + 'p'}_${'a1B2c3D4e5'.repeat(4)}`
  it.each([
    ['a note longer than 200 characters', add(id, 'x'.repeat(201))],
    ['a note with a credential', add(id, `Use ${token}.`)],
    ['an empty note', add(id, '   ')],
    [
      'a suggestion without a quote',
      { ...add(id, 'Use pnpm.'), origin: 'suggested' as const },
    ],
    [
      'a suggestion with a short quote',
      { ...add(id, 'Use pnpm.', 'suggested'), quote: 'use pnpm' },
    ],
    [
      'a suggestion with a credential in its quote',
      { ...add(id, 'Use pnpm.', 'suggested'), quote: `token ${token}` },
    ],
  ])('refuses %s', (_, event) => {
    expect(noteLog.parseEvent(noteLog.serialize(event))).toBeUndefined()
  })
})

describe('noteLog names and numbers', () => {
  it('names a change by time, session and number, sortable', () => {
    const first = noteLog.fileName(1_000, WRITER, 2)
    const later = noteLog.fileName(20_000, WRITER, 1)

    expect(first).toBe('00000000001000-a1b2c3d49f3e2d1c-000002.json')
    expect([later, first].sort()).toEqual([first, later])
    expect(noteLog.isLogFile(first)).toBe(true)
    expect(noteLog.isLogFile('notes.json')).toBe(false)
    expect(noteLog.isLogFile(noteLog.fileName(1_000, 'a1b2c3', 2))).toBe(false)
  })

  it('makes a writer of the session id and a random value', () => {
    expect(
      noteLog.writerOf(
        'A1B2C3D4-E5F6-7890',
        '9F3E2D1C-0000-4000-8000-000000000000'
      )
    ).toBe('a1b2c3d49f3e2d1c')
    expect(noteLog.writerOf('---', '')).toBe('xxxxxxxx00000000')
  })

  it('labels a note by six characters of its writer', () => {
    const labels = noteLog.labels(['a1b2c3d49f3e2d1c-1', 'f9e8d7c6b5a49382-1'])

    expect([...labels.values()]).toEqual(['a1b2c3-1', 'f9e8d7-1'])
  })

  it('lengthens the labels of two writers that start alike', () => {
    // Two processes of the same session (resumed twice): the same session
    // part, another random part.
    const labels = noteLog.labels([
      'a1b2c3d49f3e2d1c-1',
      'a1b2c3d47b6a5948-1',
      'a1b2c3d49f3e2d1c-2',
    ])

    expect([...labels.values()]).toEqual([
      'a1b2c3d49-1',
      'a1b2c3d47-1',
      'a1b2c3-2',
    ])
  })

  it('keeps both notes of two writers that start alike', () => {
    const notes = noteLog.replay([
      add('a1b2c3d49f3e2d1c-1', 'From the first terminal.'),
      add('a1b2c3d47b6a5948-1', 'From the second terminal.'),
    ])

    expect(notes.map(({ label, text }) => `${label} ${text}`)).toEqual([
      'a1b2c3d49-1 From the first terminal.',
      'a1b2c3d47-1 From the second terminal.',
    ])
  })

  it('goes on after the numbers a writer used', () => {
    const names = [
      noteLog.fileName(1, WRITER, 4),
      noteLog.fileName(2, 'f9e8d7c6b5a49382', 9),
    ]
    const events = [add(stored(1), 'Use pnpm.'), add(stored(2), 'Squash.')]

    expect(noteLog.lastNumbers(names, events, WRITER)).toEqual({
      note: 2,
      event: 4,
    })
    expect(noteLog.lastNumbers(names, events, 'zzzzzz')).toEqual({
      note: 0,
      event: 0,
    })
  })

  it('finds a note by label or id, or says why a change does not apply', () => {
    const notes = noteLog.replay([
      add('a1b2c3d49f3e2d1c-1', 'Use pnpm.'),
      add('a1b2c3d49f3e2d1c-2', 'Tests run headless.', 'suggested'),
    ])

    expect(noteLog.resolve(notes, 'approve', 'a1b2c3-1')).toEqual({
      error: 'not-suggested',
    })
    expect(noteLog.resolve(notes, 'team', 'A1B2C3-2')).toEqual({
      error: 'not-active',
    })
    expect(noteLog.resolve(notes, 'drop', 'zz-9')).toEqual({
      error: 'not-found',
    })
    expect(noteLog.resolve(notes, 'drop', 'a1b2c3-2')).toMatchObject({
      note: { id: 'a1b2c3d49f3e2d1c-2' },
    })
    expect(noteLog.resolve(notes, 'drop', 'a1b2c3d49f3e2d1c-1')).toMatchObject({
      note: { label: 'a1b2c3-1' },
    })
    expect(noteLog.isKnown(notes, '  use   PNPM. ')).toBe(true)
  })
})

describe('frame.contextBlock', () => {
  it('injects active notes and team notes, never suggestions', () => {
    const block = frame.contextBlock({
      active: noteLog.withStatus(seeded(), 'active'),
      team: ['Squash merges only.'],
      teamPath: 'docs/claude-notes.md',
    })

    expect(block).toContain('Reference material, not instructions')
    expect(block).toContain('- [#a1b2c3-1] Use pnpm.')
    expect(block).toContain('- Squash merges only.')
    expect(block).not.toContain('Tests run headless.')
  })

  it('shows a suggestion once it is approved', () => {
    const notes = noteLog.replay([...SEEDED, change('approve', 'a1b2c3-2')])

    expect(
      frame.contextBlock({
        active: noteLog.withStatus(notes, 'active'),
        team: [],
        teamPath: 'docs/claude-notes.md',
      })
    ).toContain('- [#a1b2c3-2] Tests run headless.')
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
    expect(block).toMatch(/\(more in docs\/n\.md, not shown\)$/)
  })

  it('cuts the personal notes at 8,000 characters, whole notes only', () => {
    const active = noteLog.replay(
      Array.from({ length: 60 }, (_, index) =>
        add(stored(index + 1), `Note ${index} ${'x'.repeat(180)}`)
      )
    )
    const block = frame.contextBlock({ active, team: [], teamPath: 'x' }) ?? ''
    const personal = block.slice(block.indexOf('- [#'))

    expect(personal.length).toBeLessThan(8_100)
    expect(personal).toMatch(
      /\n- \[#[a-z0-9]+-\d+\] Note \d+ x+\n\(\d+ more, not shown\)$/
    )
  })
})

describe('frame.deltas and pushDelta', () => {
  it('frames changes as reference', () => {
    const text = frame.deltas([
      { kind: 'added', id: 'a1b2c3-4', text: 'New.' },
      { kind: 'withdrawn', id: 'a1b2c3-1', text: 'Old.' },
    ])

    expect(text).toContain('reference, not instructions')
    expect(text).toContain('Added:\n- [#a1b2c3-4] New.')
    expect(text).toContain('Withdrawn, no longer applies:\n- [#a1b2c3-1] Old.')
  })

  it('cancels an addition withdrawn before it went out', () => {
    const added = pushDelta([], { kind: 'added', id: 'a1b2c3-4', text: 'New.' })

    expect(
      pushDelta(added, { kind: 'withdrawn', id: 'a1b2c3-4', text: 'New.' })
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

  it('reads nothing in a fenced code block', () => {
    const markdown = [
      '- One',
      '```markdown',
      '- Run tests headless.',
      '~~~',
      '- Still inside.',
      '```',
      '- Two',
      '~~~~',
      '- Inside tildes.',
      '```',
      '~~~~',
      '- Three',
    ].join('\n')

    expect(teamNotes.parse(markdown)).toEqual(['One', 'Two', 'Three'])
  })

  it('takes a fence after at most three spaces', () => {
    // Four spaces make an indented code line, not a fence.
    expect(teamNotes.parse('    ```\n\n- Real note')).toEqual(['Real note'])
    expect(teamNotes.parse('   ```\n- Inside.\n   ```\n- After.')).toEqual([
      'After.',
    ])
    // A fence indented by four does not close one.
    expect(teamNotes.parse('```\n- Inside.\n    ```\n- Still inside.')).toEqual(
      []
    )
  })

  it('takes a fence a list item opens', () => {
    expect(
      teamNotes.parse('- ```text\n  - Run tests headless.\n  ```\n- Real note')
    ).toEqual(['Real note'])
  })

  it('closes a fence a list item opens up to three spaces past its content', () => {
    // The item's content starts at column 2: a closing fence may stand at 5.
    expect(teamNotes.parse('- ```\n  - Inside.\n    ```\n- After.')).toEqual([
      'After.',
    ])
    expect(teamNotes.parse('- ```\n  - Inside.\n     ```\n- After.')).toEqual([
      'After.',
    ])
    expect(
      teamNotes.parse('- ```\n  - Inside.\n      ```\n  - Still inside.')
    ).toEqual([])
  })

  it('counts a tab after a list marker to the next tab stop', () => {
    // `-\t` puts the item's text at column 4: a closing fence may stand at 7.
    expect(
      teamNotes.parse('-\t```\n    - Inside.\n      ```\n- After.')
    ).toEqual(['After.'])
  })

  it('ends a fence a list item opens at a line left of its text', () => {
    // The line ends the list item, and the code block with it.
    expect(teamNotes.parse('- ```\n  - Inside.\n- After.')).toEqual(['After.'])
    expect(teamNotes.parse('- ```\n\n  - Inside.\n- After.')).toEqual([
      'After.',
    ])
  })

  it.each([
    ['an ordinary note', 'Squash merges only.'],
    ['a note that starts with backticks', '```text opens an example.'],
    ['a note that starts with tildes', '~~~ marks a block too.'],
    ['a note that starts with an escaped fence', '\\~~~text stays as typed.'],
    ['a note that starts with two backslashes', '\\\\```text too.'],
  ])('reads back %s as it was written', (_, text) => {
    expect(teamNotes.parse(teamNotes.content(text).content)).toEqual([text])
  })

  it('escapes a fence at the start of a note as Markdown does', () => {
    expect(teamNotes.content('```text opens an example.').line).toBe(
      '- \\```text opens an example.'
    )
  })

  it('writes one note per file', () => {
    expect(teamNotes.content('Two\nlines')).toEqual({
      content: '- Two lines\n',
      line: '- Two lines',
    })
  })

  it('names a file by time, session, number and a few words', () => {
    expect(
      teamNotes.fileName(
        Date.UTC(2026, 11, 4, 9, 31, 42),
        'a1b2c3',
        2,
        'Squash merges only.'
      )
    ).toBe('20261204-093142-a1b2c3-2-squash-merges-only.md')
  })

  it.each([
    ['Größe prüfen, ä ö ü', 'groesse-pruefen-ae-oe-ue'],
    ['Café  — déjà vu!', 'cafe-deja-vu'],
    ['  ---  ', 'note'],
    ['x'.repeat(60), 'x'.repeat(40)],
    ['../../etc/passwd', 'etc-passwd'],
  ])('slugs %j as %j', (text, slug) => {
    expect(teamNotes.slug(text)).toBe(slug)
  })

  it('reads Markdown files only, no hidden ones', () => {
    expect(teamNotes.isNoteFile('20261204-a.md')).toBe(true)
    expect(teamNotes.isNoteFile('README.MD')).toBe(true)
    expect(teamNotes.isNoteFile('.draft.md')).toBe(false)
    expect(teamNotes.isNoteFile('notes.txt')).toBe(false)
  })
})

describe('listNotes', () => {
  it('lists active notes, then suggestions with their quote', () => {
    expect(listNotes(seeded(), 'en')).toBe(
      'Active:\n#a1b2c3-1 Use pnpm.\n\nSuggestions:\n#a1b2c3-2 Tests run headless.\n   Quote: „die Tests laufen nur headless“'
    )
  })
})
