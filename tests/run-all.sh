#!/usr/bin/env bash
# Run every check from the repository root after rendering the site.
# Reports all failures before exiting.
set -u
cd "$(dirname "$0")/.."
status=0
run() {
  echo "== $*"
  "$@" || { echo "FAILED: $*"; status=1; }
}
for f in tests/check-*.R; do run Rscript "$f"; done
for f in tests/check-*.cjs; do run node "$f"; done
exit $status
