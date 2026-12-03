// The windows the meter knows, in the order it draws them before any other,
// and the prefix of one model's weekly window (`seven_day_fable`), which it
// labels by the model.
const WINDOW = {
  known: ['five_hour', 'seven_day'],
  modelPrefix: 'seven_day_',
} as const

export default WINDOW
