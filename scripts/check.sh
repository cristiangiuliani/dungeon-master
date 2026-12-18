#!/bin/bash
# Runs every project check (typecheck, lint, tests, build) with compact output,
# so that whoever reads it (a person, the commit hook or an AI agent) gets one
# line on success and only the failing check's output on failure.
# Exit code: 0 when all pass, 1 when one fails.

cd "$(dirname "$0")/.." || exit 1

tests=""
for check in typecheck lint test build; do
  if ! output=$(npm run -s "$check" 2>&1); then
    rm -rf dist
    echo "FAILED: npm run $check"
    grep -v '^npm notice' <<<"$output" | tail -40
    exit 1
  fi
  if [ "$check" = test ]; then
    tests=$(grep -Eo 'Tests +[0-9]+ passed' <<<"$output" | grep -Eo '[0-9]+')
  fi
done
rm -rf dist
echo "ok: types, lint, ${tests:-?} tests, build"
