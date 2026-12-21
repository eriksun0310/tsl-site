/**
 * 第 3 波的內容規則（content-rules.ts）與覆蓋率腳本的測試。
 */
import { describe, expect, it } from 'vitest';
import { checkContent } from './content-rules';
import { buildReport, glossForms } from './coverage-report';
import { KnowledgeArticleSchema, LessonSchema, SignSchema, UnitSchema } from '../src/contracts/content';
import type { ContentBundle } from '../src/contracts/content';
import { FIXTURE_BUNDLE } from '../src/contracts/fixtures';

const base = FIXTURE_BUNDLE.signs[0]!;
const zy = (id: string, symbol: string | undefined) =>
  SignSchema.parse({ ...base, id, kind: 'zhuyin', symbol, gloss: symbol ?? id, lesson: '50-1', confusables: [{ signId: 'wo', diff: '測試' }] });

function withBasics(extra: Partial<ContentBundle>): ContentBundle {
  return {
    ...FIXTURE_BUNDLE,
    units: [
      ...FIXTURE_BUNDLE.units,
      UnitSchema.parse({ id: 50, title: '注音', theme: '注音', stage: 'stage-1', track: 'basics', lessons: ['50-1', '50-2'] }),
      UnitSchema.parse({ id: 60, title: '聾文化', theme: '文化', stage: 'stage-2', track: 'knowledge', lessons: ['60-1'], curriculum: ['Bc-I-2'] }),
    ],
    lessons: [
      ...FIXTURE_BUNDLE.lessons,
      LessonSchema.parse({ id: '50-1', unit: 50, order: 1, kind: 'lesson', title: 'ㄇㄠ', goal: '…', newSigns: ['zy-m', 'zy-ao'], fingerspell: [{ text: 'ㄇㄠ' }, { text: 'ㄅ' }] }),
      LessonSchema.parse({ id: '50-2', unit: 50, order: 2, kind: 'unit-exam', title: '單元考', goal: '…' }),
      LessonSchema.parse({ id: '60-1', unit: 60, order: 1, kind: 'knowledge', title: '禮節', goal: '…', knowledgeId: 'etiquette' }),
    ],
    signs: [...FIXTURE_BUNDLE.signs, zy('zy-m', 'ㄇ'), zy('zy-ao', undefined)],
    ...extra,
  };
}

describe('第 3 波內容規則', () => {
  it('基礎手勢要寫 symbol、指拼練習詞要拼得出來、知識課的文章要存在', () => {
    const { errors } = checkContent(withBasics({}));
    expect(errors.some((e) => e.includes('zy-ao') && e.includes('symbol'))).toBe(true);
    expect(errors.some((e) => e.includes('指拼練習詞「ㄅ」'))).toBe(true);
    expect(errors.some((e) => e.includes('文章 etiquette 不存在'))).toBe(true);
    // 知識單元沒有單元考不算錯；基礎手勢課沒有句子不警告
    expect(errors.some((e) => e.includes('單元 60 最後一課'))).toBe(false);
  });

  it('知識文章的段落出處不能只寫「自編」', () => {
    const article = KnowledgeArticleSchema.parse({
      id: 'etiquette',
      title: '禮節',
      topic: 'deaf-culture',
      summary: '…',
      sections: [{ heading: '引起注意', paragraphs: ['…'], source: '自編' }],
      questions: [1, 2, 3].map((n) => ({ id: `q${n}`, prompt: '…', choices: ['a', 'b'], answer: 0, source: '國教院課綱 Bc-I-2' })),
      reviewed: false,
    });
    const { errors } = checkContent(withBasics({ knowledge: [article] }));
    expect(errors.some((e) => e.includes('不能只寫「自編」'))).toBe(true);
    expect(errors.some((e) => e.includes('不存在'))).toBe(false);
  });
});

describe('覆蓋率', () => {
  it('gloss 拆別名、去括號、台→臺', () => {
    expect(glossForms('少／一點')).toEqual(expect.arrayContaining(['少', '一點']));
    expect(glossForms('好（打招呼）')).toContain('好');
    expect(glossForms('台北')).toContain('臺北');
  });
  it('報告算得出常用詞、基礎手勢、課綱條目', () => {
    const b = withBasics({});
    const md = buildReport(
      b,
      [
        { 分類: '人物', 詞: '我', 常用: true },
        { 分類: '人物', 詞: '不存在的詞', 常用: true },
      ],
      null,
      '2026-12-21',
    );
    expect(md).toContain('| 教育部常用詞（不同詞形） | 2 | 1 | 50.0% |');
    expect(md).toContain('| 注音手勢 | 37 | 1 |');
    expect(md).toContain('| 第 1 階段 | 16 | 1 |');
  });
});
