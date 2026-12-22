/**
 * 真的 routes.json（S6 合併 3a）：路線的單元順序就是解鎖順序，所以
 * 1. 路線裡每一課都要出得了題、考得過（有題目），不然後面的課和畢業考永遠打不開；
 * 2. 知識文章的示範句、示範詞要在路線裡排在文章之前（學過才示範）；
 * 3. 每條路線從單元 0、1 開始（C4：選目標 → 0-1 → 1-1 → 解鎖 1-2）；
 * 4. 句子裡的詞所在單元如果在路線裡，要排在句子那一課的單元前面（或同一個單元）。
 */
import { describe, expect, it } from 'vitest';
import { content } from '@/content';
import type { Lesson } from '@/contracts/content';
import { createEmptySnapshot } from '@/contracts/progress';
import { createSeededRng } from '@/contracts/runtime';
import type { QuizContext } from '@/contracts/quiz';
import { generateQuiz } from '@/quiz/generate';
import { queries } from '@/store/queries';

await content.loadAll();

const ctx = (): QuizContext => ({
  content,
  progress: createEmptySnapshot(0),
  now: 0,
  rng: createSeededRng(1),
  routeId: null,
  availableErrorVariants: (s) => (s.motion ? ['swap-hands', 'handshape', 'location'] : []),
});

describe.each(content.bundle.routes.map((r) => [r.id, r] as const))('路線 %s', (_id, route) => {
  it('單元都存在、沒有重複，從單元 0、1 開始', () => {
    for (const u of route.units) expect(content.getUnit(u), `單元 ${u}`).toBeTruthy();
    expect(new Set(route.units).size).toBe(route.units.length);
    expect(route.units.slice(0, 2)).toEqual([0, 1]);
  });

  it('每一課都出得了題（不會卡關）', () => {
    const stuck: string[] = [];
    for (const u of route.units) {
      for (const id of content.getUnit(u)!.lessons) {
        const l = content.getLesson(id) as Lesson;
        if (l.kind === 'intro') continue;
        const q = l.kind === 'unit-exam' ? generateQuiz({ kind: 'unit-exam', unit: l.unit, lessonId: l.id }, ctx()) : generateQuiz({ kind: 'lesson', lessonId: l.id }, ctx());
        if (q.questions.length === 0) stuck.push(`${l.id}：${q.shortfall ?? '0 題'}`);
      }
    }
    expect(stuck).toEqual([]);
  });

  it('知識文章的示範句、示範詞所在單元排在文章前面', async () => {
    const pos = new Map(route.units.map((u, i) => [u, i]));
    const bad: string[] = [];
    for (const u of route.units) {
      for (const id of content.getUnit(u)!.lessons) {
        const kid = content.getLesson(id)?.knowledgeId;
        if (!kid) continue;
        const a = await content.loadKnowledge(kid);
        for (const sec of a?.sections ?? []) {
          const deps = [...(sec.exampleSentences ?? []).map((s) => content.unitOfSentence(s)), ...(sec.exampleSigns ?? []).map((s) => content.unitOfSign(s))];
          for (const d of deps) if (d === undefined || !(pos.get(d)! < pos.get(u)!)) bad.push(`${id}（${kid}）引用單元 ${d}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('句子裡的詞（路線內的）都排在句子前面學', () => {
    const pos = new Map(route.units.map((u, i) => [u, i]));
    const bad: string[] = [];
    for (const u of route.units) {
      for (const id of content.getUnit(u)!.lessons) {
        for (const sid of content.getLesson(id)?.sentences ?? []) {
          for (const g of content.getSentence(sid)?.gloss ?? []) {
            const gu = content.unitOfSign(g);
            if (gu !== undefined && pos.has(gu) && pos.get(gu)! > pos.get(u)!) bad.push(`${sid}（單元 ${u}）的 ${g} 在單元 ${gu} 才學`);
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('單元 0 合併成兩課', () => {
  it('只有 0-1、0-2；舊進度裡的 0-3 紀錄不影響完成數和解鎖', () => {
    expect(content.getUnit(0)!.lessons).toEqual(['0-1', '0-2']);
    expect(content.getLesson('0-3')).toBeUndefined();
    const s = createEmptySnapshot(0);
    s.goal = 'hobby';
    s.lessons['0-3'] = { viewedAt: 1, bestRatio: null, passedAt: null, attempts: 0 };
    for (const id of ['0-1', '0-2']) s.lessons[id] = { viewedAt: 1, bestRatio: null, passedAt: null, attempts: 0 };
    expect(queries.lessonAccess(s, content, '1-1').canTakeQuiz).toBe(true);
    expect(queries.unitStatus(s, content, 0)).toBe('completed');
  });
});
