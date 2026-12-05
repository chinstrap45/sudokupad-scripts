#!/bin/sh
# Dev-push gate (#1328, #1531): a push that updates refs/heads/dev, where work lands, runs `npm test` and `npm run lint` first. Any other push passes through,
# one to main included: a promotion only moves main to a commit this gate passed. The file keeps its first name, which installed wrappers run.
# The suites read the working tree, so the pushed commit must be the checked-out HEAD and the tracked files clean.
# Git exports GIT_DIR (and friends) to a hook run from a linked worktree; the suites build their own repos, so they must not inherit it.
zero=0000000000000000000000000000000000000000
head=$(git rev-parse HEAD) || exit 1
while read -r _ local_sha remote_ref _; do
  [ "$remote_ref" = refs/heads/dev ] || continue
  [ "$local_sha" = "$zero" ] && continue
  if [ "$local_sha" != "$head" ]; then
    echo "dev-push gate: pushing $local_sha to dev, which is not HEAD ($head); check it out so the tests read it" >&2
    exit 1
  fi
  gate=1
done
[ -n "$gate" ] || exit 0
git diff --quiet HEAD || { echo "dev-push gate: tracked files differ from HEAD; commit or revert them so the tests read what is pushed" >&2; exit 1; }
# Word splitting is wanted: rev-parse prints one variable name per line and unset takes each as an argument.
# shellcheck disable=SC2046
unset $(git rev-parse --local-env-vars)
npm test || { echo "dev-push gate: npm test failed; the push to dev is refused" >&2; exit 1; }
npm run lint || { echo "dev-push gate: npm run lint failed; the push to dev is refused" >&2; exit 1; }
