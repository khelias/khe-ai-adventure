#!/bin/bash
# The game's picture layers, two at a time: layers.sh OUT [SAMPLES]. A picture that exists is kept.
cd "$(dirname "$0")"; O=$1; mkdir -p "$O"
P="living street ice shore stage wedding garden finish shop zoo car classroom plane snowhill museum woods podium bets"
run() { while read -r n; do [ -f "$O/$n.png" ] || echo "$n"; done | xargs -P2 -I{} ./one.sh "$O" "${S:-48}" "$1" {}; }
S=$2
{ for p in $P; do echo place.$p.back; done; for p in ice shop zoo car stage; do echo place.$p.front; done
  for s in tall wide; do for j in empty granny pirate official child; do echo room.$s.$j; done; done; } | run 1.7
for c in teal red gold pink blue white; do echo pawn.$c.any; done | run 5
