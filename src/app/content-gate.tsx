/**
 * 內容閘門（第 3 波，S0b）：換頁時依網址把這一頁要用的詞、句子、知識文章先載好，再畫頁面。
 *
 * 為什麼放在路由這層：ContentRepository 的 getSign／getSentence 是同步的、只查已載入的內容
 * （見 src/contracts/content.ts 第八節）。在這裡先載好，頁面和出題器就不用改成非同步。
 *
 * 每一頁要什麼由 ContentNeed 決定：回傳「還沒載入的單元和知識文章」。閘門會反覆
 * 「算需求 → 載入 → 再算」（載入詞之後才知道它的易混淆詞在哪個單元），最多 MAX_ROUNDS 輪。
 * 需求一開始就滿足時直接畫頁面，不會閃「載入中」。
 *
 * 範例內容、測試用的 createContentRepository(bundle) 全部已載入，閘門等於直接放行。
 */
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import type { ContentRepository, LessonId, UnitId } from '@/contracts/content';
import type { ItemId, ProgressSnapshot } from '@/contracts/progress';
import { parseItemId, parseKnowledgeItem } from '@/contracts/progress';
import { tokens } from '@/design/tokens';
import { useServices } from './services';

/** 一頁需要的內容 */
export interface ContentNeedResult {
  units: Iterable<UnitId>;
  knowledge?: Iterable<string>;
}

/** 依網址參數和目前進度算出需要的內容（會被呼叫好幾次，要是純函式） */
export type ContentNeed = (content: ContentRepository, ctx: { params: Record<string, string | undefined>; snapshot: ProgressSnapshot }) => ContentNeedResult;

const MAX_ROUNDS = 4;

/** 還沒載入的部分；全部載好回傳 null */
function missing(content: ContentRepository, need: ContentNeedResult): { units: UnitId[]; knowledge: string[] } | null {
  const units = [...new Set(need.units)].filter((u) => !content.isUnitLoaded(u));
  const knowledge = [...new Set(need.knowledge ?? [])].filter((id) => !content.getKnowledge(id));
  return units.length === 0 && knowledge.length === 0 ? null : { units, knowledge };
}

export function ContentGate({ need, children }: { need: ContentNeed; children: ReactNode }) {
  const { content, progress } = useServices();
  const params = useParams();
  const key = JSON.stringify(params);
  const compute = () => need(content, { params, snapshot: progress.getState().snapshot });
  // 只記「載完了／失敗」的結果（非同步才 set）；其餘時候由「現在還缺不缺」直接算出來
  const [done, setDone] = useState<{ key: string; status: 'ready' | 'error' } | null>(null);
  const status = done?.key === key ? done.status : missing(content, compute()) ? 'loading' : 'ready';

  useEffect(() => {
    const now = () => need(content, { params, snapshot: progress.getState().snapshot });
    if (!missing(content, now())) return;
    let alive = true;
    (async () => {
      for (let round = 0; round < MAX_ROUNDS; round++) {
        const m = missing(content, now());
        if (!m) break;
        await Promise.all([content.loadUnits(m.units), ...m.knowledge.map((id) => content.loadKnowledge(id))]);
      }
    })().then(
      () => alive && setDone({ key, status: 'ready' }),
      (e: unknown) => {
        console.error('[content] 載入失敗', e);
        if (alive) setDone({ key, status: 'error' });
      },
    );
    return () => {
      alive = false;
    };
    // 只在換頁（網址參數）時重算；進度變了不重載（作答時新加的項目都來自已載入的內容）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, content]);

  if (status === 'ready') return <>{children}</>;
  return (
    <p role="status" style={{ padding: tokens.space.xl, color: tokens.color.muted }}>
      {status === 'error' ? '內容載入失敗，請重新整理' : '載入中…'}
    </p>
  );
}

/* ================================================================
 * 各頁的需求
 * ================================================================ */

/** 路線的單元（沒選目標 = null，不限制） */
function routeUnits(content: ContentRepository, snapshot: ProgressSnapshot): Set<UnitId> | null {
  const r = snapshot.goal ? content.getRoute(snapshot.goal) : undefined;
  return r ? new Set(r.units) : null;
}

/** 某課（含）之前、限路線內的單元 */
function unitsThrough(content: ContentRepository, snapshot: ProgressSnapshot, lessonId: LessonId): UnitId[] {
  const target = content.getLesson(lessonId);
  if (!target) return [];
  const only = routeUnits(content, snapshot);
  const out = new Set<UnitId>([target.unit]);
  for (const l of content.lessonsInOrder()) {
    if (l.unit > target.unit || (l.unit === target.unit && l.order > target.order)) break;
    if (!only || only.has(l.unit)) out.add(l.unit);
  }
  return [...out];
}

/** 進度裡的項目（熟練度＋錯題本）在哪些單元、哪些知識文章 */
function progressNeeds(content: ContentRepository, snapshot: ProgressSnapshot): { units: UnitId[]; knowledge: string[] } {
  const units = new Set<UnitId>();
  const knowledge = new Set<string>();
  const ids = new Set<ItemId>([...(Object.keys(snapshot.items) as ItemId[]), ...(Object.keys(snapshot.mistakes) as ItemId[])]);
  for (const item of ids) {
    const p = parseItemId(item);
    if (p.kind === 'sign') {
      const u = content.unitOfSign(p.id);
      if (u !== undefined) units.add(u);
    } else if (p.kind === 'sentence') {
      const u = content.unitOfSentence(p.id);
      if (u !== undefined) units.add(u);
    } else knowledge.add(parseKnowledgeItem(p.id).articleId);
  }
  return { units: [...units], knowledge: [...knowledge] };
}

/** 示範詞、已載入的詞的易混淆詞所在單元（上課頁「怎麼分」、出題的錯誤選項用） */
function confusableUnits(content: ContentRepository, lessonId: LessonId): UnitId[] {
  const l = content.getLesson(lessonId);
  const out: UnitId[] = [];
  // 入門課的示範詞（demoSigns）在別的單元
  for (const id of l?.demoSigns ?? []) {
    const u = content.unitOfSign(id);
    if (u !== undefined) out.push(u);
  }
  for (const id of l?.newSigns ?? []) {
    for (const c of content.getSign(id)?.confusables ?? []) {
      const u = content.unitOfSign(c.signId);
      if (u !== undefined) out.push(u);
    }
  }
  return out;
}

/**
 * 知識文章的示範句、示範詞所在單元（文章頁要能播）。
 * 文章要先載入才知道引用了什麼；示範句載入後，再把句子裡每個詞的單元也算進來
 * （句子的詞可能在更早的單元）。閘門會一輪一輪補，不用一次算完。
 */
function knowledgeExampleUnits(content: ContentRepository, articleId: string | undefined): UnitId[] {
  const article = articleId ? content.getKnowledge(articleId) : undefined;
  if (!article) return [];
  const out: UnitId[] = [];
  const add = (u: UnitId | undefined) => u !== undefined && out.push(u);
  for (const sec of article.sections) {
    for (const sid of sec.exampleSentences ?? []) {
      add(content.unitOfSentence(sid));
      for (const g of content.getSentence(sid)?.gloss ?? []) add(content.unitOfSign(g));
    }
    for (const id of sec.exampleSigns ?? []) add(content.unitOfSign(id));
  }
  return out;
}

/** 上課頁、課後小考：本課和之前的課（限路線）＋易混淆詞＋進度裡的項目（舊課複習、錯題）＋知識文章和它的示範句、詞 */
export const lessonNeed: ContentNeed = (content, { params, snapshot }) => {
  const id = params.lessonId ?? '';
  const p = progressNeeds(content, snapshot);
  const kid = content.getLesson(id)?.knowledgeId;
  return {
    units: [...unitsThrough(content, snapshot, id), ...confusableUnits(content, id), ...knowledgeExampleUnits(content, kid), ...p.units],
    knowledge: [...(kid ? [kid] : []), ...p.knowledge],
  };
};

/** 單元考：等於那個單元最後一課（單元考）的需求 */
export const unitExamNeed: ContentNeed = (content, ctx) => {
  const unit = content.getUnit(Number(ctx.params.unitId));
  const last = unit?.lessons[unit.lessons.length - 1];
  return last ? lessonNeed(content, { ...ctx, params: { lessonId: last } }) : { units: [] };
};

/** 每日複習、錯題本：進度裡所有項目 */
export const progressNeed: ContentNeed = (content, { snapshot }) => progressNeeds(content, snapshot);

/** 畢業考、模擬題：考試路線的所有單元＋術科題的句子 */
export const examNeed: ContentNeed = (content, { params, snapshot }) => {
  const exam = content.getExam(params.examId ?? '');
  if (!exam) return { units: [] };
  const units = new Set<UnitId>(content.getRoute(exam.routeId)?.units ?? []);
  for (const sec of exam.sections) {
    if (sec.kind === 'generated') sec.units.forEach((u) => units.add(u));
    if (sec.kind === 'practical')
      for (const it of sec.items)
        for (const sid of it.sentenceIds) {
          const u = content.unitOfSentence(sid);
          if (u !== undefined) units.add(u);
        }
    if (sec.kind === 'dialogue')
      for (const did of sec.dialogueIds) for (const t of content.getDialogue(did)?.turns ?? []) {
        const u = content.unitOfSentence(t.sentenceId);
        if (u !== undefined) units.add(u);
      }
  }
  return { units: [...units, ...progressNeeds(content, snapshot).units] };
};

/** 對話模擬：對話裡的句子和它們用到的詞（詞都在對話單元或之前學過） */
export const dialogueNeed: ContentNeed = (content, { params, snapshot }) => {
  const list = params.dialogueId ? [content.getDialogue(params.dialogueId)].filter((d) => !!d) : content.bundle.dialogues;
  const units = new Set<UnitId>();
  for (const d of list) {
    const unit = content.getUnit(d.unit);
    const last = unit?.lessons[unit.lessons.length - 1];
    if (last) unitsThrough(content, snapshot, last).forEach((u) => units.add(u));
    for (const t of d.turns) {
      const u = content.unitOfSentence(t.sentenceId);
      if (u !== undefined) units.add(u);
    }
  }
  return { units };
};

/** 速度階梯：打開過的課、練過的句子 */
export const speedLadderNeed: ContentNeed = (content, { snapshot }) => {
  const units = new Set<UnitId>();
  for (const [id, r] of Object.entries(snapshot.lessons)) {
    if (r && (r.viewedAt != null || r.attempts > 0)) unitsThrough(content, snapshot, id).forEach((u) => units.add(u));
  }
  for (const sid of Object.keys(snapshot.speedLadder)) {
    const u = content.unitOfSentence(sid);
    if (u !== undefined) units.add(u);
  }
  return { units };
};
