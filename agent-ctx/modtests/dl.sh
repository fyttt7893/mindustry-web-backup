#!/bin/bash
# W23-H mod downloads: codeload zipball of default branch (mirrors the game's
# "latest commit on main branch" download for JSON/JS mods; Mods.java L541).
declare -a REPOS=(
  aureusstratus/exogenesis catana791/asthosus ballgamer56/vanillaextended sputnuc/upgrated-tiers
  dong-wo-long/betterdustrymod fun7game/gloomistrymod itzcraft/xanthia echovespy/simplistic
  valigaming15/pyra-erekir smolkeys/bundles tinport/tinport-serpulo-resprites falkowitz/smeshariki-music-pack
  sk7725/timecontrol deltanedas/ui-lib 3snake3/sapphirium
)
for r in "${REPOS[@]}"; do
  name=$(echo "$r" | tr '/' '_')
  ok=""
  for br in master main; do
    code=$(curl -sL -o "$name-$br.zip" -w "%{http_code}" "https://codeload.github.com/$r/zip/refs/heads/$br")
    if [ "$code" = "200" ]; then ok="$br"; break; else rm -f "$name-$br.zip"; fi
  done
  if [ -n "$ok" ]; then
    mv "$name-$ok.zip" "$name.zip"
    echo "OK  $r ($ok) $(stat -c%s $name.zip) bytes"
  else
    echo "FAIL $r"
  fi
done
