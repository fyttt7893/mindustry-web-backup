#!/bin/bash
# W25-V1c play.sh — GZ final sprint, staged automation.
# Usage: bash /tmp/w25/v1/play.sh <stage>   (p1|p3|p4|p5|p6)
source /tmp/w25/v1/nav.sh
S=W25-V1; AB="agent-browser --session $S"
CTX=/tmp/w25/v1; EV=$CTX/console-evidence.txt
E(){ echo -e "[$(date +%H:%M:%S)] $*" >> $EV; }

stq(){ evr "(()=>{const s=__game.state; const core=s.teams.map[1].cores[0]; return JSON.stringify({w:s.wave,wt:Math.round(s.wavetime),en:s.enemies,cu:core.items.items[0],ld:core.items.items[1],cic:s.stats.coreItemCount,flags:[...s.rules.objectiveFlags],kills:s.stats.enemyUnitsDestroyed,pDuo:s.stats.getPlaced('duo'),pScat:s.stats.getPlaced('scatter'),pWall:s.stats.getPlaced('copper-wall'),pConv:s.stats.getPlaced('conveyor'),pDrill:s.stats.getPlaced('mechanical-drill'),objN:s.rules.objectives.length,winW:s.rules.winWave,ws:s.rules.waveSpacing,waveT:s.rules.waveTimer,waveS:s.rules.waveSending,otm:s.rules.objectiveTimerMultiplier});})()" 2>/dev/null | tail -1 | tr -d '"'; }
bcount(){ evr "(()=>{const n='$1'; let c=0; for(const b of __game.world.builds()){if(String(b.block.name)===n)c++;} return c;})()" 2>/dev/null | tail -1 | tr -d '"'; }
campos(){ evr "(()=>{const c=__game.renderer.camera; return Math.round(c.position.x)+','+Math.round(c.position.y);})()" 2>/dev/null | tail -1 | tr -d '"'; }

# drag mouse by (sx,sy) screen px from current pos (middle button)
pandrag(){
  local sx=$1 sy=$2
  local P=$(evr "(()=>{const i=__game.control.input; return Math.round(i.mouseX||0)+' '+Math.round(i.mouseY||0);})()" 2>/dev/null | tail -1 | tr -d '"')
  local MX=${P% *} MY=${P#* }; [ -z "$MX" ] && { MX=640; MY=360; }
  $AB mouse move $MX $MY >/dev/null 2>&1; sleep 0.1
  $AB mouse down middle >/dev/null 2>&1; sleep 0.15
  $AB mouse move $((MX - sx)) $((MY - sy)) --steps 6 >/dev/null 2>&1 || $AB mouse move $((MX - sx)) $((MY - sy)) >/dev/null 2>&1
  sleep 0.15; $AB mouse up middle >/dev/null 2>&1; sleep 0.25; }

camto(){ # $1=worldX $2=worldY $3=tolWorldPx
  local tx=$1 ty=$2 tol=${3:-24}
  for i in 1 2 3 4 5 6 7 8; do
    local P=$(campos); local cx=${P%,*} cy=${P#*,}
    local dx=$((tx-cx)) dy=$((ty-cy))
    if [ ${dx#-} -le $tol ] && [ ${dy#-} -le $tol ]; then echo "camera at $P ok"; return 0; fi
    local sc=4; local sx=$(( dx * sc )); local sy=$(( -dy * sc ))
    [ $sx -gt 380 ] && sx=380; [ $sx -lt -380 ] && sx=-380
    [ $sy -gt 380 ] && sy=380; [ $sy -lt -380 ] && sy=-380
    pandrag $sx $sy
  done
  echo "camera final: $(campos)"; }

fnd(){ probe 2>/dev/null | python3 -c 'import sys; sys.stdout.write(sys.stdin.read().replace("\\\\n","\n"))' | awk -v pat="$1" 'index($0,pat){print $3}' | head -1; }
selcat(){ for i in 1 2 3; do local XY=$(fnd "{category-$1}"); [ -n "$XY" ] && { click ${XY%,*} ${XY#*,}; sleep 0.5; return 0; }; sleep 0.5; done; echo "ERR selcat $1"; return 1; }
selblock(){ # click block button; button TOGGLES selection -> verify input.block, re-click if needed
  for i in 1 2 3; do
    local XY=$(fnd "{block-$1}"); [ -z "$XY" ] && { sleep 0.5; continue; }
    click ${XY%,*} ${XY#*,}; sleep 0.45
    local B=$(evr "__game.control.input.block&&__game.control.input.block.name" 2>/dev/null|tail -1|tr -d '"')
    if [ "$B" = "$1" ]; then echo "selected: $1"; return 0; fi
    click ${XY%,*} ${XY#*,}; sleep 0.45   # toggle was off -> click again to select
    B=$(evr "__game.control.input.block&&__game.control.input.block.name" 2>/dev/null|tail -1|tr -d '"')
    [ "$B" = "$1" ] && { echo "selected: $1 (2nd click)"; return 0; }
  done
  echo "ERR selblock $1 (got: $B)"; return 1; }

place(){ clicktile $1 $2; sleep 0.25; }
dragline(){
  local A=$(worldscreen $1 $2) B=$(worldscreen $3 $4)
  local ax=${A% *} ay=${A#* } bx=${B% *} by=${B#* }
  $AB mouse move $ax $ay >/dev/null 2>&1; sleep 0.15
  $AB mouse down left >/dev/null 2>&1; sleep 0.12
  $AB mouse move $bx $by --steps 8 >/dev/null 2>&1 || $AB mouse move $bx $by >/dev/null 2>&1
  sleep 0.18; $AB mouse up left >/dev/null 2>&1; sleep 0.2; }
rtap(){
  local XY=$(worldscreen $1 $2)
  $AB mouse move ${XY% *} ${XY#* } >/dev/null 2>&1; sleep 0.25
  $AB mouse down right >/dev/null 2>&1; sleep 0.2; $AB mouse up right >/dev/null 2>&1; sleep 0.3; }

waitbuild(){ local name=$1 n=$2; for i in $(seq 1 60); do local c=$(bcount $name); [ "$c" -ge "$n" ] && { echo "$name=$c ok"; return 0; }; sleep 3; done; echo "TIMEOUT $name=$(bcount $name)<$n"; return 1; }
# functions only (case body stripped)
