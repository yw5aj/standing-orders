#!/bin/bash
# Snapshot of a working tree (default: this repo) on the branch lab, without touching the current branch or index. Prints the commit.
# tools/lab_push.sh [dir]   -> use the hash in the lab page: https://yw5aj.github.io/standing-orders/lab/
set -e; R=/home/claude/nominal; D=${1:-$R}; cd $R; export GIT_INDEX_FILE=$(mktemp -u) 
git read-tree HEAD; git --work-tree="$D" add -A . >/dev/null; T=$(git write-tree); rm -f "$GIT_INDEX_FILE"; unset GIT_INDEX_FILE
C=$(git commit-tree $T -p HEAD -m "lab snapshot"); git push -qf origin $C:refs/heads/lab-$(echo $C | cut -c1-8); echo $C
