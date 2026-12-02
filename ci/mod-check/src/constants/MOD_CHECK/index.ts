const MOD_CHECK = {
  // relative to the repository root
  marketplace: '.claude-plugin/marketplace.json',
  // in each mod's folder
  capabilitiesFile: 'capabilities.json',
  updateFlag: '--update',
} as const

export default MOD_CHECK
