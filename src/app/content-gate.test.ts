/**
 * 內容閘門的需求計算（S6 合併 3a）：知識課要把文章示範句、示範詞所在的單元一起載入。
 * 用真的 src/content（依單元動態載入），照閘門的做法一輪一輪補。
 */
import { describe, expect, it } from 'vitest';
import { content } from '@/content';
import { createEmptySnapshot } from '@/contracts/progress';
import { lessonNeed } from './content-gate';

async function loadLike(lessonId: string) {
  const snapshot = createEmptySnapshot(0);
  for (let round = 0; round < 4; round++) {
    const need = lessonNeed(content, { params: { lessonId }, snapshot });
    const units = [...need.units].filter((u) => !content.isUnitLoaded(u));
    const knowledge = [...(need.knowledge ?? [])].filter((id) => !content.getKnowledge(id));
    if (units.length === 0 && knowledge.length === 0) return;
    await Promise.all([content.loadUnits(units), ...knowledge.map((id) => content.loadKnowledge(id))]);
  }
}

describe('lessonNeed：知識課', () => {
  const lesson = content.lessonsInOrder().find((l) => l.kind === 'knowledge' && l.knowledgeId === 'grammar-basic');

  it('需求裡有示範句、示範詞的單元（不靠「之前的課全載」）', async () => {
    expect(lesson).toBeTruthy();
    const article = await content.loadKnowledge(lesson!.knowledgeId!);
    // 路線是 hobby（不含知識單元）：「之前的課全載」不會帶到示範句，要靠示範句需求
    const need = new Set(lessonNeed(content, { params: { lessonId: lesson!.id }, snapshot: { ...createEmptySnapshot(0), goal: 'hobby' } }).units);
    for (const sec of article!.sections) {
      for (const sid of sec.exampleSentences ?? []) expect(need.has(content.unitOfSentence(sid)!), sid).toBe(true);
      for (const id of sec.exampleSigns ?? []) expect(need.has(content.unitOfSign(id)!), id).toBe(true);
    }
  });

  it('文章的示範句和句子裡的詞、示範詞都載入了', async () => {
    expect(lesson).toBeTruthy();
    await loadLike(lesson!.id);
    const article = content.getKnowledge(lesson!.knowledgeId!);
    expect(article).toBeTruthy();
    const sentenceIds = article!.sections.flatMap((s) => s.exampleSentences ?? []);
    const signIds = article!.sections.flatMap((s) => s.exampleSigns ?? []);
    expect(sentenceIds.length).toBeGreaterThan(0);
    for (const sid of sentenceIds) {
      const s = content.getSentence(sid);
      expect(s, sid).toBeTruthy();
      for (const g of s!.gloss) expect(content.getSign(g), `${sid} 的 ${g}`).toBeTruthy();
    }
    for (const id of signIds) expect(content.getSign(id), id).toBeTruthy();
  });
});
