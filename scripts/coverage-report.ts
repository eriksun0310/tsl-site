/**
 * 覆蓋率報告（第 3 波，S0b）：網站內容覆蓋了「學完台灣手語」範圍的多少。
 *   npm run coverage            → 寫 sessions/COVERAGE.md
 *   npm run coverage -- --stdout → 只印出來
 *
 * 對照的範圍：
 * 1. 教育部常用手語辭典的「常用」詞（docs/research/moe-words.json，不同詞形約 5,788 個），依 14 個主題分。
 *    網站的一般詞（kind = word）gloss 跟教育部詞形一樣就算覆蓋（gloss 裡括號的說明、「／」分隔的別名都會拆開比）。
 * 2. 基礎手勢：六十基本手勢、注音 37、英文字母 26、數字（看 Sign.kind＋symbol，名單在 src/contracts/curriculum.ts）。
 * 3. 課綱學習內容 74 條：單元、課、知識文章的 curriculum 有標到就算。
 * 4. 知識課主題、學習階段：列數量。
 * 5. 若 docs/research/ccu-coverage.json 存在（研究員產出），另外算「中正辭典有文字說明」的常用詞數，
 *    那是動作做得出來的上限（比法只能照中正的文字說明做）。
 *
 * 只讀檔、不改內容。內容讀法跟 validate-content.ts 一樣（直接讀 src/content/ 全部檔案）。
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KNOWLEDGE_TOPICS, KNOWLEDGE_TOPIC_LABELS, STAGES, STAGE_LABELS, assembleContentBundle } from '../src/contracts/content';
import type { ContentBundle, SignKind } from '../src/contracts/content';
import {
  BASIC_HANDSHAPE_NAMES,
  CURRICULUM_CODES,
  CURRICULUM_CONTENT,
  LETTER_SYMBOLS,
  MOE_CATEGORIES,
  NUMBER_SYMBOLS,
  ZHUYIN_SYMBOLS,
  curriculumStageOf,
  normalizeSpellingChar,
} from '../src/contracts/curriculum';
import type { CurriculumCode, MoeCategory } from '../src/contracts/curriculum';

/** 專案根目錄（用到才算：Vitest 的 jsdom 環境下 import.meta.url 不是 file://） */
const rootDir = () => fileURLToPath(new URL('../', import.meta.url));

/* ---------- 讀內容 ---------- */

function listJson(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return listJson(p);
    return name.endsWith('.json') ? [p] : [];
  });
}

export function readContent(): ContentBundle {
  const files: Record<string, unknown> = {};
  const contentDir = join(rootDir(), 'src/content/');
  for (const p of listJson(contentDir)) files[relative(contentDir, p).split('\\').join('/')] = JSON.parse(readFileSync(p, 'utf8'));
  return assembleContentBundle(files).bundle;
}

/* ---------- 對照 ---------- */

interface MoeWord {
  分類: string;
  詞: string;
  常用: boolean;
}

/** gloss → 可以拿來比對的詞形：去空白、拆「／」「、」「/」別名、去掉括號說明 */
export function glossForms(gloss: string): string[] {
  const forms = new Set<string>();
  for (const part of gloss.split(/[／/、,，]/)) {
    const t = part.replace(/\s+/g, '');
    if (!t) continue;
    forms.add(t);
    const noParen = t.replace(/[（(][^）)]*[）)]/g, '');
    if (noParen) forms.add(noParen);
  }
  // 教育部用「臺」：台北 → 臺北
  for (const f of [...forms]) if (f.includes('台')) forms.add(f.replaceAll('台', '臺'));
  return [...forms];
}

const pct = (n: number, d: number) => (d === 0 ? '—' : `${((n / d) * 100).toFixed(1)}%`);

export function buildReport(b: ContentBundle, moe: MoeWord[], ccu: { 詞: string; 有文字說明: boolean }[] | null, today: string): string {
  const lines: string[] = [];
  const p = (s = '') => lines.push(s);

  // 1. 教育部常用詞
  const covered = new Set<string>();
  for (const s of b.signs) if (s.kind === 'word') for (const f of glossForms(s.gloss)) covered.add(f);
  const common = moe.filter((w) => w.常用);
  const uniqueCommon = new Set(common.map((w) => w.詞));
  const uniqueCovered = [...uniqueCommon].filter((w) => covered.has(w));
  const byCat = new Map<MoeCategory, Set<string>>(MOE_CATEGORIES.map((c) => [c, new Set<string>()]));
  for (const w of common) byCat.get(w.分類 as MoeCategory)?.add(w.詞);
  const ccuDesc = ccu ? new Set(ccu.filter((r) => r.有文字說明).map((r) => r.詞)) : null;

  // 2. 基礎手勢
  const symbolsOf = (kind: SignKind) =>
    new Set(b.signs.filter((s) => s.kind === kind && s.symbol).map((s) => [...s.symbol!].map(normalizeSpellingChar).join('')));
  const basics: { label: string; kind: SignKind; target: readonly string[] }[] = [
    { label: '六十基本手勢', kind: 'handshape', target: BASIC_HANDSHAPE_NAMES },
    { label: '注音手勢', kind: 'zhuyin', target: ZHUYIN_SYMBOLS },
    { label: '英文字母', kind: 'letter', target: LETTER_SYMBOLS },
    { label: '數字', kind: 'number', target: NUMBER_SYMBOLS },
  ];

  // 3. 課綱條目
  const tagged = new Map<CurriculumCode, string[]>();
  const tag = (code: CurriculumCode, where: string) => tagged.set(code, [...(tagged.get(code) ?? []), where]);
  for (const u of b.units) for (const c of u.curriculum ?? []) tag(c, `單元 ${u.id}`);
  for (const l of b.lessons) for (const c of l.curriculum ?? []) tag(c, `課 ${l.id}`);
  for (const k of b.knowledge) for (const c of k.curriculum ?? []) tag(c, `知識 ${k.id}`);
  const curCovered = CURRICULUM_CODES.filter((c) => tagged.has(c));

  // 總覽
  const basicsTotal = basics.reduce((n, x) => n + x.target.length, 0);
  const basicsDone = basics.reduce((n, x) => n + x.target.filter((t) => symbolsOf(x.kind).has(t)).length, 0);
  p('# 覆蓋率報告');
  p();
  p(`> ${today} 由 \`npm run coverage\`（scripts/coverage-report.ts）產生，不要手改。範圍定義見 docs/research/GAP.md。`);
  p();
  p('| 範圍 | 全部 | 網站有 | 覆蓋率 |');
  p('|---|---:|---:|---:|');
  p(`| 教育部常用詞（不同詞形） | ${uniqueCommon.size} | ${uniqueCovered.length} | ${pct(uniqueCovered.length, uniqueCommon.size)} |`);
  p(`| 基礎手勢（六十基本手勢＋注音＋字母＋數字） | ${basicsTotal} | ${basicsDone} | ${pct(basicsDone, basicsTotal)} |`);
  p(`| 課綱學習內容條目 | ${CURRICULUM_CODES.length} | ${curCovered.length} | ${pct(curCovered.length, CURRICULUM_CODES.length)} |`);
  p(`| 知識課文章 | — | ${b.knowledge.length} | — |`);
  p();
  p(
    `網站目前共 ${b.units.length} 單元、${b.lessons.length} 課、${b.signs.length} 詞（一般詞 ${b.signs.filter((s) => s.kind === 'word').length}）、` +
      `${b.sentences.length} 句、${b.knowledge.length} 篇知識文章。`,
  );
  p();

  p('## 1. 教育部常用詞，依主題');
  p();
  p(
    ccuDesc
      ? '「中正有文字說明」＝ docs/research/ccu-coverage.json 裡中正辭典有文字說明的詞數，是動作做得出來的上限。'
      : '「中正有文字說明」要等研究員的 docs/research/ccu-coverage.json；還沒有這份資料。',
  );
  p();
  p('| 主題 | 常用詞 | 網站有 | 覆蓋率 | 中正有文字說明 |');
  p('|---|---:|---:|---:|---:|');
  for (const [cat, words] of byCat) {
    const have = [...words].filter((w) => covered.has(w)).length;
    const desc = ccuDesc ? String([...words].filter((w) => ccuDesc.has(w)).length) : '待資料';
    p(`| ${cat} | ${words.size} | ${have} | ${pct(have, words.size)} | ${desc} |`);
  }
  p();
  p('同一個詞可以出現在好幾個主題，所以各主題加總會大於不同詞形總數。');
  const notInMoe = b.signs.filter((s) => s.kind === 'word' && !glossForms(s.gloss).some((f) => uniqueCommon.has(f)));
  p();
  p(
    `注意：研究取得的教育部詞表（依主題 API）沒有收很多最基本的詞，例如「我」「你」「爸爸」「咖啡」，` +
      `所以網站現有的一般詞有 ${notInMoe.length} 個對不上教育部常用詞（不是網站沒教，是詞表沒有）。這裡的覆蓋率是「相對教育部主題詞表」的數字。`,
  );
  p();

  p('## 2. 基礎手勢');
  p();
  p('| 類別 | 全部 | 網站有 | 覆蓋率 | 還缺（最多列 15 個） |');
  p('|---|---:|---:|---:|---|');
  for (const x of basics) {
    const have = symbolsOf(x.kind);
    const miss = x.target.filter((t) => !have.has(t));
    p(`| ${x.label} | ${x.target.length} | ${x.target.length - miss.length} | ${pct(x.target.length - miss.length, x.target.length)} | ${miss.slice(0, 15).join('、')}${miss.length > 15 ? '…' : ''} |`);
  }
  p();
  p('部首手勢 213 個列為進階（檢定路線），不在這次的範圍。');
  p();

  p('## 3. 課綱學習內容條目');
  p();
  p('研究文件寫 77 條，但逐條列出的只有 74 條（src/contracts/curriculum.ts 照 74 條）；差的 3 條待研究員對原文確認。');
  p('單元、課、知識文章的 `curriculum` 欄位有標到才算；第 1、2 波的 12 個單元還沒標，所以前 3 階段已教的主題目前不計入。');
  p();
  p('| 階段 | 條目數 | 有標到 | 覆蓋率 |');
  p('|---|---:|---:|---:|');
  for (let st = 1; st <= 5; st++) {
    const codes = CURRICULUM_CODES.filter((c) => curriculumStageOf(c) === st);
    const have = codes.filter((c) => tagged.has(c)).length;
    p(`| 第 ${st} 階段 | ${codes.length} | ${have} | ${pct(have, codes.length)} |`);
  }
  p();
  p('<details><summary>逐條</summary>');
  p();
  p('| 條目 | 內容 | 在哪裡 |');
  p('|---|---|---|');
  for (const c of CURRICULUM_CODES) p(`| ${c} | ${CURRICULUM_CONTENT[c]} | ${tagged.get(c)?.join('、') ?? '—'} |`);
  p();
  p('</details>');
  p();

  p('## 4. 知識課主題');
  p();
  p('| 主題 | 文章數 |');
  p('|---|---:|');
  for (const t of KNOWLEDGE_TOPICS) p(`| ${KNOWLEDGE_TOPIC_LABELS[t]} | ${b.knowledge.filter((k) => k.topic === t).length} |`);
  p();

  p('## 5. 學習階段');
  p();
  p('| 階段 | 單元數 |');
  p('|---|---:|');
  for (const s of STAGES) p(`| ${STAGE_LABELS[s]} | ${b.units.filter((u) => u.stage === s).length} |`);
  p();
  return lines.join('\n');
}

/* ---------- 執行 ---------- */

const isMain = import.meta.url.startsWith('file:') && process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  const root = rootDir();
  const out = join(root, 'sessions/COVERAGE.md');
  const moe = JSON.parse(readFileSync(join(root, 'docs/research/moe-words.json'), 'utf8')) as MoeWord[];
  const ccuPath = join(root, 'docs/research/ccu-coverage.json');
  const ccu = existsSync(ccuPath) ? (JSON.parse(readFileSync(ccuPath, 'utf8')) as { 詞: string; 有文字說明: boolean }[]) : null;
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
  const md = buildReport(readContent(), moe, Array.isArray(ccu) ? ccu : null, today);
  if (process.argv.includes('--stdout')) console.log(md);
  else {
    writeFileSync(out, md + '\n');
    console.log(md.split('\n').slice(0, 12).join('\n'));
    console.log(`\n已寫入 ${relative(root, out)}`);
  }
}
