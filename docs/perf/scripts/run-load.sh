#!/bin/bash
# usage: run-load.sh <main.js path> <label>
cd /Users/eduardsekan/ChristApp/apps/backend; P=/private/tmp/claude-501/perf
for n in 25 50 100; do
  $P/start.sh "$1"; psql "$(cat $P/url)" -qc 'delete from "KingdomRoom"'
  (cd $P && node load-rooms.js $n 20 "$2" 2>&1 | tail -1)
done
