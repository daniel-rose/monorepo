#!/usr/bin/env bash
# Attaches UserHop to its GitHub release and points the updater at it. Runs in
# apps/userhop after multi-semantic-release (.github/workflows/release.yml).
#
#   release-assets.sh check    writes build=true|false, tag and version to
#                              $GITHUB_OUTPUT: true only if the current version
#                              has a release without a DMG yet, so a rerun
#                              repairs a failed upload and else does nothing.
#   release-assets.sh upload   uploads the DMG and the updater archive to the
#                              release $TAG and latest.json to $UPDATER_TAG.
set -euo pipefail

TAG_PREFIX='@daniel-rose/userhop@'
UPDATER_TAG='userhop-updater'
BUNDLE='src-tauri/target/universal-apple-darwin/release/bundle'
ARCHIVE_NAME='UserHop.app.tar.gz'

check() {
  local version tag assets
  version=$(jq -r .version package.json)
  tag="${TAG_PREFIX}${version}"
  if ! assets=$(gh release view "$tag" --json assets --jq '.assets[].name' 2>/dev/null); then
    echo "No release $tag: nothing to build."
    echo "build=false" >>"$GITHUB_OUTPUT"
    return
  fi
  if grep -q '\.dmg$' <<<"$assets"; then
    echo "Release $tag already has its DMG."
    echo "build=false" >>"$GITHUB_OUTPUT"
    return
  fi
  {
    echo "build=true"
    echo "tag=$tag"
    echo "version=$version"
  } >>"$GITHUB_OUTPUT"
}

upload() {
  : "${TAG:?}" "${VERSION:?}"
  local dmg archive url notes latest
  dmg=$(find "$BUNDLE/dmg" -name '*.dmg' | head -n 1)
  archive="$BUNDLE/macos/$ARCHIVE_NAME"
  gh release upload "$TAG" "$dmg" "$archive" "$archive.sig" --clobber

  url=$(gh release view "$TAG" --json assets \
    --jq ".assets[] | select(.name == \"$ARCHIVE_NAME\") | .url")
  notes=$(gh release view "$TAG" --json body --jq .body)
  latest="${RUNNER_TEMP:?}/latest.json"
  # One universal archive serves both architectures.
  jq -n \
    --arg version "$VERSION" \
    --arg notes "$notes" \
    --arg date "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    --arg signature "$(cat "$archive.sig")" \
    --arg url "$url" \
    '{version: $version, notes: $notes, pub_date: $date, platforms: {
      "darwin-aarch64": {signature: $signature, url: $url},
      "darwin-x86_64": {signature: $signature, url: $url}
    }}' >"$latest"

  # A prerelease, so it never becomes the repository's "latest" release.
  if ! gh release view "$UPDATER_TAG" >/dev/null 2>&1; then
    gh release create "$UPDATER_TAG" --prerelease --target "$(git rev-parse HEAD)" \
      --title 'UserHop updates' \
      --notes "Holds latest.json, which points UserHop's updater at its newest release. Not a release itself."
  fi
  gh release upload "$UPDATER_TAG" "$latest" --clobber
}

case "${1:-}" in
  check) check ;;
  upload) upload ;;
  *)
    echo "usage: $0 check|upload" >&2
    exit 2
    ;;
esac
