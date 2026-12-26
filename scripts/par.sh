#!/bin/sh
# par.sh tag cell cols job1 job2 ... : one browser per job list, run side by side
tag=$1; cell=$2; cols=$3; shift 3; i=0
node scripts/author.mjs >/dev/null && npx esbuild src/index.js --bundle --format=esm --outfile=dist/aivatars.js --log-level=error || exit 1
for j in "$@"; do i=$((i+1)); node scripts/shot.mjs out/$tag$i.jpg $cell $cols "$j" > out/$tag$i.log 2>&1 & done; wait; cat out/$tag*.log | cut -c1-900
