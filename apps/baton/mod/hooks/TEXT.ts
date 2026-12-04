import type {
  HandoffSection,
  Language,
  PathProblem,
  TextProblem,
} from './types'

// What the person reads, and the handoff's headings, per `language`.
const de = {
  commandDescription:
    'baton: Übergabe und Projekt-Notizen (ohne Argument: Panel)',
  argumentHint: '[now|save|resume|remember …]',
  help: [
    '/baton – Panel öffnen',
    '/baton now – jetzt kompaktieren (mit Übergabe-Struktur)',
    '/baton save – Übergabe speichern, ohne zu kompaktieren',
    '/baton resume – letzte Übergabe ins Eingabefeld legen',
    '/baton remember <Text> – persönliche Notiz anlegen',
    '/baton remember list – Notizen und Vorschläge zeigen',
    '/baton remember ok <id> – Vorschlag übernehmen',
    '/baton remember drop <id> – Notiz oder Vorschlag löschen',
    '/baton remember team <id> – Notiz in die Team-Notizen verschieben',
  ].join('\n'),
  paneTitle: 'baton',
  paneOpened: 'Panel geöffnet.',
  paneNotShown: (reason: string) => `Panel nicht sichtbar: ${reason}`,
  context: 'Kontext',
  threshold: (percent: number) =>
    percent === 0
      ? 'Schwelle: nur Auto-Kompaktierung'
      : `Schwelle ${percent} %`,
  unknown: 'unbekannt',
  lastHandoff: 'Letzte Übergabe',
  none: 'keine',
  suggestions: 'Vorschläge',
  noSuggestions: 'Keine offenen Vorschläge.',
  suggestionsFull: 'Vorschläge voll: erst prüfen, dann kommen neue.',
  approve: 'Übernehmen',
  discard: 'Verwerfen',
  notes: 'Notizen',
  noNotes: 'Keine Notizen.',
  delete: 'Löschen',
  toTeam: 'Ins Team',
  team: (count: number, path: string) => `Team-Notizen: ${count} in ${path}`,
  memoryOff:
    'Gedächtnis aus: kein Repository. Die Übergabe-Struktur bleibt aktiv.',
  quote: 'Zitat',
  handoffAvailable: 'Letzte Übergabe vorhanden: /baton resume',
  compacting: 'baton kompaktiert …',
  compactSkipped: (reason: string) => `Kompaktierung übersprungen: ${reason}`,
  saving: 'baton schreibt die Übergabe …',
  saved: (path: string) => `Übergabe gespeichert: ${path}`,
  shown: 'Ohne Repository wird nichts gespeichert. Die Übergabe:',
  saveFailed: (reason: string) => `Keine Übergabe: ${reason}`,
  notTyped:
    'baton ändert Notizen nur auf deinen eigenen Befehl, nicht auf den eines Plugins oder Skripts.',
  noHandoff: 'Keine gespeicherte Übergabe.',
  resumeFilled: 'Übergabe liegt im Eingabefeld. Prüfen, dann abschicken.',
  resumeFailed: 'Das Eingabefeld ist gerade nicht verfügbar.',
  resumeFrame: (date: string) =>
    `Fortsetzung einer früheren Sitzung vom ${date}. Prüfe den Stand, bevor du handelst:`,
  resumeOtherSession:
    '(Diese Übergabe stammt aus einer anderen Sitzung in diesem Checkout.)',
  noteAdded: (id: string) => `Notiz #${id} gespeichert.`,
  noteKnown: 'Diese Notiz gibt es schon.',
  noteApproved: (id: string) => `Vorschlag #${id} übernommen.`,
  noteDropped: (id: string) => `#${id} gelöscht.`,
  noteMoved: (path: string, line: string) =>
    `${path} angelegt (Commit und PR macht ihr selbst):\n${line}`,
  noteInTeam: (path: string, line: string) =>
    `Steht schon in ${path}; die persönliche Notiz ist entfernt:\n${line}`,
  noteErrors: {
    'not-found': (id: string) => `Keine Notiz #${id}.`,
    'not-suggested': (id: string) => `#${id} ist kein offener Vorschlag.`,
    'not-active': (id: string) =>
      `#${id} ist ein Vorschlag: erst übernehmen, dann ins Team.`,
  },
  textProblems: {
    empty: 'Die Notiz ist leer.',
    'too-long': 'Die Notiz ist länger als 200 Zeichen.',
    secret: 'Die Notiz sieht nach einem Zugangsdatum aus und wird verworfen.',
  } satisfies Record<TextProblem, string>,
  pathProblems: {
    empty: 'Der Pfad ist leer.',
    absolute: 'Der Pfad muss relativ zum Projekt sein.',
    parent: 'Der Pfad darf kein „..“ enthalten.',
    forbidden:
      'Dorthin schreibt baton nie (CLAUDE.md, AGENTS.md, .claude/, .git/).',
    outside: 'Der Pfad führt aus dem Projekt hinaus.',
  } satisfies Record<PathProblem, string>,
  ignoreCreated: (path: string) =>
    `${path} angelegt: der Ordner ignoriert sich selbst.`,
  ignoreIneffective: (path: string) =>
    `baton: ${path} ignoriert den Ordner nicht (die letzte Regel muss „*“ sein); baton speichert dort nichts, bis sie es wieder tut.`,
  listEmpty: 'Keine Notizen und keine Vorschläge.',
  listActive: 'Aktiv:',
  listSuggested: 'Vorschläge:',
  suggestionsAdded: (count: number) =>
    `baton: ${count} neue Vorschläge – /baton zum Prüfen`,
  notesUnreadable:
    'Eine Notiz-Datei in .baton/notes/ ist gerade nicht lesbar; baton ändert keine Notiz, bis sie es wieder ist (Details im Debug-Log).',
  teamNotFolder: (path: string) =>
    `${path} ist eine Datei; die Team-Notizen sind ein Ordner mit einer Datei pro Notiz.`,
  teamInBaton:
    'Die Team-Notizen können nicht in .baton/ liegen, dort stehen die persönlichen.',
  failed: 'baton: Fehler, Details im Debug-Log (claude --debug).',
  headings: {
    goal: 'Ziel',
    verified: 'Verifiziert (mit Nachweis)',
    unverified: 'Geändert, aber ungeprüft',
    failed: 'Fehlgeschlagene Versuche (nicht wiederholen)',
    userRules: 'Vorgaben des Nutzers (wörtlich)',
    open: 'Offene Fragen',
    next: 'Nächster Schritt',
  } satisfies Record<HandoffSection, string>,
}

const en: typeof de = {
  commandDescription: 'baton: handoff and project notes (no argument: panel)',
  argumentHint: '[now|save|resume|remember …]',
  help: [
    '/baton – open the panel',
    '/baton now – compact now (with the handoff structure)',
    '/baton save – save a handoff without compacting',
    '/baton resume – put the last handoff into the prompt',
    '/baton remember <text> – add a personal note',
    '/baton remember list – show notes and suggestions',
    '/baton remember ok <id> – approve a suggestion',
    '/baton remember drop <id> – delete a note or suggestion',
    '/baton remember team <id> – move a note to the team notes',
  ].join('\n'),
  paneTitle: 'baton',
  paneOpened: 'Panel opened.',
  paneNotShown: (reason: string) => `Panel not shown: ${reason}`,
  context: 'Context',
  threshold: (percent: number) =>
    percent === 0 ? 'Threshold: auto-compaction only' : `Threshold ${percent}%`,
  unknown: 'unknown',
  lastHandoff: 'Last handoff',
  none: 'none',
  suggestions: 'Suggestions',
  noSuggestions: 'No open suggestions.',
  suggestionsFull: 'Suggestions full: review them, then new ones come.',
  approve: 'Approve',
  discard: 'Discard',
  notes: 'Notes',
  noNotes: 'No notes.',
  delete: 'Delete',
  toTeam: 'To team',
  team: (count: number, path: string) => `Team notes: ${count} in ${path}`,
  memoryOff: 'Memory off: no repository. The handoff structure stays active.',
  quote: 'Quote',
  handoffAvailable: 'Last handoff available: /baton resume',
  compacting: 'baton is compacting …',
  compactSkipped: (reason: string) => `Compaction skipped: ${reason}`,
  saving: 'baton is writing the handoff …',
  saved: (path: string) => `Handoff saved: ${path}`,
  shown: 'Without a repository nothing is saved. The handoff:',
  saveFailed: (reason: string) => `No handoff: ${reason}`,
  notTyped:
    'baton changes notes only on your own command, not on a plugin’s or a script’s.',
  noHandoff: 'No saved handoff.',
  resumeFilled: 'The handoff is in the prompt. Check it, then send it.',
  resumeFailed: 'The prompt is not available right now.',
  resumeFrame: (date: string) =>
    `Continuing an earlier session from ${date}. Check the current state before you act:`,
  resumeOtherSession:
    '(This handoff comes from another session in this checkout.)',
  noteAdded: (id: string) => `Note #${id} saved.`,
  noteKnown: 'That note exists already.',
  noteApproved: (id: string) => `Suggestion #${id} approved.`,
  noteDropped: (id: string) => `#${id} deleted.`,
  noteMoved: (path: string, line: string) =>
    `Created ${path} (commit and PR are yours):\n${line}`,
  noteInTeam: (path: string, line: string) =>
    `Already in ${path}; the personal note is removed:\n${line}`,
  noteErrors: {
    'not-found': (id: string) => `No note #${id}.`,
    'not-suggested': (id: string) => `#${id} is no open suggestion.`,
    'not-active': (id: string) =>
      `#${id} is a suggestion: approve it first, then move it.`,
  },
  textProblems: {
    empty: 'The note is empty.',
    'too-long': 'The note is longer than 200 characters.',
    secret: 'The note looks like a credential and is discarded.',
  },
  pathProblems: {
    empty: 'The path is empty.',
    absolute: 'The path must be relative to the project.',
    parent: 'The path must not contain "..".',
    forbidden:
      'baton never writes there (CLAUDE.md, AGENTS.md, .claude/, .git/).',
    outside: 'The path leads out of the project.',
  },
  ignoreCreated: (path: string) =>
    `Created ${path}: the folder ignores itself.`,
  ignoreIneffective: (path: string) =>
    `baton: ${path} does not ignore the folder (its last rule must be "*"); baton saves nothing there until it does.`,
  listEmpty: 'No notes and no suggestions.',
  listActive: 'Active:',
  listSuggested: 'Suggestions:',
  suggestionsAdded: (count: number) =>
    `baton: ${count} new suggestions – /baton to review`,
  notesUnreadable:
    'A note file in .baton/notes/ cannot be read right now; baton changes no note until it can (details in the debug log).',
  teamNotFolder: (path: string) =>
    `${path} is a file; the team notes are a folder with one file per note.`,
  teamInBaton:
    'The team notes cannot live in .baton/, which holds the personal ones.',
  failed: 'baton: error, details in the debug log (claude --debug).',
  headings: {
    goal: 'Goal',
    verified: 'Verified (with evidence)',
    unverified: 'Changed, not yet checked',
    failed: 'Failed attempts (do not repeat)',
    userRules: 'User’s rules (verbatim)',
    open: 'Open questions',
    next: 'Next step',
  },
}

const TEXT: Record<Language, typeof de> = { de, en }

export default TEXT
