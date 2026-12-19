# W25-V1 nav helpers — source this. Evidence dir /tmp/w25/v1.
S=W25-V1
CTX=/tmp/w25/v1
AB="agent-browser --session $S"
probe() { $AB eval "(() => {const out=[];const walk=(el)=>{let vis=true,p=el;while(p){if(p.visible===false){vis=false;break;}p=p.parent;}if(vis&&/^(TextButton|ImageButton|TextField|Label|Button|CheckBox)$/.test(el.constructor?.name||'')){const c=el.localToStageCoordinates({x:el.width/2,y:el.height/2});const t=String(el.getText?.()??el.text??'').trim();if(t||el.constructor.name==='ImageButton')out.push(el.constructor.name+' ['+t.slice(0,40)+'] '+Math.round(c.x)+','+Math.round(c.y)+(el.name?' {'+el.name+'}':''));}(el.children||[]).forEach(walk);};walk(__game.scene.root);return out.join('\n')})()"; }
click() { $AB mouse move $1 $2 >/dev/null && sleep 0.12 && $AB mouse down left >/dev/null && sleep 0.1 && $AB mouse up left >/dev/null; }
tap() { $AB mouse move $1 $2 >/dev/null; sleep 0.3; $AB mouse down left >/dev/null; sleep 0.1; $AB mouse up left >/dev/null; }
shot() { $AB screenshot "$CTX/$1" >/dev/null && echo "shot $1"; }
waitab() { $AB wait "$1" >/dev/null; }
ev() { $AB eval "$1"; }
# raw result extraction for evals returning values
evr() { $AB eval "$1" 2>/dev/null | tail -1; }
# world tile -> screen CSS px (camera fresh)
worldscreen() { $AB eval "(() => { const c=document.querySelector('canvas'); const W=c.clientWidth,H=c.clientHeight; const r=__game.renderer; const p=r.worldToScreen($1*8+4,$2*8+4,W,H); return Math.round(p.x)+' '+Math.round(p.y); })()" 2>/dev/null | tail -1; }
clicktile() { local XY=$(worldscreen $1 $2); echo "clicktile($1,$2) -> [$XY]"; tap ${XY% *} ${XY#* }; }

# W25-V1b fix: strip JSON quoting from worldscreen output
worldscreen() { $AB eval "(() => { const c=document.querySelector('canvas'); const W=c.clientWidth,H=c.clientHeight; const r=__game.renderer; const p=r.worldToScreen($1*8+4,$2*8+4,W,H); return Math.round(p.x)+' '+Math.round(p.y); })()" 2>/dev/null | tail -1 | tr -d '"'; }
clicktile() { local XY=$(worldscreen $1 $2); echo "clicktile($1,$2) -> [$XY]"; tap ${XY% *} ${XY#* }; }
