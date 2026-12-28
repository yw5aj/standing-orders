#!/bin/bash
# play5.sh DESIGN OUT N SEED PAIR CELLS   PAIR = MS | MF | SF; only the bot pairings that differ: MS mm ms, MF mm ms sm ss, SF mm sm
Q=/home/claude/balance_study/league; R=$Q/f5/league/room; n() { [ $1 = m ] && echo main || echo second; }
case $5 in MS) x=man; y=slow; C="mm ms";; MF) x=man; y=fall; C="mm ms sm ss";; SF) x=slow; y=fall; C="mm sm";; esac; P=""
for c in ${6:-$C}; do P="$P,$x=$R/${x}_$(n ${c:0:1}).mjs:$y=$R/${y}_$(n ${c:1:1}).mjs"; done
cd $Q/f5/tree; exec nice -n 2 node tools/experiment.mjs --design $Q/$1 --out $Q/$2 --n $3 --seed $4 --workers 2 --pairs "${P:1}"
