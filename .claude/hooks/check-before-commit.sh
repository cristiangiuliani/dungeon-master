#!/bin/bash
# PreToolUse hook (Bash): before any `git commit`, run every project check.
# Exit code 2 blocks the command and sends stderr back to Claude.
command=$(jq -r '.tool_input.command // ""')
if ! grep -Eq '(^|[^[:alnum:]_-])git[[:space:]]+([^|;&]*[[:space:]])?commit([[:space:]]|$)' <<<"$command"; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}" || exit 2
for check in typecheck lint test build; do
  if ! output=$(npm run -s "$check" 2>&1); then
    rm -rf dist
    {
      echo "Commit blocked: 'npm run $check' failed. Do not commit: report the failure to the user and ask what to do."
      grep -v '^npm notice' <<<"$output" | tail -40
    } >&2
    exit 2
  fi
done
rm -rf dist
exit 0
