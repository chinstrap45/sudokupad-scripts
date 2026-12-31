#!/usr/bin/env bash
# Shell, not `fileIssue` of live/issues.mjs, which does the same: this also reports a failed Node setup.
# A failed list stops the script: filing blind could duplicate.
set -euo pipefail
list=$(gh issue list --repo "$GITHUB_REPOSITORY" --state open --limit 200 --json number,title --jq '.[] | "\(.number)\t\(.title)"')
number=$(awk -F '\t' '$2 == ENVIRON["TITLE"] { print $1; exit }' <<< "$list")
if [ -n "$number" ]; then
  if [ -n "${COMMENT:-}" ]; then gh issue comment "$number" --repo "$GITHUB_REPOSITORY" --body "$COMMENT"; fi
  exit 0
fi
gh issue create --repo "$GITHUB_REPOSITORY" --label bug,needs-info --title "$TITLE" --body "$BODY"$'\n\n## Blocked by\n\n- None — can start immediately.'
