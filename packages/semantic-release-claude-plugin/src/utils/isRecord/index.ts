// Whether a parsed JSON value is an object (not an array or null).
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export default isRecord
