import notesFile from './notesFile'
import TEXT from './TEXT'
import type { Language, Note, NotesFile } from './types'

const line = (note: Note): string => `#${note.id} ${note.text}`

// `/baton remember list`: active notes, then the open suggestions with the
// quote each rests on.
const listNotes = (file: NotesFile, language: Language): string => {
  const text = TEXT[language]
  const active = notesFile.withStatus(file, 'active')
  const suggested = notesFile.withStatus(file, 'suggested')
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
