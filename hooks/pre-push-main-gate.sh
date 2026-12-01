#!/bin/sh
# Pre-push gate (#1328): a push that updates refs/heads/main runs `npm test` and `npm run lint` first. Any other push passes through.
# Installed by hooks/install.sh as .git/hooks/pre-push.foreign, which the commit-identity guard's `pre-push` calls before its own check.
# The suites read the working tree, so the pushed commit must be the checked-out HEAD.
zero=0000000000000000000000000000000000000000
head=$(git rev-parse HEAD) || exit 1
while read -r _ local_sha remote_ref _; do
  [ "$remote_ref" = refs/heads/main ] || continue
  [ "$local_sha" = "$zero" ] && continue
  if [ "$local_sha" != "$head" ]; then
    echo "pre-push gate: pushing $local_sha to main, which is not HEAD ($head); check it out so the tests read it" >&2
    exit 1
  fi
  gate=1
done
[ -n "$gate" ] || exit 0
cd "$(git rev-parse --show-toplevel)" || exit 1
npm test || { echo "pre-push gate: npm test failed; the push to main is refused" >&2; exit 1; }
npm run lint || { echo "pre-push gate: npm run lint failed; the push to main is refused" >&2; exit 1; }
