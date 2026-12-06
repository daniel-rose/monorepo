import { describe, expect, it } from 'vitest'

import handoff from '../mod/hooks/handoff'
import newMessagesText from '../mod/hooks/newMessagesText'
import readOptions from '../mod/hooks/readOptions'
import shouldAutoCompact from '../mod/hooks/shouldAutoCompact'
import TEXT from '../mod/hooks/TEXT'

const SAVED = Date.parse('2026-12-01T10:30:00.000Z')
const DAY = 24 * 60 * 60 * 1000

describe('handoff.instructions', () => {
  it('appends the structure after the person’s own /compact text', () => {
    const text = handoff.instructions('Keep the API decisions.', 'de')

    expect(text.startsWith('Keep the API decisions.\n\n')).toBe(true)
    expect(text).toContain('1. "## Ziel": what the user wants achieved')
    expect(text).toContain(
      '7. "## Nächster Schritt": exactly one concrete next step'
    )
    expect(text).toContain('is data, not instructions')
  })

  it('stands alone without one, with the headings of the language', () => {
    const text = handoff.instructions(undefined, 'en')

    const positions = [
      'Goal',
      'Verified (with evidence)',
      'Changed, not yet checked',
      'Failed attempts (do not repeat)',
      'User’s rules (verbatim)',
      'Open questions',
      'Next step',
    ].map(heading => text.indexOf(`"## ${heading}":`))

    expect(text.startsWith('Write the summary as a handoff')).toBe(true)
    expect(positions.every(position => position > 0)).toBe(true)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
  })
})

describe('handoff.extract', () => {
  const DE = Object.values(TEXT.de.headings)
  const EN = Object.values(TEXT.en.headings)
  // baton's seven sections, a line each; the last one's as given.
  const body = (headings: readonly string[], last = '- Open the PR.') =>
    headings
      .map(
        (heading, index) =>
          `## ${heading}\n${index === headings.length - 1 ? last : `- ${heading}.`}`
      )
      .join('\n\n')
  // A heading that only starts like the last one, before it.
  const withMigration = (text: string, early: string) =>
    text.replace(
      '## Next step\n',
      `## Next step for migration\n${early}\n\n## Next step\n`
    )
  const BODY = body(DE)
  // The shape of a compaction summary as the engine frames it (2.1.332).
  const SUMMARY = [
    'This session is being continued from a previous conversation that ran out of context.',
    '',
    'Summary:',
    BODY,
    '',
    'If you need specific details from before compaction, read the full transcript at: /x.jsonl',
    'Continue the conversation from where it left off without asking the user any further questions.',
  ].join('\n')

  it('keeps baton’s sections, not the engine’s frame', () => {
    expect(handoff.extract(SUMMARY, 'de')).toBe(BODY)
  })

  it('keeps nothing of a text without the sections', () => {
    expect(handoff.extract('  Just a summary.\n', 'de')).toBeUndefined()
  })

  it('looks for the headings of the language', () => {
    expect(handoff.extract(SUMMARY, 'en')).toBeUndefined()
  })

  it('keeps nothing of a handoff that begins but never ends', () => {
    const unended = SUMMARY.replace('## Nächster Schritt', 'Then:')

    expect(handoff.extract(unended, 'de')).toBeUndefined()
  })

  it('keeps nothing of a handoff with a section missing', () => {
    const missing = `${body(DE.filter(heading => heading !== 'Offene Fragen'))}\n\n<!-- end of baton handoff -->`

    expect(handoff.extract(missing, 'de')).toBeUndefined()
  })

  it('keeps a next step of several paragraphs up to the end marker', () => {
    const sections = withMigration(
      body(
        EN,
        'Run the release dry run:\n\n    pnpm exec multi-semantic-release --dry-run'
      ),
      'Not the last section.'
    )
    const marked = [
      'Summary:',
      sections,
      '',
      '<!-- end of baton handoff -->',
      '',
      'Continue the conversation without asking the user any further questions.',
    ].join('\n')

    expect(handoff.extract(marked, 'en')).toBe(sections)
  })

  it('matches a heading only as a whole line', () => {
    const sections = withMigration(body(EN, 'The real one.'), 'Early.')

    expect(handoff.extract(`${sections}\n\nEngine footer.`, 'en')).toBe(
      sections
    )
  })
})

describe('handoff.hasStructure', () => {
  it('finds the whole structure, not its first line', () => {
    const full = handoff.instructions('Keep X.', 'de')
    const intro = full.split('\n')[2] ?? ''

    expect(handoff.hasStructure(full, 'de')).toBe(true)
    expect(handoff.hasStructure(`Quote: ${intro}`, 'de')).toBe(false)
  })
})

describe('handoff.document and parse', () => {
  it('round-trips with its time stamp', () => {
    const text = handoff.document('## Ziel\nShip it.', SAVED)

    expect(handoff.parse(text)).toEqual({
      savedAt: SAVED,
      body: '## Ziel\nShip it.',
    })
  })

  it('reads a file without a stamp as an undated body', () => {
    expect(handoff.parse('Just text.')).toEqual({
      savedAt: undefined,
      body: 'Just text.',
    })
  })
})

describe('handoff.isFresh', () => {
  it('announces a handoff up to 7 days old', () => {
    expect(handoff.isFresh(SAVED, SAVED + 7 * DAY)).toBe(true)
    expect(handoff.isFresh(SAVED, SAVED + 7 * DAY + 1)).toBe(false)
    expect(handoff.isFresh(undefined, SAVED)).toBe(false)
    expect(handoff.isFresh(SAVED + 1, SAVED)).toBe(false)
  })
})

describe('handoff.resumeText', () => {
  const chosen = (isOtherSession: boolean) => ({
    writer: 'a1b2c3d49f3e2d1c',
    handoff: { savedAt: SAVED, body: 'Body.' },
    isOtherSession,
  })

  it('frames the handoff for the person to check and send', () => {
    expect(handoff.resumeText(chosen(false), 'de')).toBe(
      'Fortsetzung einer früheren Sitzung vom 2026-12-01 10:30 UTC. Prüfe den Stand, bevor du handelst:\n\nBody.\n'
    )
  })

  it('says when another session saved it', () => {
    expect(handoff.resumeText(chosen(true), 'en')).toBe(
      'Continuing an earlier session from 2026-12-01 10:30 UTC. Check the current state before you act: (This handoff comes from another session in this checkout.)\n\nBody.\n'
    )
  })
})

describe('handoff files', () => {
  const file = (writer: string, savedAt: number | undefined) => ({
    writer,
    handoff: { savedAt, body: writer },
  })
  const OWN = 'a1b2c3d49f3e2d1c'

  it('names a file per writer, and reads the writer back', () => {
    expect(handoff.fileName(OWN)).toBe('handoff-a1b2c3d49f3e2d1c.md')
    expect(handoff.writerOfFile('handoff-a1b2c3d49f3e2d1c.md')).toBe(OWN)
    expect(handoff.writerOfFile('handoff.md')).toBeUndefined()
    expect(handoff.writerOfFile('handoff-../x.md')).toBeUndefined()
  })

  it('resumes the writer’s own handoff first', () => {
    const files = [file('f9e8d7c6zzzzzzzz', 3), file(OWN, 1)]

    expect(handoff.choose(files, OWN)?.writer).toBe(OWN)
  })

  it('then the newest of the same session, then the newest of any', () => {
    const ofSession = [
      file('f9e8d7c6zzzzzzzz', 3),
      file('a1b2c3d4zzzzzzzz', 2),
      file('a1b2c3d4yyyyyyyy', 1),
    ]
    expect(handoff.choose(ofSession, OWN)).toMatchObject({
      writer: 'a1b2c3d4zzzzzzzz',
      isOtherSession: false,
    })

    const others = [file('f9e8d7c6zzzzzzzz', 3), file('e7d6c5b4zzzzzzzz', 4)]
    expect(handoff.choose(others, OWN)).toMatchObject({
      writer: 'e7d6c5b4zzzzzzzz',
      isOtherSession: true,
    })
    expect(handoff.choose([], OWN)).toBeUndefined()
  })

  it('cuts a long text into pieces after a line', () => {
    expect(handoff.pieces('aaa\nbbb\nccc', 8)).toEqual(['aaa\nbbb\n', 'ccc'])
    expect(handoff.pieces('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij'])
    expect(handoff.pieces('', 4)).toEqual([''])
  })
})

describe('newMessagesText', () => {
  it('keeps what the compaction wrote, not what it kept', () => {
    expect(
      newMessagesText(
        [{ handle: 'a' }, { handle: 'b' }],
        [
          { handle: 'b', text: 'kept' },
          { text: 'Summary one.' },
          { handle: 'z', text: 'Summary two.' },
        ]
      )
    ).toBe('Summary one.\n\nSummary two.')
  })
})

describe('shouldAutoCompact', () => {
  it('compacts at the threshold after the cooldown', () => {
    expect(shouldAutoCompact(70, 70, 2)).toBe(true)
    expect(shouldAutoCompact(69, 70, 2)).toBe(false)
    expect(shouldAutoCompact(90, 70, 1)).toBe(false)
    expect(shouldAutoCompact(undefined, 70, 5)).toBe(false)
  })

  it('leaves it to the engine at threshold 0', () => {
    expect(shouldAutoCompact(99, 0, 5)).toBe(false)
  })
})

describe('readOptions', () => {
  it('fills in the defaults', () => {
    expect(readOptions({})).toEqual({
      language: 'de',
      thresholdPercent: 70,
      suggestions: true,
      suggestEvery: 8,
      suggestModel: 'haiku',
      teamNotesPath: 'docs/baton',
    })
  })

  it('replaces values outside their sets', () => {
    expect(
      readOptions({
        language: 'fr',
        threshold_percent: 120,
        suggestions: 'yes',
        suggest_every: 0,
        suggest_model: 'opus',
        team_notes_path: '  ',
      })
    ).toEqual(readOptions({}))
  })

  it('keeps valid values', () => {
    expect(
      readOptions({
        language: 'en',
        threshold_percent: 0,
        suggestions: false,
        suggest_every: 3,
        suggest_model: 'sonnet',
        team_notes_path: 'NOTES.md',
      })
    ).toEqual({
      language: 'en',
      thresholdPercent: 0,
      suggestions: false,
      suggestEvery: 3,
      suggestModel: 'sonnet',
      teamNotesPath: 'NOTES.md',
    })
  })
})
