// Whether a .gitignore holds the line `*`, which ignores everything in its
// folder: what `.baton/.gitignore` must keep before baton saves there.
const ignoresAll = (gitignore: string): boolean =>
  gitignore.split(/\r?\n/).some(line => line.trim() === '*')

export default ignoresAll
