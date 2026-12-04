import COMMAND from './COMMAND'
import normalizeText from './normalizeText'
import type { BatonCommand } from './types'

const BARE = [COMMAND.now, COMMAND.save, COMMAND.resume] as const
// A note id as `/baton remember list` shows it (`a1b2c3-1`), with or
// without its `#`, in any case.
const BY_ID = /^(ok|drop|team) #?([a-z0-9]{1,32}-[1-9]\d{0,8})$/i

const isBare = (word: string): word is (typeof BARE)[number] =>
  (BARE as readonly string[]).includes(word)

const parseRemember = (rest: string): BatonCommand => {
  const words = normalizeText(rest)
  if (words === '') return { kind: 'help' }
  if (words === COMMAND.list) return { kind: COMMAND.list }
  const byId = BY_ID.exec(words)
  if (byId?.[1] !== undefined && byId[2] !== undefined) {
    const id = byId[2].toLowerCase()
    switch (byId[1].toLowerCase()) {
      case COMMAND.ok:
        return { kind: COMMAND.ok, id }
      case COMMAND.drop:
        return { kind: COMMAND.drop, id }
      default:
        return { kind: COMMAND.team, id }
    }
  }
  return { kind: COMMAND.remember, text: rest }
}

// `/baton` with its arguments. Bare, the pane. After `remember` everything is
// the note's text, unless the whole rest is exactly `list` or
// `ok|drop|team <id>`; a word nobody knows asks for the help.
const parseCommand = (args: string): BatonCommand => {
  const line = args.trim()
  if (line === '') return { kind: 'pane' }
  const [word = '', ...words] = line.split(/\s+/)
  if (word === COMMAND.remember) {
    return parseRemember(line.slice(word.length).trim())
  }
  if (isBare(word) && words.length === 0) return { kind: word }
  return { kind: 'help' }
}

export default parseCommand
