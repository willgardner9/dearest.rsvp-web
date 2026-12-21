#!/bin/sh
# Test changed-images.sh. The test stops at the first wrong output.
set -eu

script="$(dirname "$0")/changed-images.sh"

# Arguments: the expected value of `web`, the expected value of `sites`,
# then the file paths. There can be no file path.
check() {
  want="web=$1
sites=$2"
  shift 2
  if [ $# -eq 0 ]; then
    got=$(sh "$script" </dev/null)
  else
    got=$(printf '%s\n' "$@" | sh "$script")
  fi
  if [ "$got" != "$want" ]; then
    printf 'FAIL: input: %s\nexpected:\n%s\ngot:\n%s\n' "$*" "$want" "$got" >&2
    exit 1
  fi
}

check false false
check false false README.md docs/a.md
check true false apps/app/src/main.tsx
check false true apps/sites/src/app.tsx
check true true packages/blocks/x.ts
check true true yarn.lock
check true true .github/workflows/ci.yml
check true true apps/app/a apps/sites/b

echo "changed-images: all tests pass"
