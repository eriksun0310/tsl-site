/**
 * 內容模組（S5 擁有內容檔；這個載入檔由 S0b 在第 3 波改成動態載入）。
 *
 * 兩層（見 src/contracts/content.ts 第八節）：
 * 1. 目錄（一開始就打包進首頁）：units.json、units/、routes.json、lessons/、exams/、dialogues/。
 * 2. 依單元動態載入：signs/unit-<N>*.json、sentences/unit-<N>*.json（每個檔案 Vite 會切成自己的 chunk）；
 *    知識文章 knowledge/<id>.json 用到才載。
 * 頁面不用自己 await：src/app/content-gate.tsx 換頁時依網址先載好。
 *
 * 還沒有任何內容檔時，退回 contracts 的範例內容（FIXTURE_BUNDLE），讓別的 session 有東西可接。
 */
import type { ContentLoaders, ContentRepository, UnitId } from '@/contracts/content';
import { assembleContentBundle, createContentRepository, unitOfContentFile } from '@/contracts/content';
import { FIXTURE_BUNDLE } from '@/contracts/fixtures';

/** 目錄：一開始就載 */
const catalogModules = import.meta.glob(['./units.json', './units/*.json', './routes.json', './lessons/*.json', './exams/*.json', './dialogues/*.json'], {
  eager: true,
  import: 'default',
});
/** 詞、句子：依單元動態載入 */
const unitModules = import.meta.glob<unknown>(['./signs/*.json', './sentences/*.json'], { import: 'default' });
/** 知識文章：用到才載 */
const knowledgeModules = import.meta.glob<unknown>('./knowledge/*.json', { import: 'default' });

const rel = (path: string) => path.replace(/^\.\//, '');

const catalogFiles: Record<string, unknown> = {};
for (const [path, data] of Object.entries(catalogModules)) catalogFiles[rel(path)] = data;

const warn = (issues: unknown) => {
  if (import.meta.env.DEV) console.warn('[content] 內容格式有問題，請跑 npm run validate-content', issues);
};

// 依檔名把詞、句子檔分到單元；檔名不合規則的歸到 -1，loadAll 時才載（validate-content 會報錯）
const byUnit = new Map<UnitId, string[]>();
for (const path of Object.keys(unitModules)) {
  const unit = unitOfContentFile(rel(path)) ?? -1;
  byUnit.set(unit, [...(byUnit.get(unit) ?? []), path]);
}

const loaders: ContentLoaders = {
  units: Object.fromEntries(
    [...byUnit].map(([unit, paths]) => [
      unit,
      async () => {
        const entries = await Promise.all(paths.map(async (p) => [rel(p), await unitModules[p]!()] as const));
        return Object.fromEntries(entries);
      },
    ]),
  ),
  knowledge: Object.fromEntries(
    Object.entries(knowledgeModules).map(([path, load]) => [rel(path).replace(/^knowledge\//, '').replace(/\.json$/, ''), load]),
  ),
  onIssues: warn,
};

/** 是否用的是範例內容（還沒有正式內容檔） */
export const usingFixtureContent = Object.keys(catalogFiles).length === 0 && byUnit.size === 0;

function build(): ContentRepository {
  if (usingFixtureContent) return createContentRepository(FIXTURE_BUNDLE);
  const assembled = assembleContentBundle(catalogFiles);
  if (assembled.issues.length > 0) warn(assembled.issues);
  return createContentRepository(assembled.bundle, loaders);
}

export const content: ContentRepository = build();
