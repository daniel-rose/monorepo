import { describe, expect, it } from 'vitest'

import paths from '../mod/hooks/paths'

describe('paths.relative', () => {
  it('splits a path below the project', () => {
    expect(paths.relative('docs/claude-notes.md')).toEqual([
      'docs',
      'claude-notes.md',
    ])
    expect(paths.relative('./docs//notes.md')).toEqual(['docs', 'notes.md'])
    expect(paths.relative('docs\\notes.md')).toEqual(['docs', 'notes.md'])
  })

  it.each([
    ['/etc/notes.md', 'absolute'],
    ['~/notes.md', 'absolute'],
    ['C:\\notes.md', 'absolute'],
    ['C:notes.md', 'absolute'],
    ['../notes.md', 'parent'],
    ['docs/../../notes.md', 'parent'],
    ['', 'empty'],
    ['./', 'empty'],
    ['CLAUDE.md', 'forbidden'],
    ['docs/claude.md', 'forbidden'],
    ['AGENTS.md', 'forbidden'],
    ['.claude/rules/notes.md', 'forbidden'],
    ['.Claude/settings.json', 'forbidden'],
    ['.git/hooks/pre-commit', 'forbidden'],
  ])('refuses %s (%s)', (path, problem) => {
    expect(paths.relative(path)).toEqual({ problem })
  })
})

describe('paths.below', () => {
  it('answers the segments under the root', () => {
    expect(paths.below('/repo/docs/notes.md', '/repo')).toEqual([
      'docs',
      'notes.md',
    ])
    expect(paths.below('/repo/docs/notes.md', '/repo/')).toEqual([
      'docs',
      'notes.md',
    ])
  })

  it('refuses a symbolic link that resolves outside the root', () => {
    // `realPath` of /repo/docs/notes.md -> /home/jane/notes.md
    expect(paths.below('/home/jane/notes.md', '/repo')).toBeUndefined()
  })

  it('refuses a sibling sharing the root as a prefix', () => {
    expect(paths.below('/repository/notes.md', '/repo')).toBeUndefined()
  })

  it('refuses the root itself', () => {
    expect(paths.below('/repo', '/repo')).toBeUndefined()
  })

  it('reads Windows paths', () => {
    expect(paths.below('C:\\repo\\docs\\n.md', 'C:\\repo')).toEqual([
      'docs',
      'n.md',
    ])
  })
})

describe('paths.isForbidden', () => {
  it('refuses a link inside the root that ends at CLAUDE.md', () => {
    // docs/claude-notes.md -> ../CLAUDE.md resolves to the root's CLAUDE.md
    const segments = paths.below('/repo/CLAUDE.md', '/repo') ?? []

    expect(paths.isForbidden(segments)).toBe(true)
  })

  it('leaves an ordinary file alone', () => {
    expect(paths.isForbidden(['docs', 'claude-notes.md'])).toBe(false)
  })
})

describe('paths.join', () => {
  it('joins with the root’s separator', () => {
    expect(paths.join('/repo', ['.baton', 'notes.json'])).toBe(
      '/repo/.baton/notes.json'
    )
    expect(paths.join('C:\\repo', ['.baton'])).toBe('C:\\repo\\.baton')
    expect(paths.join('/', ['x'])).toBe('/x')
  })
})
