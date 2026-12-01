// The codes of the errors this plugin raises, in semantic-release's style.
const ERROR_CODE = {
  invalidConfig: 'EINVALIDCLAUDEPLUGINCONFIG',
  missingManifest: 'ENOCLAUDEPLUGINMANIFEST',
  invalidManifest: 'EINVALIDCLAUDEPLUGINMANIFEST',
  missingMarketplace: 'ENOCLAUDEMARKETPLACE',
  invalidMarketplace: 'EINVALIDCLAUDEMARKETPLACE',
  missingMarketplaceEntry: 'ENOCLAUDEMARKETPLACEENTRY',
  marketplaceVersion: 'ECLAUDEMARKETPLACEVERSION',
} as const

export default ERROR_CODE
