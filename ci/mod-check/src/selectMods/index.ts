import type { Mod } from '../types.ts'

// The mods named in names, or every mod when names is empty.
const selectMods = (mods: Mod[], names: string[]): Mod[] => {
  if (names.length === 0) return mods

  const unknown = names.filter(name => !mods.some(mod => mod.name === name))
  if (unknown.length > 0) {
    throw new Error(
      `The marketplace lists no mod named ${unknown.join(', ')}. It lists: ${mods.map(mod => mod.name).join(', ')}.`
    )
  }

  return mods.filter(mod => names.includes(mod.name))
}

export default selectMods
