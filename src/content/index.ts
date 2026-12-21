/**
 * 內容模組（S5 擁有；S0 先放 stub）。
 * 用 import.meta.glob 把 src/content/ 底下照 CONTENT_LAYOUT 放的 JSON 全部打包進來。
 * 還沒有任何內容檔時，退回 contracts 的範例內容（FIXTURE_BUNDLE），讓別的 session 有東西可接。
 */
import type { ContentRepository } from '@/contracts/content';
import { assembleContentBundle, createContentRepository } from '@/contracts/content';
import { FIXTURE_BUNDLE } from '@/contracts/fixtures';

const modules = import.meta.glob(['./*.json', './*/*.json'], { eager: true, import: 'default' });

const files: Record<string, unknown> = {};
for (const [path, data] of Object.entries(modules)) files[path.replace(/^\.\//, '')] = data;

const assembled = assembleContentBundle(files);
if (assembled.issues.length > 0 && import.meta.env.DEV) {
  console.warn('[content] 內容格式有問題，請跑 npm run validate-content', assembled.issues);
}

/** 是否用的是範例內容（還沒有正式內容檔） */
export const usingFixtureContent = Object.keys(files).length === 0;

export const content: ContentRepository = createContentRepository(usingFixtureContent ? FIXTURE_BUNDLE : assembled.bundle);
