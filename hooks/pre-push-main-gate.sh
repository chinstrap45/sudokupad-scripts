#!/bin/sh
# Main-push gate (#1328): a push that updates refs/heads/main runs `npm test` and `npm run lint` first. Any other push passes through.
# The suites read the working tree, so the pushed commit must be the checked-out HEAD and the tracked files clean.
# Git exports GIT_DIR (and friends) to a hook run from a linked worktree; the suites build their own repos, so they must not inherit it.
zero=0000000000000000000000000000000000000000
head=$(git rev-parse HEAD) || exit 1
while read -r _ local_sha remote_ref _; do
  [ "$remote_ref" = refs/heads/main ] || continue
  [ "$local_sha" = "$zero" ] && continue
  if [ "$local_sha" != "$head" ]; then
    echo "main-push gate: pushing $local_sha to main, which is not HEAD ($head); check it out so the tests read it" >&2
    exit 1
  fi
  gate=1
done
[ -n "$gate" ] || exit 0
git diff --quiet HEAD || { echo "main-push gate: tracked files differ from HEAD; commit or revert them so the tests read what is pushed" >&2; exit 1; }
# Word splitting is wanted: rev-parse prints one variable name per line and unset takes each as an argument.
# shellcheck disable=SC2046
unset $(git rev-parse --local-env-vars)
npm test || { echo "main-push gate: npm test failed; the push to main is refused" >&2; exit 1; }
npm run lint || { echo "main-push gate: npm run lint failed; the push to main is refused" >&2; exit 1; }
