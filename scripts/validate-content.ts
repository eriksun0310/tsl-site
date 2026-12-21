/**
 * GOAL C3：內容檢查。npm run validate-content（verify 會跑）。
 *   - zod 格式（assembleContentBundle）
 *   - 跨檔案規則（content-rules.ts）：每句的詞都先學過、每課新詞數、每個詞有 source…
 * 加 --strict 是最終驗收模式（單元 0–11、姿勢資料、畢業考缺一不可）。
 * 還沒有任何內容檔時，檢查 contracts 的範例內容並提醒。
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assembleContentBundle } from '../src/contracts/content';
import { FIXTURE_BUNDLE } from '../src/contracts/fixtures';
import { checkContent } from './content-rules';

const root = fileURLToPath(new URL('../src/content/', import.meta.url));
const strict = process.argv.includes('--strict');

function listJson(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return listJson(p);
    return name.endsWith('.json') ? [p] : [];
  });
}

const files: Record<string, unknown> = {};
const parseErrors: string[] = [];
for (const p of listJson(root)) {
  const rel = relative(root, p).split('\\').join('/');
  try {
    files[rel] = JSON.parse(readFileSync(p, 'utf8'));
  } catch (e) {
    parseErrors.push(`${rel}：不是合法的 JSON（${(e as Error).message}）`);
  }
}

const usingFixture = Object.keys(files).length === 0 && parseErrors.length === 0;
const { bundle, issues } = usingFixture ? { bundle: FIXTURE_BUNDLE, issues: [] } : assembleContentBundle(files);
const { errors, warnings } = checkContent(bundle, { strict });

const allErrors = [...parseErrors, ...issues.map((i) => `${i.file}${i.path}：${i.message}`), ...errors];

if (usingFixture) console.log('提醒：src/content/ 還沒有內容檔，先檢查 contracts 的範例內容。');
console.log(
  `內容：${bundle.units.length} 單元、${bundle.lessons.length} 課、${bundle.signs.length} 詞、${bundle.sentences.length} 句、` +
    `${bundle.routes.length} 路線、${bundle.exams.length} 考試、${bundle.dialogues.length} 對話、${bundle.knowledge.length} 知識文章${strict ? '（嚴格模式）' : ''}`,
);
for (const w of warnings) console.log(`  警告  ${w}`);
for (const e of allErrors) console.log(`  錯誤  ${e}`);
if (allErrors.length > 0) {
  console.log(`\n內容檢查失敗：${allErrors.length} 個錯誤`);
  process.exit(1);
}
console.log(`內容檢查通過（${warnings.length} 個警告）`);
