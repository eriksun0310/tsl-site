/** 單元很多的路線：課表照路線 units 順序、解鎖照路線順序、知識課也能解鎖、大量單元不卡 */
import { describe, expect, it } from 'vitest';
import { LessonSchema, RouteSchema, UnitSchema, createContentRepository } from '@/contracts/content';
import type { ContentBundle, LessonInput } from '@/contracts/content';
import { FIXTURE_BUNDLE } from '@/contracts/fixtures';
import { createEmptySnapshot } from '@/contracts/progress';
import type { ProgressSnapshot } from '@/contracts/progress';
import { queries } from '@/store/queries';
import { routeLogic } from './index';

const T0 = Date.UTC(2026, 11, 21, 1, 0, 0);
const pass = (s: ProgressSnapshot, ...ids: string[]) => {
  for (const id of ids) s.lessons[id] = { viewedAt: T0, bestRatio: 1, passedAt: T0, attempts: 1 };
  return s;
};

/** 目錄：核心 1、基礎 50、知識 60／61、詞彙 100–399（每單元 4 課）。路線 units 的順序故意不是編號順序 */
function bigCatalog(vocabUnits = 300): ContentBundle {
  const b = structuredClone(FIXTURE_BUNDLE);
  const mk = (unit: number, n: number, kind: LessonInput['kind'] = 'lesson', extra: Partial<LessonInput> = {}) => {
    const ids: string[] = [];
    for (let i = 1; i <= n; i++) {
      const id = `${unit}-${i}`;
      ids.push(id);
      b.lessons.push(LessonSchema.parse({ id, unit, order: i, kind, title: `（測試）${id}`, goal: '（測試）', ...extra, ...(kind === 'knowledge' ? { knowledgeId: `k-${unit}-${i}` } : {}) }));
    }
    return ids;
  };
  const unit = (id: number, lessons: string[], track: 'basics' | 'knowledge' | 'vocab') =>
    b.units.push(UnitSchema.parse({ id, title: `（測試）${id}`, theme: '（測試）', stage: 'stage-1', track, lessons }));
  unit(50, mk(50, 2), 'basics');
  unit(60, mk(60, 2, 'knowledge'), 'knowledge');
  unit(61, mk(61, 2, 'knowledge'), 'knowledge');
  for (let u = 100; u < 100 + vocabUnits; u++) unit(u, mk(u, 4), 'vocab');
  b.routes = [
    RouteSchema.parse({
      id: 'chat',
      name: '（測試）',
      endpoint: '（測試）',
      levelRange: [0, 100],
      units: [0, 1, 50, 100, 101, 60, 61, ...Array.from({ length: vocabUnits - 2 }, (_, i) => 102 + i)],
      dailyMinutes: 10,
      graduationExamId: 'grad-hobby',
    }),
    // 單元編號倒過來排
    RouteSchema.parse({ id: 'hobby', name: '（測試）', endpoint: '（測試）', levelRange: [0, 50], units: [61, 60, 50, 1], dailyMinutes: 10, graduationExamId: 'grad-hobby' }),
  ];
  return b;
}

describe('路線計畫：課表照路線 units 的順序', () => {
  const content = createContentRepository(bigCatalog());

  it('單元順序不是編號順序時，課表照路線的順序（單元內照課序）', () => {
    const plan = routeLogic.routePlan('hobby', createEmptySnapshot(T0), content)!;
    expect(plan.lessons).toEqual(['61-1', '61-2', '60-1', '60-2', '50-1', '50-2', '1-1', '1-2', '1-3', '1-4', '1-5']);
  });

  it('路線沒列的單元不出現；重複的單元只算一次', () => {
    const b = bigCatalog(5);
    b.routes[1]!.units = [1, 50, 1];
    const c = createContentRepository(b);
    const plan = routeLogic.routePlan('hobby', createEmptySnapshot(T0), c)!;
    expect(plan.lessons).toEqual(['1-1', '1-2', '1-3', '1-4', '1-5', '50-1', '50-2']);
  });

  it('300 個詞彙單元（1200 課）：課表長度正確、順序照路線', () => {
    const plan = routeLogic.routePlan('chat', createEmptySnapshot(T0), content)!;
    const unitsInPlan = [...new Set(plan.lessons.map((id) => Number(id.split('-')[0])))];
    expect(unitsInPlan.slice(0, 7)).toEqual([0, 1, 50, 100, 101, 60, 61]);
    expect(unitsInPlan.slice(7, 10)).toEqual([102, 103, 104]);
    expect(plan.lessons.length).toBe(1 + 5 + 2 + 4 * 2 + 4 + 4 * 298);
    expect(plan.graduationUnlocked).toBe(false);
  });

  it('畢業考：路線內的課都完成才開放（路線外的課不算）', () => {
    const s = createEmptySnapshot(T0);
    s.goal = 'hobby';
    const plan0 = routeLogic.routePlan('hobby', s, content)!;
    pass(s, ...plan0.lessons.slice(0, -1));
    expect(routeLogic.routePlan('hobby', s, content)!.graduationUnlocked).toBe(false);
    pass(s, ...plan0.lessons);
    expect(routeLogic.routePlan('hobby', s, content)!.graduationUnlocked).toBe(true);
  });
});

describe('解鎖照路線順序', () => {
  const content = createContentRepository(bigCatalog());

  it('路線第一課的後面才是第二課：編號小的單元排在後面時，不擋前面的', () => {
    const s = createEmptySnapshot(T0);
    s.goal = 'hobby';
    // 路線順序：61-1 在最前面，1-1 在最後面
    expect(queries.lessonAccess(s, content, '61-1').canTakeQuiz).toBe(true);
    expect(queries.lessonAccess(s, content, '61-2').canTakeQuiz).toBe(false);
    expect(queries.lessonAccess(s, content, '1-1').canTakeQuiz).toBe(false);
    expect(queries.currentLesson(s, content)).toBe('61-1');
    pass(s, '61-1');
    expect(queries.lessonAccess(s, content, '61-2').canTakeQuiz).toBe(true);
    expect(queries.currentLesson(s, content)).toBe('61-2');
  });

  it('知識課沒有新詞，考過文章題就解鎖下一課（跨單元也行）', () => {
    const s = createEmptySnapshot(T0);
    s.goal = 'hobby';
    pass(s, '61-1', '61-2');
    expect(queries.lessonAccess(s, content, '60-1').canTakeQuiz).toBe(true);
    expect(queries.lessonAccess(s, content, '60-2').canTakeQuiz).toBe(false);
    pass(s, '60-1');
    expect(queries.lessonAccess(s, content, '60-2').canTakeQuiz).toBe(true);
    // 看過但沒考過的知識課不算完成
    s.lessons['60-2'] = { viewedAt: T0, bestRatio: null, passedAt: null, attempts: 0 };
    expect(queries.lessonAccess(s, content, '50-1').canTakeQuiz).toBe(false);
    expect(queries.lessonAccess(s, content, '60-2').status).not.toBe('completed');
  });

  it('單元狀態：知識單元全部考過才算完成', () => {
    const s = createEmptySnapshot(T0);
    s.goal = 'hobby';
    expect(queries.unitStatus(s, content, 60)).toBe('locked');
    pass(s, '61-1', '61-2');
    expect(queries.unitStatus(s, content, 60)).toBe('available');
    pass(s, '60-1', '60-2');
    expect(queries.unitStatus(s, content, 60)).toBe('completed');
  });

  it('沒選路線：照單元編號、課序', () => {
    const s = createEmptySnapshot(T0);
    expect(queries.lessonAccess(s, content, '1-1').canTakeQuiz).toBe(true);
    expect(queries.lessonAccess(s, content, '60-1').canTakeQuiz).toBe(false);
  });

  it('路線外的課：用全部課的順序判斷，不會因為不在路線就永遠開不了', () => {
    const s = createEmptySnapshot(T0);
    s.goal = 'hobby';
    // 單元 100 不在 hobby 路線；全部課的順序裡它在 61 之後
    expect(queries.lessonAccess(s, content, '100-1').canTakeQuiz).toBe(false);
  });

  it('大量單元：300 個單元的單元地圖狀態、目前的課算得夠快', () => {
    const s = createEmptySnapshot(T0);
    s.goal = 'chat';
    const t = performance.now();
    for (const u of content.bundle.units) queries.unitStatus(s, content, u.id);
    queries.currentLesson(s, content);
    expect(performance.now() - t).toBeLessThan(1500);
  });
});
