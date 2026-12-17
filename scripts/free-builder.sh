#!/bin/sh
# Runs one work package with opencode and a free model, for the band between 50% and 70% of the
# weekly usage limit (HARNESS.md). The brief is build-state/<package>.brief.md; the output goes to
# build-state/<package>.log. Usage: scripts/free-builder.sh <package> [model] [--continue]
set -e
cd "$(dirname "$0")/.."
package=$1
model=${2:-big-pickle}
brief="build-state/$package.brief.md"
[ -f "$brief" ] || { echo "no brief: $brief" >&2; exit 1; }
[ "$3" = "--continue" ] && more="--continue" || more=""
opencode run --auto $more --title "$package" -m "opencode/$model" "$(cat "$brief")" > "build-state/$package.log" 2>&1
tail -40 "build-state/$package.log"
