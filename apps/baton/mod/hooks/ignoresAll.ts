// Whether a .gitignore ignores every file in its folder: its last rule is
// `*`, unindented. A rule after it may take files back (`!notes.json`), and
// Git reads leading spaces as part of a pattern; trailing ones it drops.
// What `.baton/.gitignore` must hold before baton saves there.
const ignoresAll = (gitignore: string): boolean => {
  const rules = gitignore
    .split(/\r?\n/)
    .map(line => line.replace(/ +$/, ''))
    .filter(line => line !== '' && !line.startsWith('#'))
  return rules.at(-1) === '*'
}

export default ignoresAll
