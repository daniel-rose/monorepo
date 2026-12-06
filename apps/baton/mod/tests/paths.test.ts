import { expect, test } from 'claude-code/testing'

import batonEngine from './batonEngine'

const { root, setUp, start, baton, notesDir, notesOnDisk } = batonEngine
const { teamDir, teamFiles, masked } = batonEngine

const ID = 'a1b2c3-1'
const TEAM = teamDir()
// The session wrote its note as change 1: the team file is its number 2.
const MOVED_NAME = '20261201-100000-a1b2c3d4~-2-squash-merges-only.md'

const withNote = async ($: Parameters<typeof start>[0]): Promise<void> => {
  await start($)
  await baton($, 'remember Squash merges only.')
}

const toTeam = async ($: Parameters<typeof start>[0]) =>
  masked(await baton($, `remember team ${ID}`))

const MOVED = `docs/baton/${MOVED_NAME} angelegt (Commit und PR macht ihr selbst):\n- Squash merges only.`
const STILL_THERE = `Aktiv:\n#${ID} Squash merges only.`
const IN_BATON =
  'Die Team-Notizen können nicht in .baton/ liegen, dort stehen die persönlichen.'
const OUTSIDE = 'Der Pfad führt aus dem Projekt hinaus.'

test('moves a note into the team folder as a file of its own', async ($, on) => {
  const disk = setUp(on, { files: { [`${TEAM}/one.md`]: '# Notes\n- One\n' } })
  await withNote($)

  expect(await toTeam($)).toBe(MOVED)
  expect(teamFiles(disk)).toEqual([
    `${MOVED_NAME}: - Squash merges only.\n`,
    'one.md: # Notes\n- One\n',
  ])
  expect(await baton($, 'remember list')).toBe(
    'Keine Notizen und keine Vorschläge.'
  )
})

test('moves a note that starts like a code fence and still reads it', async ($, on) => {
  const disk = setUp(on)
  await start($)
  await baton($, 'remember ```text opens an example block.')

  expect(await toTeam($)).toContain('\n- \\```text opens an example block.')
  expect(teamFiles(disk).join('')).toContain(
    ': - \\```text opens an example block.\n'
  )
  expect(await batonEngine.context($)).toContain(
    '\n- ```text opens an example block.'
  )
})

test('takes a team line as it was checked, its spaces collapsed', async ($, on) => {
  setUp(on, { files: { [`${TEAM}/wide.md`]: `- A${' '.repeat(200)}B\n` } })
  await start($)

  const block = (await batonEngine.context($)) ?? ''
  expect(block).toContain('\n- A B')
  expect(block).not.toContain('A  ')
})

test('injects every team file, hand-written ones with several items too', async ($, on) => {
  setUp(on, {
    files: {
      [`${TEAM}/a.md`]: '# Rules\n- One\n- Two\n',
      [`${TEAM}/b.md`]: '- Three\n',
      [`${TEAM}/.hidden.md`]: '- Hidden\n',
      [`${TEAM}/c.txt`]: '- Not Markdown\n',
    },
  })
  await start($)

  const block =
    (await $.prompt.context({ blocks: [] })).blocks.find(
      one => one.name === 'baton'
    )?.text ?? ''

  expect(block).toContain('- One\n- Two\n- Three')
  expect(block).not.toContain('Hidden')
  expect(block).not.toContain('Not Markdown')
})

test('keeps both team notes two processes of one session add at the same moment', async ($, on) => {
  // A second terminal resumed the same session: the same session part, the
  // same number, the same second, the same words. It writes its team note
  // as baton writes its own, after both checked the name was free.
  const otherName = '20261201-100000-a1b2c3d4zzzzzzzz-2-squash-merges-only.md'
  const other = `${TEAM}/${otherName}`
  const disk = setUp(on, {
    onWrite: (path, files) => {
      if (path.startsWith(`${TEAM}/`) && path !== other) {
        files.set(other, '- Squash merges only.\n')
      }
    },
  })
  await withNote($)

  expect(await toTeam($)).toBe(MOVED)
  expect(teamFiles(disk)).toEqual([
    `${otherName}: - Squash merges only.\n`,
    `${MOVED_NAME}: - Squash merges only.\n`,
  ])
})

test('finishes a move whose team write went through before', async ($, on) => {
  const disk = setUp(on, {
    files: { [`${TEAM}/earlier.md`]: '- Squash merges only.\n' },
  })
  await withNote($)

  expect(await toTeam($)).toBe(
    'Steht schon in docs/baton; die persönliche Notiz ist entfernt:\n- Squash merges only.'
  )
  expect(teamFiles(disk)).toEqual(['earlier.md: - Squash merges only.\n'])
  expect(await baton($, 'remember list')).toBe(
    'Keine Notizen und keine Vorschläge.'
  )
})

test(
  'refuses a team path that is a file',
  { options: { team_notes_path: 'docs/notes.md' } },
  async ($, on) => {
    const disk = setUp(on, { files: { [`${root}/docs/notes.md`]: '- One\n' } })
    await withNote($)

    expect(await toTeam($)).toBe(
      'docs/notes.md ist eine Datei; die Team-Notizen sind ein Ordner mit einer Datei pro Notiz.'
    )
    expect(disk.files.get(`${root}/docs/notes.md`)).toBe('- One\n')
    expect(await baton($, 'remember list')).toBe(STILL_THERE)
  }
)

test(
  'refuses a team path with ..',
  { options: { team_notes_path: '../notes' } },
  async ($, on) => {
    const disk = setUp(on)
    await withNote($)

    expect(await toTeam($)).toBe('Der Pfad darf kein „..“ enthalten.')
    expect(
      [...disk.files.keys()].filter(path => path.startsWith('/work/notes'))
    ).toEqual([])
    expect(await baton($, 'remember list')).toBe(STILL_THERE)
  }
)

test(
  'refuses an absolute team path',
  { options: { team_notes_path: '/etc/notes' } },
  async ($, on) => {
    const disk = setUp(on)
    await withNote($)

    expect(await toTeam($)).toBe('Der Pfad muss relativ zum Projekt sein.')
    expect(
      [...disk.files.keys()].filter(path => path.startsWith('/etc/'))
    ).toEqual([])
  }
)

test('refuses a team folder through a link out of the project', async ($, on) => {
  const disk = setUp(on, {
    links: { [`${root}/docs`]: '/home/jane/docs' },
    files: { '/home/jane/docs/baton/x.md': '- Private\n' },
  })
  await withNote($)

  expect(await toTeam($)).toBe(OUTSIDE)
  expect(
    [...disk.files.keys()].filter(path => path.startsWith('/home/jane/'))
  ).toEqual(['/home/jane/docs/baton/x.md'])
  expect(await baton($, 'remember list')).toBe(STILL_THERE)
})

test('refuses a team folder that links into .claude/', async ($, on) => {
  const disk = setUp(on, {
    links: { [TEAM]: `${root}/.claude/rules` },
    files: {
      [`${root}/.claude/rules/x.md`]: '# Rules\n',
      [`${root}/docs/a.md`]: '',
    },
  })
  await withNote($)

  expect(await toTeam($)).toBe(OUTSIDE)
  expect(
    [...disk.files.keys()].filter(path => path.startsWith(`${root}/.claude/`))
  ).toEqual([`${root}/.claude/rules/x.md`])
})

test(
  'refuses .claude/ as the team path',
  { options: { team_notes_path: '.claude/rules' } },
  async ($, on) => {
    const disk = setUp(on)
    await withNote($)

    expect(await toTeam($)).toBe(
      'Dorthin schreibt baton nie (CLAUDE.md, AGENTS.md, .claude/, .git/).'
    )
    expect(
      [...disk.files.keys()].filter(path => path.startsWith(`${root}/.claude/`))
    ).toEqual([])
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
  { options: { team_notes_path: '.baton/team' } },
  async ($, on) => {
    const disk = setUp(on)
    await withNote($)

    expect(await toTeam($)).toBe(IN_BATON)
    expect(
      [...disk.files.keys()].filter(path => path.includes('/.baton/team'))
    ).toEqual([])
    expect(await baton($, 'remember list')).toBe(STILL_THERE)
  }
)

test('refuses a team folder that links into .baton/', async ($, on) => {
  const disk = setUp(on, {
    links: { [TEAM]: notesDir() },
    files: { [`${root}/docs/a.md`]: '' },
  })
  await withNote($)
  const before = [...disk.files.keys()]

  expect(await toTeam($)).toBe(IN_BATON)
  expect([...disk.files.keys()]).toEqual(before)
  expect(await baton($, 'remember list')).toBe(STILL_THERE)
})

test('writes nothing through a .baton link inside the project', async ($, on) => {
  // .baton links to docs/, which Git tracks: its ignore file, the notes
  // and the handoff would land among the team's files.
  const disk = setUp(on, {
    links: { [`${root}/.baton`]: `${root}/docs` },
    files: { [`${root}/docs/guide.md`]: '# Guide\n' },
  })
  await start($)

  expect(await baton($, 'remember Squash merges only.')).toBe(
    'baton: Fehler, Details im Debug-Log (claude --debug).'
  )
  await $.session.compact({
    trigger: 'manual',
    messages: [
      { role: 'user', text: 'Build baton.', toolUses: [], handle: 'h1' },
    ],
  })

  expect(
    [...disk.files.keys()].filter(path => path.includes('/docs/'))
  ).toEqual([`${root}/docs/guide.md`])
  expect(disk.logs.join('\n')).toContain('refused to write .baton/.gitignore')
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

  expect(
    [...disk.files.keys()].filter(path => path.startsWith(`${root}/.baton/`))
  ).toEqual([])
  expect(disk.logs.join('\n')).toContain('refused to write .baton/.gitignore')
})

test('keeps personal notes in the main checkout of a worktree', async ($, on) => {
  const disk = setUp(on, { mainRoot: '/work/main' })
  await start($)

  await baton($, 'remember Squash merges only.')

  expect(notesOnDisk(disk, '/work/main').map(({ label }) => label)).toEqual([
    ID,
  ])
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

test('writes through no link into nothing spelled in another case', async ($, on) => {
  // On macOS and Windows `.GITIGNORE` is `.gitignore`: a write to the one
  // would follow the link of the other out of the project. This in-memory
  // file system tells case apart; the check must not rely on that.
  const disk = setUp(on, {
    links: { [`${root}/.baton/.GITIGNORE`]: '/home/jane/.zshenv' },
    files: { [`${root}/.baton/README`]: 'checked in\n' },
  })
  await start($)

  expect(await baton($, 'remember Squash merges only.')).toBe(
    'baton: Fehler, Details im Debug-Log (claude --debug).'
  )
  expect(disk.files.has(`${root}/.baton/.gitignore`)).toBe(false)
  expect(disk.files.has('/home/jane/.zshenv')).toBe(false)
  expect(notesOnDisk(disk)).toEqual([])
  expect(disk.logs.join('\n')).toContain('refused to write .baton/.gitignore')
})

test('keeps no note for a repository inside .claude/', async ($, on) => {
  const disk = setUp(on, { mainRoot: '/home/jane/.claude/plugins/x' })
  await start($)

  expect(await baton($, 'remember Squash merges only.')).toBe(
    'Gedächtnis aus: kein Repository. Die Übergabe-Struktur bleibt aktiv.'
  )
  expect(notesOnDisk(disk, '/home/jane/.claude/plugins/x')).toEqual([])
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
    files: { [`${root}/.baton/handoff-f9e8d7c6zzzzzzzz.md`]: 'Body.\n' },
    isReadRefused: path =>
      path === `${root}/.baton/handoff-f9e8d7c6zzzzzzzz.md`,
  })
  await start($)

  expect(await baton($, 'remember Squash merges only.')).toBe(
    `Notiz #${ID} gespeichert.`
  )
})
