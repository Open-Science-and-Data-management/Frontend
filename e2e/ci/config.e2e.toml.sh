#!/bin/sh
# Writes the backend config for e2e runs: the repo's config.toml with the AI
# mocked (no OpenRouter key, no tokens spent) and RDM sync mocked.
# Usage: config.e2e.toml.sh <backend config.toml> <output>
set -eu
awk '
  /^\[/ { section = $1 }
  section == "[ai]" && /^mock[ \t]*=/ { print "mock = true"; next }
  section == "[rdm]" && /^mock[ \t]*=/ { print "mock = true"; next }
  { print }
' "$1" > "$2"
grep -q "^mock = true" "$2"
