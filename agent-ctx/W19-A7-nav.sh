#!/bin/bash
# W19-A7 helper: probe visible TextButton/ImageButton coords + click helper
S=W19-A7
probe() { agent-browser --session $S eval "(() => {const out=[];const walk=(el)=>{if(/^(TextButton|ImageButton|Button|Label|TextField)$/.test(el.constructor?.name||'')){let p=el.parent,px=0,py=0,vis=!el.invisible;while(p){if(p.invisible)vis=false;px+=p.x||0;py+=p.y||0;p=p.parent;}const t=String(el.getText?.()??el.text??el.text??'').trim();if(vis&&(t||el.constructor.name==='ImageButton'))out.push({c:el.constructor.name,t:t.slice(0,24),x:Math.round(px+el.x+el.width/2),y:Math.round(py+el.y+el.height/2)});}el.children?.forEach(walk);};walk(__game.scene.root);return JSON.stringify(out)})()"; }
click() { agent-browser --session $S mouse move $1 $2 >/dev/null && agent-browser --session $S mouse down left >/dev/null && agent-browser --session $S mouse up left >/dev/null; }
