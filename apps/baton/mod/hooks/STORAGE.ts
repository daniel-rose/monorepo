// Where baton keeps its files, inside the project only: personal notes in
// the repository's main checkout (shared by its worktrees), the last handoff
// of each writer in the checkout the session runs in (handoff.fileName).
const STORAGE = {
  dirName: '.baton',
  // The personal notes as a log of changes, one file each (noteLog).
  notesDirName: 'notes',
  // `.baton/.gitignore` ignores the folder itself: no tracked file changes.
  ignoreFileName: '.gitignore',
  ignoreText: '*\n',
  eventVersion: 1,
  // Never written, whatever a path says: instruction files and the folders
  // that hold settings, hooks, skills and the repository itself.
  forbiddenFileNames: ['claude.md', 'agents.md', 'claude.local.md'],
  forbiddenDirNames: ['.claude', '.git'],
} as const

export default STORAGE
