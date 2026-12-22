#!/bin/bash
# 用法：snap.sh <單元號> [欄數] [id,id,…]  該單元每個詞拍中間一格「對方視角｜我的視角」，拼成 /tmp/tcmb/shots/<單元>.png
# 需要 dev server（預設 http://localhost:5173，可用 BASE=… 改）
cd "$(dirname "$0")/../../../.." || exit 1
export BASE=${BASE:-http://localhost:5173}
IDS=${3:-$(node -e "console.log(JSON.parse(require('fs').readFileSync('src/content/signs/unit-$1.json')).filter(s=>s.motion).map(s=>s.id).join(','))")}
rm -rf /tmp/tcmb/shots/$1; mkdir -p /tmp/tcmb/shots
MID=1 node docs/research/scripts/tcmb-gen/shoot.mjs "$PWD" /tmp/tcmb/shots/$1 $1 $IDS 2>&1 | grep -v "^ok"
python3 -I docs/research/scripts/tcmb-gen/grid.py /tmp/tcmb/shots/$1 /tmp/tcmb/shots/$1.png ${2:-3} ${IDS//,/ }
