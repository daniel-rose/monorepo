import { describe, expect, it } from 'vitest'

import handoff from '../mod/hooks/handoff'
import newMessagesText from '../mod/hooks/newMessagesText'
import readOptions from '../mod/hooks/readOptions'
import shouldAutoCompact from '../mod/hooks/shouldAutoCompact'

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
  // The shape of a compaction summary as the engine frames it (2.1.332).
  const SUMMARY = [
    'This session is being continued from a previous conversation that ran out of context.',
    '',
    'Summary:',
    '## Ziel',
    'Ship baton.',
    '',
    '## Verifiziert (mit Nachweis)',
    '- Tests pass (pnpm test:unit:ci).',
    '',
    '## Nächster Schritt',
    '- Open the PR.',
    '',
    'If you need specific details from before compaction, read the full transcript at: /x.jsonl',
    'Continue the conversation from where it left off without asking the user any further questions.',
  ].join('\n')

  it('keeps baton’s sections, not the engine’s frame', () => {
    expect(handoff.extract(SUMMARY, 'de')).toBe(
      '## Ziel\nShip baton.\n\n## Verifiziert (mit Nachweis)\n- Tests pass (pnpm test:unit:ci).\n\n## Nächster Schritt\n- Open the PR.'
    )
  })

  it('keeps a text without the sections as it is', () => {
    expect(handoff.extract('  Just a summary.\n', 'de')).toBe('Just a summary.')
  })

  it('looks for the headings of the language', () => {
    expect(handoff.extract(SUMMARY, 'en')).toBe(SUMMARY)
  })

  it('keeps nothing of a handoff that begins but never ends', () => {
    const unended = SUMMARY.replace('## Nächster Schritt', 'Then:')

    expect(handoff.extract(unended, 'de')).toBeUndefined()
  })

  it('keeps a next step of several paragraphs up to the end marker', () => {
    const marked = [
      'Summary:',
      '## Goal',
      'Ship baton.',
      '',
      '## Next step for migration',
      'Not the last section.',
      '',
      '## Next step',
      'Run the release dry run:',
      '',
      '    pnpm exec multi-semantic-release --dry-run',
      '',
      '<!-- end of baton handoff -->',
      '',
      'Continue the conversation without asking the user any further questions.',
    ].join('\n')

    expect(handoff.extract(marked, 'en')).toBe(
      [
        '## Goal',
        'Ship baton.',
        '',
        '## Next step for migration',
        'Not the last section.',
        '',
        '## Next step',
        'Run the release dry run:',
        '',
        '    pnpm exec multi-semantic-release --dry-run',
      ].join('\n')
    )
  })

  it('matches a heading only as a whole line', () => {
    const text = [
      '## Goal',
      'Ship.',
      '',
      '## Next step for migration',
      'Early.',
      '',
      '## Next step',
      'The real one.',
      '',
      'Engine footer.',
    ].join('\n')

    expect(handoff.extract(text, 'en')).toBe(
      '## Goal\nShip.\n\n## Next step for migration\nEarly.\n\n## Next step\nThe real one.'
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
  it('frames the handoff for the person to check and send', () => {
    expect(handoff.resumeText({ savedAt: SAVED, body: 'Body.' }, 'de')).toBe(
      'Fortsetzung einer früheren Sitzung vom 2026-12-01 10:30 UTC. Prüfe den Stand, bevor du handelst:\n\nBody.\n'
    )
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
      teamNotesPath: 'docs/claude-notes.md',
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
