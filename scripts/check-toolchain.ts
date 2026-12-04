const MIN_BUN_VERSION = '1.4.4-canary.1'

if (Bun.semver.order(Bun.version, MIN_BUN_VERSION) < 0) {
  throw new Error(`Expected Bun >=${MIN_BUN_VERSION}; received ${Bun.version} (${Bun.revision}). See README.md.`)
}
