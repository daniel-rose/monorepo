import { describe, expect, it } from 'vitest'

import parseCommand from '../mod/hooks/parseCommand'

describe('parseCommand', () => {
  it.each([
    ['', { kind: 'pane' }],
    ['  ', { kind: 'pane' }],
    ['now', { kind: 'now' }],
    ['save', { kind: 'save' }],
    ['resume', { kind: 'resume' }],
    ['remember list', { kind: 'list' }],
    ['remember ok a1b2c3-3', { kind: 'ok', id: 'a1b2c3-3' }],
    ['remember  drop   #a1b2c3-12', { kind: 'drop', id: 'a1b2c3-12' }],
    ['remember team A1B2C3-7', { kind: 'team', id: 'a1b2c3-7' }],
  ])('reads "%s"', (args, command) => {
    expect(parseCommand(args)).toEqual(command)
  })

  it('takes everything after remember as the note', () => {
    expect(parseCommand('remember Nutze pnpm, nicht npm.')).toEqual({
      kind: 'remember',
      text: 'Nutze pnpm, nicht npm.',
    })
  })

  it.each([
    'remember list all notes',
    'remember ok then',
    'remember ok 3',
    'remember ok a1b2c3-0',
    'remember drop a1b2c3-3 and a1b2c3-4',
    'remember team',
  ])('reads "%s" as a note, not as a command', args => {
    expect(parseCommand(args)).toMatchObject({ kind: 'remember' })
  })

  it.each(['remember', 'now please', 'nothing', 'NOW'])(
    'asks for the help on "%s"',
    args => {
      expect(parseCommand(args)).toEqual({ kind: 'help' })
    }
  )
})
