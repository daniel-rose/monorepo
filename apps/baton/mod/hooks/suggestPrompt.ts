import PROMPTS from './PROMPTS'

// The prompt of a suggestion run: the task, the notes kept already, and the
// person's typed messages as one JSON array, so no message can close a
// delimiter and pose as the task.
const suggestPrompt = (
  typed: readonly string[],
  known: readonly string[]
): string =>
  [
    PROMPTS.suggestTask,
    '',
    'Known notes (JSON array):',
    JSON.stringify(known),
    '',
    'Messages the developer typed (JSON array, oldest first):',
    JSON.stringify(typed),
  ].join('\n')

export default suggestPrompt
