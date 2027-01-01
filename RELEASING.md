# Releasing

Every push to `main` runs [multi-semantic-release](https://www.npmjs.com/package/@anolilab/multi-semantic-release) in `.github/workflows/release.yml`. It releases each package that has relevant Conventional Commits since its last tag and derives the version from them. Existing packages publish to npm through trusted publishing (OIDC) with provenance; no token is needed.

semantic-release pushes the release commit, then the tag, then publishes. If a release stops after the release commit, without the tag, a rerun of the run does nothing: it checks out the old commit, and `main` has moved on. Revert the release commit in a `chore(release)` PR. Merging it starts the release again. Write the revert's commit message and the squash message yourself: the default one quotes the release commit's `[skip ci]`, and the merge would start no release.

## Claude Code plugins

An app that ships a Claude Code plugin keeps it in `mod/` and lists it in `.claude-plugin/marketplace.json`. Its `.releaserc.json` extends the `claude-mod` variant of the shared config, and it has `@daniel-rose/semantic-release-claude-plugin` as a devDependency:

```json
{
  "extends": "@daniel-rose/semantic-release-config/claude-mod"
}
```

Each release of the app then writes its version into `mod/.claude-plugin/plugin.json` and commits it with `package.json` and `CHANGELOG.md`. Claude Code updates an installed plugin only when that version changes.

- The version lives only in `plugin.json`. The marketplace entry has no `version`: Claude Code prefers `plugin.json` without a warning, and the release fails if the entry sets one.
- A new plugin starts with the app's current version in `plugin.json`, so the first release moves it on from there.
- An app that is only a plugin, like `apps/ctxmeter`, is a private package. The release runs multi-semantic-release with `--no-ignore-private`, so it gets versions, tags, a changelog and GitHub releases like the others; `@anolilab/semantic-release-pnpm` skips the npm publish of a private package. Private packages without a release config stay out by path (`--ignore-packages`).

## UserHop (macOS app)

`apps/userhop` is a private package with the default release config: semantic-release gives it a tag, a changelog and a GitHub release, and publishes nothing to npm. The `userhop` job of `release.yml` runs after the release on a macOS runner. If the current version of UserHop has a release without a DMG, it builds the universal app and attaches the DMG, `UserHop.app.tar.gz` and its signature. It then uploads `latest.json`, which the app's updater reads, to the prerelease `userhop-updater`; the job creates that prerelease if it is missing. A rerun of a failed job builds again, because the DMG is still missing.

The job signs the updater archive with the repository secret `TAURI_SIGNING_PRIVATE_KEY`, a Tauri updater key without a password. Its public half is `plugins.updater.pubkey` in `apps/userhop/src-tauri/tauri.conf.json`. Replacing the key cuts off every installed copy from updates: they only accept archives signed with the key they shipped with.

```bash
gh secret set TAURI_SIGNING_PRIVATE_KEY -R daniel-rose/monorepo < ~/.tauri/userhop.key
```

The app is signed ad hoc and not notarized; its README tells users how to open it the first time.

## Publishing a new package

npm trusted publishing (OIDC) cannot create a package, so the first release of a new package goes out with a temporary granular token. The release job sets `PNPM_CONFIG_PROVENANCE` (pnpm 12 ignores `NPM_CONFIG_*`); provenance only needs the job's `id-token: write`, not trusted publishing. Existing packages keep publishing through OIDC in the same run: the setup-node step has no `registry-url`, so the publish plugin keeps each package's OIDC token in that package's own `.npmrc` and cannot reuse it for the new package. The token itself goes into the user `.npmrc` (step "Configure npm token fallback"), because `pnpm publish` ignores a `.npmrc` in a package directory. That step does nothing while the `NPM_TOKEN` secret is unset.

1. Create a granular access token on npmjs.com: scope `@daniel-rose`, read and write, bypass 2FA, expiry 7 days. Store it with `gh secret set NPM_TOKEN -R daniel-rose/monorepo`.
2. Merge the PR that adds the package. The release job publishes `1.0.0` through the token fallback of the publish plugin, with provenance. npm holds this first token publish as a staged publish: the registry shows only a placeholder version `0.0.0-stage` until you approve it with 2FA — `npm stage list @daniel-rose/<package>`, then `npm stage approve <stage-id>`. Afterwards remove the placeholder with your own npm login, not the token: `npm unpublish @daniel-rose/<package>@0.0.0-stage` prompts for the 2FA code (possible within 72 hours; otherwise `npm deprecate` it). Check that `latest` is `1.0.0`, that the tarball contents are right and that the provenance badge shows.
3. Revoke the token and run `gh secret delete NPM_TOKEN`. The workflow can stay as it is: without the secret the fallback step writes nothing.
4. Right before the next release of the package is mergeable, add the trusted publisher: `npm trust github @daniel-rose/<package> --repo daniel-rose/monorepo --file release.yml --allow-publish`. Merge within 48 hours.
5. Check `npm view @daniel-rose/<package> _npmUser`: it must be the GitHub Actions OIDC user. Then set the package to "Require 2FA and disallow tokens".

If the publish in step 2 fails after semantic-release already pushed the release commit and the tag, a rerun does nothing (the tag counts as released). Delete the tag (`git push origin :refs/tags/@daniel-rose/<package>@1.0.0`), revert the release commit in a `chore(release)` PR and merge it once the cause is fixed.

If the publish in step 4 fails because the trust expired or is wrong, find it with `npm trust list @daniel-rose/<package>`, remove it with `npm trust revoke @daniel-rose/<package> --id=<trust-id>`, recreate it with the command above and rerun the release job. As a last resort create a new 7-day token as in step 1.

From January 2027 npm ends direct publishing with granular access tokens that bypass 2FA; stage-only tokens and `npm stage publish` stay supported. Trusted publishers are configured per package and the publish plugin always runs `pnpm publish`, so a new package then needs a manual bootstrap: stage-publish a placeholder version such as `0.0.0-bootstrap.0` under a non-`latest` tag (`npm stage publish --tag bootstrap`), approve it, add the trusted publisher (step 4) and let the release job publish `1.0.0` through OIDC. Do not bootstrap `1.0.0` itself: npm would then have the version without the release commit and tag, and the release job would try to publish it again.
