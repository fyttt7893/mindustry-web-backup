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

case "$1" in
p1)
E "=== [W25-V1c P1] build stage start ==="
echo "state: $(stq)"; E "P1 start: $(stq)"
camto 960 392 30
shot 21-p1-camera-set.png
selcat distribution; selblock conveyor
dragline 126 45 129 45
selcat distribution; selblock router; place 130 45
selblock conveyor; dragline 130 46 130 52
selcat production; selblock mechanical-drill; place 131 44
place 108 44; place 110 46
selcat distribution; selblock conveyor; dragline 110 45 122 45
selblock router; place 123 45
selblock conveyor; dragline 123 46 123 52
selblock router; place 123 53
selblock conveyor; dragline 124 53 125 53
selblock conveyor; dragline 123 54 127 54
selcat turret; selblock duo
rtap 129 53; sleep 0.5
place 129 53; place 131 53
selcat defense; selblock copper-wall
place 133 52; place 134 52; place 135 52; place 136 52; place 137 52; place 138 52
sleep 8
echo "post-build: conv=$(bcount conveyor) router=$(bcount router) drill=$(bcount mechanical-drill) duo=$(bcount duo) wall=$(bcount copper-wall)"
E "P1 post-build: conv=$(bcount conveyor) router=$(bcount router) drill=$(bcount mechanical-drill) duo=$(bcount duo) wall=$(bcount copper-wall)"
shot 22-p1-built.png
E "cmd: state.rules.objectiveFlags (BEFORE ammo router placement)"; E "out: $(evr "[...__game.state.rules.objectiveFlags].join(',')" 2>/dev/null|tail -1|tr -d '"')"
shot 13-duoammo-before.png
echo "--- placing ammo router (130,53)"
selcat distribution; selblock router; place 130 53
waitbuild router 4; waitbuild duo 2; waitbuild copper-wall 6
shot 23-p1-lines-live.png
echo "--- polling resources (cic.copper>=100, core lead>=70)"
for i in $(seq 1 40); do
  cic=$(evr "(__game.state.stats.coreItemCount.copper||0)+' '+(__game.state.stats.coreItemCount.lead||0)" 2>/dev/null | tail -1 | tr -d '"')
  ST=$(stq); ld=$(echo "$ST" | rg -o '"ld":[0-9]+' | rg -o '[0-9]+')
  echo "poll$i: cic=$cic coreLead=$ld flags=$(evr "[...__game.state.rules.objectiveFlags].join(',')" 2>/dev/null|tail -1|tr -d '"')"
  c1=$(echo $cic | cut -d' ' -f1)
  [ "${c1:-0}" -ge 100 ] && [ "${ld:-0}" -ge 70 ] && break
  sleep 15
done
E "P1 resource gate: $(stq)"
E "cmd: state.rules.objectiveFlags (AFTER ammo router, duo fed)"; E "out: $(evr "[...__game.state.rules.objectiveFlags].join(',')" 2>/dev/null|tail -1|tr -d '"')"
shot 13-duoammo-after.png
echo "P1 DONE"; E "=== [W25-V1c P1] end: $(stq) ==="
;;
p3)
E "=== [W25-V1c P3] research scatter + build scatter ==="
echo "state: $(stq)"
$AB press Escape >/dev/null 2>&1; sleep 1
RBTN=$(fnd "{research}"); click ${RBTN%,*} ${RBTN#*,}; sleep 1.5
SCAT=$(evr "(()=>{const out=[];const walk=(el)=>{let vis=true,p=el;while(p){if(p.visible===false){vis=false;break;}p=p.parent;}if(vis&&el.constructor&&el.constructor.name==='ImageButton'&&el.userObject&&el.userObject.content){const c=el.localToStageCoordinates({x:el.width/2,y:el.height/2});if(el.userObject.content.name==='scatter')out.push(Math.round(c.x)+' '+Math.round(c.y));}(el.children||[]).forEach(walk);};walk(__game.scene.root);return out.join(' ');})()" 2>/dev/null | tail -1 | tr -d '"')
echo "scatter node at: $SCAT"
shot 14-scatter-research-dialog.png
$AB mouse move ${SCAT% *} ${SCAT#* } >/dev/null 2>&1; sleep 0.8
click ${SCAT% *} ${SCAT#* }; sleep 0.8
click ${SCAT% *} ${SCAT#* }; sleep 0.8
UNL2=$(evr "(()=>{const c=__game.content.contentMap[1]; const sc=c.find(x=>x.name==='scatter'); return 'unlocked='+sc.unlockedNow();})()" 2>/dev/null | tail -1 | tr -d '"')
echo "scatter research: $UNL2"; E "P3 research: scatter $UNL2"
shot 15-scatter-researched.png
BB=$(fnd "{back}"); click ${BB%,*} ${BB#* }; sleep 0.8
click 525 322; sleep 0.8
E "cmd: state.rules.objectiveFlags (BEFORE scatter placement)"; E "out: $(evr "[...__game.state.rules.objectiveFlags].join(',')" 2>/dev/null|tail -1|tr -d '"')"
shot 14-scatterammo-before.png
selcat turret; selblock scatter; place 126 52
waitbuild scatter 1
echo "scatter placed: $(bcount scatter)"
for i in $(seq 1 30); do
  FL=$(evr "[...__game.state.rules.objectiveFlags].join(',')" 2>/dev/null|tail -1|tr -d '"')
  echo "$FL" | grep -q scatterAmmo && break; sleep 5
done
E "cmd: state.rules.objectiveFlags (AFTER scatter placed+fed)"; E "out: $(evr "[...__game.state.rules.objectiveFlags].join(',')" 2>/dev/null|tail -1|tr -d '"')"
shot 14-scatterammo-after.png
echo "P3 DONE: $(stq)"; E "=== [W25-V1c P3] end: $(stq) ==="
;;
p4)
E "=== [W25-V1c P4] acceleration + capture ==="
echo "state: $(stq)"
evr "__game.state.rules.objectiveTimerMultiplier=1/60" >/dev/null 2>&1
E "cmd: state.rules.objectiveTimerMultiplier=1/60 (transparent acceleration: 4476.52s timer chain -> ~75s)"
echo "otm: $(evr "__game.state.rules.objectiveTimerMultiplier" 2>/dev/null|tail -1|tr -d '"')"
LAST=""
for i in $(seq 1 120); do
  ST=$(stq); FL=$(echo "$ST" | rg -o '"flags":\[[^]]*\]' | head -1)
  if [ "$FL" != "$LAST" ]; then
    echo "tick$i: $FL  $(echo $ST|rg -o '\"w\":[0-9]+,\"wt\":[0-9]+,\"en\":[0-9]+') kills=$(echo $ST|rg -o '\"kills\":[0-9]+')"
    E "P4 chain: $FL $(echo $ST|rg -o '\"w\":[0-9]+,\"wt\":[0-9]+,\"en\":[0-9]+') kills=$(echo $ST|rg -o '\"kills\":[0-9]+')"
    LAST="$FL"
  fi
  echo "$FL" | grep -q allowWaves && break
  sleep 5
done
shot 16-p4-chain-progress.png
E "P4 chain reached allowWaves: $(stq)"
for i in $(seq 1 200); do
  ST=$(stq); W=$(echo "$ST" | rg -o '"w":[0-9]+' | rg -o '[0-9]+' | head -1); EN=$(echo "$ST" | rg -o '"en":[0-9]+' | rg -o '[0-9]+' | head -1)
  if [ "${W:-0}" -ge 10 ]; then echo "wave=$W reached 10"; break; fi
  if [ "${EN:-0}" -eq 0 ]; then
    evr "__game.state.wavetime=0.5" >/dev/null 2>&1
    E "cmd: state.wavetime=0.5 (transparent; wave $W -> next) en=$EN"
    sleep 4
  else
    sleep 3
  fi
done
E "P4 wave forcing done: $(stq)"
CAP=""
for i in $(seq 1 60); do
  CAPT=$(evr "(()=>{const s=__game.state; return JSON.stringify({waves:s.rules.waves,objN:s.rules.objectives.length,sector:s.rules.sector});})()" 2>/dev/null | tail -1 | tr -d '"')
  WAVES=$(echo "$CAPT" | rg -o '"waves":(true|false)' | rg -o 'true|false' | head -1)
  if [ "$WAVES" = "false" ]; then echo "CAPTURED poll$i: $CAPT"; break; fi
  sleep 3
done
echo "capture check: $CAPT"
shot 17-victory.png
E "P4 capture check: $CAPT"
LS=$(evr "localStorage.getItem('sector-captured-serpulo-170')" 2>/dev/null | tail -1 | tr -d '"')
E "cmd: localStorage['sector-captured-serpulo-170']"; E "out: ${LS:-null}"
echo "localStorage capture: ${LS:-null}"
shot 17-victory-announce.png
echo "P4 DONE"; E "=== [W25-V1c P4] end: $(stq) ==="
;;
p5)
E "=== [W25-V1c P5] planet view + frozenForest unlock evidence ==="
$AB press Escape >/dev/null 2>&1; sleep 1
PBTN=$(fnd "{planetmap}"); click ${PBTN%,*} ${PBTN#*,}; sleep 1.5
shot 19-frozenforest-unlocked-planetview.png
PLANET=$(evr "(()=>{const out=[];const walk=(el)=>{let vis=true,p=el;while(p){if(p.visible===false){vis=false;break;}p=p.parent;}if(vis&&el.constructor&&el.constructor.name==='ImageButton'){const c=el.localToStageCoordinates({x:el.width/2,y:el.height/2});let n='?';try{n=el.userObject&&el.userObject.preset?el.userObject.preset.name:(el.name||'?');}catch(e){}out.push(n+'@'+Math.round(c.x)+','+Math.round(c.y));}(el.children||[]).forEach(walk);};walk(__game.scene.root);return out.join(' | ');})()" 2>/dev/null | tail -1)
echo "planet sectors: $PLANET"; E "P5 planet sectors: $PLANET"
FF=$(echo "$PLANET" | tr '|' '\n' | grep -i frozenForest | head -1)
if [ -n "$FF" ]; then
  FX=$(echo "$FF" | rg -o '[0-9]+,[0-9]+' | cut -d, -f1); FY=$(echo "$FF" | rg -o '[0-9]+,[0-9]+' | cut -d, -f2)
  $AB mouse move $FX $FY >/dev/null 2>&1; sleep 1.2
  shot 19-frozenforest-unlocked-hover.png
  DTEXT=$(probe 2>/dev/null | rg -i 'frozen|lock|captur|wave|sector' | head -10)
  echo "$DTEXT"; E "P5 dialog labels: $(echo "$DTEXT" | tr '\n' ';')"
fi
FFLOCK=$(evr "(()=>{const c=__game.content.contentMap[9]; const ff=c.find(x=>x.name==='frozenForest'); const gz=c.find(x=>x.name==='groundZero'); const cap=(p)=>__game.state; return 'frozenForest.locked='+(ff&&ff.locked!==undefined?ff.locked:'?')+' groundZero.locked='+(gz&&gz.locked!==undefined?gz.locked:'?');})()" 2>/dev/null | tail -1 | tr -d '"')
echo "preset lock state: $FFLOCK"; E "P5 preset locks: $FFLOCK"
shot 19-frozenforest-final.png
echo "P5 DONE"
;;
p6)
E "=== [W25-V1c P6] quit to menu + F8 regression ==="
$AB press Escape >/dev/null 2>&1; sleep 1
$AB press Escape >/dev/null 2>&1; sleep 1
QBTN=$(fnd "{quit}"); [ -n "$QBTN" ] && { click ${QBTN%,*} ${QBTN#*,}; sleep 2.5; }
CONF=$(probe 2>/dev/null | awk '/TextButton/{print $3}' | head -3)
echo "confirm buttons: $CONF"
for c in $CONF; do [ -n "$c" ] && { click ${c%,*} ${c#*,}; sleep 1.5; break; }; done
sleep 2; shot 20-p6-mainmenu.png
$AB press F8 >/dev/null 2>&1; sleep 1.2
shot 20-p6-f8-open.png
$AB type "Vars.player" >/dev/null 2>&1 || true; sleep 0.5
$AB press Enter >/dev/null 2>&1; sleep 1.2
shot 20-p6-f8-vars-player.png
$AB press F8 >/dev/null 2>&1; sleep 0.8
shot 20-p6-f8-closed.png
echo "P6 DONE"
;;
*) echo "usage: play.sh p1|p3|p4|p5|p6";;
esac
