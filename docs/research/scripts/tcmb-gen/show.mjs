// 用法（專案根目錄）：node docs/research/scripts/tcmb-gen/show.mjs <單元號>  列出該單元每個詞的 tcmb id、標題、動作說明、結構分析
import { readFileSync } from 'node:fs';
const plan = JSON.parse(readFileSync('docs/research/scripts/tcmb-gen/plan.json', 'utf8'));
const data = JSON.parse(readFileSync('docs/research/tcmb-signs.json', 'utf8'));
const by = Object.fromEntries(data.items.map((x) => [x.id, x]));
for (const n of process.argv.slice(2)) {
  const u = plan.units.find((x) => x.id === +n);
  console.log(`## 單元 ${u.id} ${u.title}（${u.words.length} 詞）`);
  for (const id of u.words) console.log(`\n${id}｜${by[id].title.replace('臺灣手語詞彙--', '')}｜${by[id].keywords.filter((k) => !/台/.test(k)).join(',')}\n  說明：${by[id].motion}\n  結構：${by[id].structure.slice(0, 160)}`);
}
