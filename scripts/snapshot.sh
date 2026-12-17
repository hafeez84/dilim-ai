#!/bin/sh
# Saves the whole working tree, committed or not, to the branch wip/snapshot on GitHub, so that
# unfinished work never lives only on this machine. It does not touch main, the index or any file.
# Usage: scripts/snapshot.sh ["note"]
# To take the work up elsewhere: git pull on main, then
#   git restore --source origin/wip/snapshot --worktree -- .
set -e
cd "$(dirname "$0")/.."
tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
cp .git/index "$tmp"
GIT_INDEX_FILE="$tmp" git add -A          # respects .gitignore: no keys, no generated folders
tree=$(GIT_INDEX_FILE="$tmp" git write-tree)
if [ "$tree" = "$(git rev-parse 'HEAD^{tree}')" ]; then
  echo "nothing unfinished: main is the state"
  exit 0
fi
last=$(git rev-parse -q --verify refs/remotes/origin/wip/snapshot || true)
if [ -n "$last" ] && [ "$tree" = "$(git rev-parse "$last^{tree}")" ]; then
  echo "no change since snapshot $(git rev-parse --short "$last")"
  exit 0
fi
# The earlier snapshot is kept as a second parent, so no snapshot is ever overwritten.
if true; then
  commit=$(git commit-tree "$tree" -p HEAD ${last:+-p "$last"} -m "Snapshot of unfinished work, $(date '+%Y-%m-%d %H:%M')${1:+: $1}

Not reviewed and not verified; see build-state/STATE.md for what each file belongs to.

Co-Authored-By: Claude <noreply@anthropic.com>")
fi
git push -q origin "$commit:refs/heads/wip/snapshot"
echo "snapshot $(git rev-parse --short "$commit") pushed to wip/snapshot"
