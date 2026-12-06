# Promotion: moving prod to dev

Read this before you promote, or undo a promotion. Work lands on `dev`; `main` is prod, which every installed copy and the homepage
read (`GLOSSARY.md` § Shared: dev, prod, promotion; spec #1529).

## When

On Chris's word only ("promote"), and then with no second confirmation. Nothing else moves `main`: no merge, no auto-ship, no
urgent fix (it goes through `dev`, and its promotion ships whatever else waits there).

## Steps

Run them in this order from any checkout of the repo; none needs `main` checked out. Stop at a refusal and tell Chris the reason.

1. **Fetch**, and hold the one sha every later step names:

   ```
   git fetch origin
   sha=$(git rev-parse origin/dev)
   ```

2. **List what `main` lacks**, commits with the PR each came from:

   ```
   git log --reverse --format='%h %s' origin/main..$sha
   for c in $(git rev-list --reverse origin/main..$sha); do gh api repos/chinstrap45/sudokupad-scripts/commits/$c/pulls --jq '.[] | "#\(.number) \(.title)"'; done | uniq
   ```

   An empty list: say there is nothing to promote, and stop.

3. **Refuse unless `main` is an ancestor of `dev`**:

   ```
   git merge-base --is-ancestor origin/main $sha
   ```

   A non-zero exit means `main` holds a commit `dev` lacks. Report those (`git log --oneline $sha..origin/main`). Nothing is forced.

4. **Refuse unless `dev`'s latest CI run is green**:

   ```
   gh run list --repo chinstrap45/sudokupad-scripts --workflow ci.yml --branch dev --event push --limit 1 --json headSha,status,conclusion,url
   ```

   Green is one run whose `headSha` is `$sha`, `status` `completed` and `conclusion` `success`. Anything else is a refusal that names
   what was read: a failed or cancelled run, one still going, no run, or a latest run for another commit, which says nothing about
   this one.

5. **Fast-forward `main` and push**, naming the sha the checks read:

   ```
   git push origin $sha:refs/heads/main
   ```

   A plain push: git refuses it if it is not a fast-forward. Never add `--force`.

6. **Report** the list from step 2 and the new prod sha (`git fetch origin && git rev-parse origin/main`). The push starts the Pages
   deploy.

## Rollback

A bad promotion is undone on `dev`: revert or fix the commit there, then promote again. `main` is never moved back.
