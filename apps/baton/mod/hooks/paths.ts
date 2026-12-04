import STORAGE from './STORAGE'
import type { PathProblem } from './types'

const FORBIDDEN_DIRS: readonly string[] = STORAGE.forbiddenDirNames
const FORBIDDEN_FILES: readonly string[] = STORAGE.forbiddenFileNames

// Whether a path, by its segments below the root, names a place baton never
// writes: an instruction file, or anything in .claude/ or .git/ (any case:
// macOS and Windows file systems ignore it).
const isForbidden = (segments: readonly string[]): boolean => {
  const lower = segments.map(segment => segment.toLowerCase())
  const last = lower.at(-1) ?? ''
  return (
    lower.some(segment => FORBIDDEN_DIRS.includes(segment)) ||
    FORBIDDEN_FILES.includes(last)
  )
}

// The segments of a path relative to the project (team_notes_path), or why
// it cannot be one: absolute, home-relative, or climbing out with `..`.
const relative = (path: string): string[] | { problem: PathProblem } => {
  const spelled = path.trim().replace(/\\/g, '/')
  if (spelled === '') return { problem: 'empty' }
  if (/^(?:\/|~|[A-Za-z]:)/.test(spelled)) return { problem: 'absolute' }
  const segments = spelled
    .split('/')
    .filter(segment => segment !== '' && segment !== '.')
  if (segments.includes('..')) return { problem: 'parent' }
  if (segments.length === 0) return { problem: 'empty' }
  if (isForbidden(segments)) return { problem: 'forbidden' }
  return segments
}

const separatorOf = (root: string): string =>
  root.includes('\\') && !root.includes('/') ? '\\' : '/'

const trimEnd = (root: string, separator: string): string =>
  root.length > 1 && root.endsWith(separator) ? root.slice(0, -1) : root

const join = (root: string, segments: readonly string[]): string => {
  const separator = separatorOf(root)
  const base = trimEnd(root, separator)
  return segments.length === 0
    ? base
    : `${base === separator ? '' : base}${separator}${segments.join(separator)}`
}

// The segments of a resolved path below a resolved root (`$.fs.stat`'s
// `realPath` for both), or undefined when it is the root itself or lies
// outside it, a symbolic link out included.
const below = (realPath: string, realRoot: string): string[] | undefined => {
  const separator = separatorOf(realRoot)
  const root = trimEnd(realRoot, separator)
  const prefix = root === separator ? root : `${root}${separator}`
  if (!realPath.startsWith(prefix) || realPath.length === prefix.length) {
    return undefined
  }
  return realPath.slice(prefix.length).split(separator)
}

// Whether two names in one folder may be the same entry: macOS and Windows
// file systems ignore case, and macOS keeps a name decomposed (NFD). Taken
// as the same where only that differs, so a check errs on refusing.
const isSameName = (a: string, b: string): boolean =>
  a.normalize('NFC').toLowerCase() === b.normalize('NFC').toLowerCase()

// Whether a resolved root lies in a folder baton never writes in: a
// repository inside .claude/ (`~/.claude` kept as a repository, a
// marketplace's clone) or .git/.
const isForbiddenRoot = (realRoot: string): boolean =>
  realRoot
    .split(/[\\/]/)
    .some(segment => FORBIDDEN_DIRS.includes(segment.toLowerCase()))

const paths = {
  isForbidden,
  isForbiddenRoot,
  isSameName,
  relative,
  join,
  below,
}

export default paths
