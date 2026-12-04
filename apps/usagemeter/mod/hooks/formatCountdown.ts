import DURATION from './DURATION'
import METER from './METER'

// The time left until a reset, in at most two units, rounded down, a zero
// second unit left out: 1d 19h, 2d, 4h 1m, 37m, <1m.
const formatCountdown = (milliseconds: number): string => {
  if (milliseconds < DURATION.minute) return METER.underAMinute
  const days = Math.floor(milliseconds / DURATION.day)
  const hours = Math.floor((milliseconds % DURATION.day) / DURATION.hour)
  const minutes = Math.floor((milliseconds % DURATION.hour) / DURATION.minute)
  if (days > 0) return hours === 0 ? `${days}d` : `${days}d ${hours}h`
  if (hours > 0) return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`
  return `${minutes}m`
}

export default formatCountdown
