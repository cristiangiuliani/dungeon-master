#!/bin/bash
# PreToolUse hook (Bash): before any `git commit`, run every project check.
# Exit code 2 blocks the command and sends stderr back to Claude.
command=$(jq -r '.tool_input.command // ""')
if ! grep -Eq '(^|[^[:alnum:]_-])git[[:space:]]+([^|;&]*[[:space:]])?commit([[:space:]]|$)' <<<"$command"; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}" || exit 2
if ! output=$(scripts/check.sh 2>&1); then
  {
    echo "Commit blocked: a check failed. Do not commit: report the failure to the user and ask what to do."
    echo "$output"
  } >&2
  exit 2
fi
exit 0
