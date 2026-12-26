#!/bin/sh
# Dev-push gate: a push that updates refs/heads/dev runs `npm test` and `npm run lint` first. A push that updates refs/heads/main (a promotion, #2123)
# runs test/version-bump.test.js against the sha main has on the remote, so a changed script with no `npm run release` raise is refused. Any other push passes.
# The file keeps its first name, which installed wrappers run.
# The suites read the working tree, so the pushed commit must be the checked-out HEAD and the tracked files clean.
# Git exports GIT_DIR to a hook run from a linked worktree; the suites build their own repos, so they must not inherit it.
zero=0000000000000000000000000000000000000000
head=$(git rev-parse HEAD) || exit 1
while read -r _ local_sha remote_ref remote_sha; do
  case "$remote_ref" in refs/heads/dev | refs/heads/main) ;; *) continue ;; esac
  [ "$local_sha" = "$zero" ] && continue
  # A first push of main has no released scripts to be above.
  [ "$remote_ref" = refs/heads/main ] && [ "$remote_sha" = "$zero" ] && continue
  if [ "$local_sha" != "$head" ]; then
    echo "dev-push gate: pushing $local_sha to ${remote_ref#refs/heads/}, which is not HEAD ($head); check it out so the tests read it" >&2
    exit 1
  fi
  if [ "$remote_ref" = refs/heads/dev ]; then gate=1; else released=$remote_sha; fi
done
[ -n "$gate$released" ] || exit 0
git diff --quiet HEAD || { echo "dev-push gate: tracked files differ from HEAD; commit or revert them so the tests read what is pushed" >&2; exit 1; }
# Word splitting is wanted: rev-parse prints one variable name per line and unset takes each as an argument.
# shellcheck disable=SC2046
unset $(git rev-parse --local-env-vars)
if [ -n "$gate" ]; then
  npm test || { echo "dev-push gate: npm test failed; the push to dev is refused" >&2; exit 1; }
  npm run lint || { echo "dev-push gate: npm run lint failed; the push to dev is refused" >&2; exit 1; }
fi
if [ -n "$released" ]; then
  VERSION_BASE_REF=$released npm run test:version-bump || { echo "dev-push gate: a script changed since main without a raised version; run npm run release, commit it, and push again" >&2; exit 1; }
fi
