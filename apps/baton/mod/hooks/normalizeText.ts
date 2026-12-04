// Collapses every run of whitespace to one space and trims: how a quote is
// compared with a typed message, and a note with the notes already kept.
const normalizeText = (text: string): string => text.replace(/\s+/g, ' ').trim()

export default normalizeText
