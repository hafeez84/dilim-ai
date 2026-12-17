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
  commit=$(git rev-parse HEAD)            # nothing unfinished: the snapshot is main itself
else
  commit=$(git commit-tree "$tree" -p HEAD -m "Snapshot of unfinished work, $(date '+%Y-%m-%d %H:%M')${1:+: $1}

Not reviewed and not verified; see build-state/STATE.md for what each file belongs to.

Co-Authored-By: Claude <noreply@anthropic.com>")
fi
git push -q -f origin "$commit:refs/heads/wip/snapshot"
echo "snapshot $(git rev-parse --short "$commit") pushed to wip/snapshot"
