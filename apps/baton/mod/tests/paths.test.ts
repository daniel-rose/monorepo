import { expect, test } from 'claude-code/testing'

import batonEngine from './batonEngine'

const { root, setUp, start, baton, notesDir, notesOnDisk, settling } =
  batonEngine

const ID = 'a1b2c3-1'
const TEAM = `${root}/docs/claude-notes.md`

const withNote = async ($: Parameters<typeof start>[0]): Promise<void> => {
  await start($)
  await baton($, 'remember Squash merges only.')
}

const toTeam = (
  $: Parameters<typeof start>[0],
  disk: Parameters<typeof settling>[0]
) => settling(disk, baton($, `remember team ${ID}`))

const MOVED =
  'In docs/claude-notes.md ergänzt (Commit und PR macht ihr selbst):\n- Squash merges only.'
const STILL_THERE = `Aktiv:\n#${ID} Squash merges only.`
const IN_BATON =
  'Die Team-Notizen können nicht in .baton/ liegen, dort stehen die persönlichen.'

test('moves a note into the team notes and shows the line', async ($, on) => {
  const disk = setUp(on, { files: { [TEAM]: '# Notes\n- One\n' } })
  await withNote($)

  expect(await toTeam($, disk)).toBe(MOVED)
  expect(disk.files.get(TEAM)).toBe('# Notes\n- One\n- Squash merges only.\n')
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

    expect(await toTeam($, disk)).toBe('Der Pfad darf kein „..“ enthalten.')
    expect(disk.files.has('/work/notes.md')).toBe(false)
    expect(await baton($, 'remember list')).toBe(STILL_THERE)
  }
)

test(
  'refuses an absolute team path',
  { options: { team_notes_path: '/etc/notes.md' } },
  async ($, on) => {
    const disk = setUp(on)
    await withNote($)

    expect(await toTeam($, disk)).toBe(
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

  expect(await toTeam($, disk)).toBe('Der Pfad führt aus dem Projekt hinaus.')
  expect(disk.files.get('/home/jane/docs/claude-notes.md')).toBe('- Private\n')
  expect(await baton($, 'remember list')).toBe(STILL_THERE)
})

test('refuses a team file that links to CLAUDE.md', async ($, on) => {
  const disk = setUp(on, {
    links: { [TEAM]: `${root}/CLAUDE.md` },
    files: { [`${root}/CLAUDE.md`]: '# Rules\n' },
  })
  await withNote($)

  expect(await toTeam($, disk)).toBe('Der Pfad führt aus dem Projekt hinaus.')
  expect(disk.files.get(`${root}/CLAUDE.md`)).toBe('# Rules\n')
})

test(
  'refuses .claude/ as the team path',
  { options: { team_notes_path: '.claude/rules/notes.md' } },
  async ($, on) => {
    const disk = setUp(on)
    await withNote($)

    expect(await toTeam($, disk)).toBe(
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
  { options: { team_notes_path: '.baton/notes/team.md' } },
  async ($, on) => {
    const disk = setUp(on)
    await withNote($)

    expect(await toTeam($, disk)).toBe(IN_BATON)
    expect(disk.files.has(`${notesDir()}/team.md`)).toBe(false)
    expect(await baton($, 'remember list')).toBe(STILL_THERE)
  }
)

test('refuses a team file that links into .baton/', async ($, on) => {
  const disk = setUp(on, {
    links: { [TEAM]: `${notesDir()}/team.md` },
    files: { [`${notesDir()}/team.md`]: '- Mine\n', [`${root}/docs/a.md`]: '' },
  })
  await withNote($)

  expect(await toTeam($, disk)).toBe(IN_BATON)
  expect(await baton($, 'remember list')).toBe(STILL_THERE)
  expect(disk.files.get(`${notesDir()}/team.md`)).toBe('- Mine\n')
})

test(
  'refuses a team file in the folder .baton links to',
  { options: { team_notes_path: 'data/notes/team.md' } },
  async ($, on) => {
    // .baton is a link to data/ inside the repository: data/notes/ holds
    // the personal notes' change files.
    const disk = setUp(on, {
      links: { [`${root}/.baton`]: `${root}/data` },
      files: { [`${root}/data/.gitignore`]: '*\n' },
    })
    await withNote($)

    expect(await toTeam($, disk)).toBe(IN_BATON)
    expect(disk.files.has(`${root}/data/notes/team.md`)).toBe(false)
    expect(await baton($, 'remember list')).toBe(STILL_THERE)
  }
)

test('finishes a move whose team write went through before', async ($, on) => {
  const disk = setUp(on, { files: { [TEAM]: '- Squash merges only.\n' } })
  await withNote($)

  expect(await toTeam($, disk)).toBe(MOVED)
  expect(disk.files.get(TEAM)).toBe('- Squash merges only.\n')
  expect(await baton($, 'remember list')).toBe(
    'Keine Notizen und keine Vorschläge.'
  )
})

test('keeps a team line another session added before the write', async ($, on) => {
  let reads = 0
  const disk = setUp(on, {
    files: { [TEAM]: '- One\n' },
    onRead: (path, files) => {
      if (path !== TEAM) return
      reads += 1
      if (reads === 2) files.set(path, '- One\n- Two\n')
    },
  })
  await withNote($)

  await toTeam($, disk)

  expect(disk.files.get(TEAM)).toBe('- One\n- Two\n- Squash merges only.\n')
})

test('appends its line again when another session overwrote it', async ($, on) => {
  // The other session read the file before baton's write and writes its own
  // version right after it: baton's line is gone until baton checks.
  let isOverwritten = false
  const disk = setUp(on, {
    files: { [TEAM]: '- One\n' },
    onWrite: (path, files) => {
      if (path !== TEAM || isOverwritten) return
      isOverwritten = true
      void Promise.resolve().then(() => files.set(TEAM, '- One\n- Two\n'))
    },
  })
  await withNote($)

  expect(await toTeam($, disk)).toBe(MOVED)
  expect(disk.files.get(TEAM)).toBe('- One\n- Two\n- Squash merges only.\n')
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

  expect(notesOnDisk(disk, '/work/main').map(({ id }) => id)).toEqual([ID])
  expect(notesOnDisk(disk)).toEqual([])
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
  expect(notesOnDisk(disk)).toEqual([])
})

for (const ignore of ['', '  *  \n', '*\n!notes\n']) {
  test(`saves nothing to .baton/ when its ignore file reads ${JSON.stringify(ignore)}`, async ($, on) => {
    const disk = setUp(on, { files: { [`${root}/.baton/.gitignore`]: ignore } })
    await start($)

    expect(await baton($, 'remember Squash merges only.')).toBe(
      'baton: Fehler, Details im Debug-Log (claude --debug).'
    )
    expect(notesOnDisk(disk)).toEqual([])
    expect(disk.toasts).toContain(
      'baton: .baton/.gitignore ignoriert den Ordner nicht (die letzte Regel muss „*“ sein); baton speichert dort nichts, bis sie es wieder tut.'
    )
  })
}

test('answers the command when only the panel fails to redraw', async ($, on) => {
  setUp(on, {
    files: { [`${root}/.baton/handoff.md`]: 'Body.\n' },
    isReadRefused: path => path === `${root}/.baton/handoff.md`,
  })
  await start($)

  expect(await baton($, 'remember Squash merges only.')).toBe(
    `Notiz #${ID} gespeichert.`
  )
})
