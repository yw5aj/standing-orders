#!/bin/sh
# mirror fairness: tools/side.sh bot n
cd "$(dirname "$0")/.." && node tools/play.mjs $1 $1 ${2:-60} 1 --json | tee /tmp/side.$$ | tail -1; grep '^{' /tmp/side.$$ | node -e 'let a=0,n=0;require("fs").readFileSync(0,"utf8").trim().split("\n").forEach(l=>{l=JSON.parse(l);n++;a+=(l.seed%2?1-l.w:l.w)});console.log("side 1 wins",a,"of",n)'; rm /tmp/side.$$
