#!/bin/sh
# Runs the Playwright suite against a stack of its own (see compose.yml) and
# tears it down after, pass or fail. Extra arguments go to `playwright test`:
#   frontend/e2e/ci/run.sh plan-identity
# Needs Docker, and node_modules installed in frontend/ and backend/.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../../.." && pwd)
work=$(mktemp -d)
export E2E_CONFIG="$work/config.toml" E2E_UID="$(id -u)" E2E_GID="$(id -g)"
"$here/config.e2e.toml.sh" "$repo/backend/config.toml" "$E2E_CONFIG"
compose="docker compose -f $here/compose.yml"

cleanup() {
  status=$?
  if [ "$status" -ne 0 ]; then
    echo "--- backend log (last 60 lines) ---"
    $compose logs --no-color --tail 60 backend || true
  fi
  $compose --profile test down -v --remove-orphans >/dev/null 2>&1 || true
  rm -rf "$work"
  exit "$status"
}
trap cleanup EXIT INT TERM

$compose up -d --wait db backend web
# The seed needs the backend's node_modules (pg), so it runs in its container,
# from inside backend/ (the repo is mounted there).
cp "$here/seed.mjs" "$repo/backend/.e2e-seed.mjs"
$compose exec -T backend node .e2e-seed.mjs
rm -f "$repo/backend/.e2e-seed.mjs"
$compose --profile test run --rm playwright npx playwright test "$@"
