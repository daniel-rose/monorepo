import noteLog from './noteLog'
import TEXT from './TEXT'
import type { Language, Note } from './types'

const line = (note: Note): string => `#${note.label} ${note.text}`

// `/baton remember list`: active notes, then the open suggestions with the
// quote each rests on.
const listNotes = (notes: readonly Note[], language: Language): string => {
  const text = TEXT[language]
  const active = noteLog.withStatus(notes, 'active')
  const suggested = noteLog.withStatus(notes, 'suggested')
  if (active.length === 0 && suggested.length === 0) return text.listEmpty
  const parts: string[] = []
  if (active.length > 0) parts.push(text.listActive, ...active.map(line))
  if (suggested.length > 0) {
    if (parts.length > 0) parts.push('')
    parts.push(
      text.listSuggested,
      ...suggested.map(
        note => `${line(note)}\n   ${text.quote}: „${note.quote ?? ''}“`
      )
    )
  }
  return parts.join('\n')
}

export default listNotes
