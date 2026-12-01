// `/baton` and its words. After `remember` everything is the note's text,
// unless the whole rest is exactly `list` or `ok|drop|team <id>`.
const COMMAND = {
  name: 'baton',
  paneId: 'baton',
  now: 'now',
  save: 'save',
  resume: 'resume',
  remember: 'remember',
  list: 'list',
  ok: 'ok',
  drop: 'drop',
  team: 'team',
} as const

export default COMMAND
