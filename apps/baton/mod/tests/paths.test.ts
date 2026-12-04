import { expect, test } from 'claude-code/testing'

import batonEngine from './batonEngine'

const { root, setUp, start, baton, notesPath } = batonEngine

const withNote = async ($: Parameters<typeof start>[0]): Promise<void> => {
  await start($)
  await baton($, 'remember Squash merges only.')
}

test('moves a note into the team notes and shows the line', async ($, on) => {
  const disk = setUp(on, {
    files: { [`${root}/docs/claude-notes.md`]: '# Notes\n- One\n' },
  })
  await withNote($)

  expect(await baton($, 'remember team 1')).toBe(
    'In docs/claude-notes.md ergänzt (Commit und PR macht ihr selbst):\n- Squash merges only.'
  )
  expect(disk.files.get(`${root}/docs/claude-notes.md`)).toBe(
    '# Notes\n- One\n- Squash merges only.\n'
  )
  expect(await baton($, 'remember list')).toBe(
    'Keine Notizen und keine Vorschläge.'
  )
})

test(
  'refuses a team path with ..',
  { options: { team_notes_path: '../notes.md' } },
  async ($, on) => {
    const disk = setUp(on)
    await withNote($)

    expect(await baton($, 'remember team 1')).toBe(
      'Der Pfad darf kein „..“ enthalten.'
    )
    expect(disk.files.has('/work/notes.md')).toBe(false)
    expect(await baton($, 'remember list')).toBe(
      'Aktiv:\n#1 Squash merges only.'
    )
  }
)

test(
  'refuses an absolute team path',
  { options: { team_notes_path: '/etc/notes.md' } },
  async ($, on) => {
    const disk = setUp(on)
    await withNote($)

    expect(await baton($, 'remember team 1')).toBe(
      'Der Pfad muss relativ zum Projekt sein.'
    )
    expect(disk.files.has('/etc/notes.md')).toBe(false)
  }
)

test('refuses a team path through a link out of the project', async ($, on) => {
  const disk = setUp(on, {
    links: { [`${root}/docs`]: '/home/jane/docs' },
    files: { '/home/jane/docs/claude-notes.md': '- Private\n' },
  })
  await withNote($)

  expect(await baton($, 'remember team 1')).toBe(
    'Der Pfad führt aus dem Projekt hinaus.'
  )
  expect(disk.files.get('/home/jane/docs/claude-notes.md')).toBe('- Private\n')
  expect(await baton($, 'remember list')).toBe('Aktiv:\n#1 Squash merges only.')
})

test('refuses a team file that links to CLAUDE.md', async ($, on) => {
  const disk = setUp(on, {
    links: { [`${root}/docs/claude-notes.md`]: `${root}/CLAUDE.md` },
    files: { [`${root}/CLAUDE.md`]: '# Rules\n' },
  })
  await withNote($)

  expect(await baton($, 'remember team 1')).toBe(
    'Der Pfad führt aus dem Projekt hinaus.'
  )
  expect(disk.files.get(`${root}/CLAUDE.md`)).toBe('# Rules\n')
})

test(
  'refuses .claude/ as the team path',
  { options: { team_notes_path: '.claude/rules/notes.md' } },
  async ($, on) => {
    const disk = setUp(on)
    await withNote($)

    expect(await baton($, 'remember team 1')).toBe(
      'Dorthin schreibt baton nie (CLAUDE.md, AGENTS.md, .claude/, .git/).'
    )
    expect(disk.files.has(`${root}/.claude/rules/notes.md`)).toBe(false)
  }
)

for (const [target, files] of [
  ['to a folder', { '/tmp/elsewhere/kept': 'x' }],
  ['into nothing', {}],
] as const) {
  test(`writes no note through a .baton link out of the project (${target})`, async ($, on) => {
    const disk = setUp(on, {
      links: { [`${root}/.baton`]: '/tmp/elsewhere' },
      files,
    })
    await start($)

    const outside = () =>
      [...disk.files.entries()].filter(([path]) =>
        path.startsWith('/tmp/elsewhere/')
      )
    const before = outside()

    expect(await baton($, 'remember Squash merges only.')).toBe(
      'baton: Fehler, Details im Debug-Log (claude --debug).'
    )
    expect(outside()).toEqual(before)
  })
}

test(
  'refuses team notes in .baton/',
  { options: { team_notes_path: '.baton/notes.json' } },
  async ($, on) => {
    const disk = setUp(on)
    await withNote($)
    const notes = disk.files.get(notesPath())

    expect(await baton($, 'remember team 1')).toBe(
      'Die Team-Notizen können nicht in .baton/ liegen, dort stehen die persönlichen.'
    )
    expect(disk.files.get(notesPath())).toBe(notes)
  }
)

test('refuses a team file that links into .baton/', async ($, on) => {
  const disk = setUp(on, {
    links: { [`${root}/docs/claude-notes.md`]: `${root}/.baton/notes.json` },
  })
  await withNote($)

  expect(await baton($, 'remember team 1')).toBe(
    'Die Team-Notizen können nicht in .baton/ liegen, dort stehen die persönlichen.'
  )
  expect(await baton($, 'remember list')).toBe('Aktiv:\n#1 Squash merges only.')
  expect(disk.files.has(`${root}/docs/claude-notes.md`)).toBe(false)
})

test('finishes a move whose team write went through before', async ($, on) => {
  const disk = setUp(on, {
    files: { [`${root}/docs/claude-notes.md`]: '- Squash merges only.\n' },
  })
  await withNote($)

  expect(await baton($, 'remember team 1')).toBe(
    'In docs/claude-notes.md ergänzt (Commit und PR macht ihr selbst):\n- Squash merges only.'
  )
  expect(disk.files.get(`${root}/docs/claude-notes.md`)).toBe(
    '- Squash merges only.\n'
  )
  expect(await baton($, 'remember list')).toBe(
    'Keine Notizen und keine Vorschläge.'
  )
})

test('writes nothing to .baton/ where its ignore file cannot be placed', async ($, on) => {
  const disk = setUp(on, {
    links: { [`${root}/.baton/.gitignore`]: '/tmp/ignore' },
    files: { '/tmp/ignore': '' },
  })
  await start($)

  await $.session.compact({
    trigger: 'manual',
    messages: [
      { role: 'user', text: 'Build baton.', toolUses: [], handle: 'h1' },
    ],
  })

  expect(disk.files.has(`${root}/.baton/handoff.md`)).toBe(false)
  expect(disk.logs.join('\n')).toContain('refused to write .baton/.gitignore')
})

test('keeps personal notes in the main checkout of a worktree', async ($, on) => {
  const disk = setUp(on, { mainRoot: '/work/main' })
  await start($)

  await baton($, 'remember Squash merges only.')

  expect(disk.files.has(notesPath('/work/main'))).toBe(true)
  expect(disk.files.has(notesPath())).toBe(false)
})

test('keeps nothing outside a repository', async ($, on) => {
  const disk = setUp(on, { isRepo: false })
  await start($)

  expect(await baton($, 'remember Squash merges only.')).toBe(
    'Gedächtnis aus: kein Repository. Die Übergabe-Struktur bleibt aktiv.'
  )
  expect(disk.files.size).toBe(0)
})

test('keeps no note in the worktree when the main checkout is gone', async ($, on) => {
  const disk = setUp(on, { mainRoot: '/work/main', isMainRootMissing: true })
  await start($)

  expect(await baton($, 'remember Squash merges only.')).toBe(
    'Gedächtnis aus: kein Repository. Die Übergabe-Struktur bleibt aktiv.'
  )
  expect(disk.files.has(notesPath())).toBe(false)
})

test('saves nothing to .baton/ when its ignore file ignores nothing', async ($, on) => {
  const disk = setUp(on, { files: { [`${root}/.baton/.gitignore`]: '' } })
  await start($)

  expect(await baton($, 'remember Squash merges only.')).toBe(
    'baton: Fehler, Details im Debug-Log (claude --debug).'
  )
  expect(disk.files.has(notesPath())).toBe(false)
  expect(disk.toasts).toContain(
    'baton: .baton/.gitignore enthält keine Zeile „*“; baton speichert dort nichts, bis sie wieder da ist.'
  )
})

test('keeps a team line another session added meanwhile', async ($, on) => {
  const team = `${root}/docs/claude-notes.md`
  let reads = 0
  const disk = setUp(on, {
    files: { [team]: '- One\n' },
    onRead: (path, files) => {
      if (path !== team) return
      reads += 1
      if (reads === 2) files.set(path, '- One\n- Two\n')
    },
  })
  await withNote($)

  await baton($, 'remember team 1')

  expect(disk.files.get(team)).toBe('- One\n- Two\n- Squash merges only.\n')
})

test('answers the command when only the panel fails to redraw', async ($, on) => {
  setUp(on, {
    files: { [`${root}/.baton/handoff.md`]: 'Body.\n' },
    isReadRefused: path => path === `${root}/.baton/handoff.md`,
  })
  await start($)

  expect(await baton($, 'remember Squash merges only.')).toBe(
    'Notiz #1 gespeichert.'
  )
})
