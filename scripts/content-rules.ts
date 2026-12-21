/**
 * 內容的跨檔案規則（GOAL B1–B3、C3）。純函式，validate-content.ts 和 Vitest 都用。
 * 格式（zod）由 assembleContentBundle 檢查；這裡檢查「內容之間對不對得起來」。
 */
import type { ContentBundle } from '../src/contracts/content';
import { SOURCE_PENDING, compareLessons, isSourcePending, parseLessonId, sourcesOf, spellText } from '../src/contracts/content';
import { checkMotionTiming } from '../src/contracts/pose-helpers';

export interface RuleResult {
  errors: string[];
  warnings: string[];
}

export interface RuleOptions {
  /**
   * 嚴格模式（最終驗收用）：單元 0–11 都要有、每個詞都要有姿勢資料、每條路線都要有畢業考。
   * 非嚴格模式這些只是警告，讓第 1 波（只有文字）也能過。
   */
  strict?: boolean;
}

/** 每課新詞數。GOAL B1 是 4–6；產品規劃的範例課（1-1、1-2）只有 3 個，所以 3 只警告。 */
export const NEW_SIGNS_MIN = 3;
export const NEW_SIGNS_TARGET_MIN = 4;
export const NEW_SIGNS_MAX = 6;
/** 基礎手勢課（新詞全是 kind ≠ word）每課最多幾個：字母、注音一次教一排 */
export const NEW_BASICS_MAX = 10;
/** 每課句子數（2–3）。不足只警告（前幾課詞太少） */
export const SENTENCES_TARGET = [2, 3] as const;

export function checkContent(b: ContentBundle, opts: RuleOptions = {}): RuleResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const strictOrWarn = (msg: string) => (opts.strict ? errors : warnings).push(msg);

  const dup = (kind: string, ids: (string | number)[]) => {
    const seen = new Set<string | number>();
    for (const id of ids) {
      if (seen.has(id)) errors.push(`${kind} id 重複：${id}`);
      seen.add(id);
    }
  };
  dup('單元', b.units.map((u) => u.id));
  dup('課', b.lessons.map((l) => l.id));
  dup('詞', b.signs.map((s) => s.id));
  dup('句子', b.sentences.map((s) => s.id));
  dup('路線', b.routes.map((r) => r.id));
  dup('考試', b.exams.map((e) => e.id));
  dup('對話', b.dialogues.map((d) => d.id));

  const signs = new Map(b.signs.map((s) => [s.id, s]));
  const sentences = new Map(b.sentences.map((s) => [s.id, s]));
  const lessons = new Map(b.lessons.map((l) => [l.id, l]));
  const ordered = b.lessons.slice().sort(compareLessons);

  // 單元
  for (const u of b.units) {
    for (const lid of u.lessons) {
      const l = lessons.get(lid);
      if (!l) errors.push(`單元 ${u.id} 列了不存在的課 ${lid}`);
      else if (l.unit !== u.id) errors.push(`課 ${lid} 的 unit 是 ${l.unit}，卻列在單元 ${u.id}`);
    }
    const last = lessons.get(u.lessons[u.lessons.length - 1] ?? '');
    // 知識單元（track = knowledge）沒有單元考：每篇文章自己有課後題
    if (u.id !== 0 && u.track !== 'knowledge' && last && last.kind !== 'unit-exam')
      errors.push(`單元 ${u.id} 最後一課（${last.id}）要是單元考（kind: unit-exam）`);
  }
  for (let id = 0; id <= 11; id++) if (!b.units.some((u) => u.id === id)) strictOrWarn(`缺少單元 ${id}`);

  // 課
  const firstLesson = new Map<string, string>(); // 詞 id → 第一次教的課
  for (const l of ordered) {
    const { unit, order } = parseLessonId(l.id);
    if (unit !== l.unit || order !== l.order) errors.push(`課 ${l.id} 的 unit/order（${l.unit}/${l.order}）跟 id 不一致`);
    if (!b.units.some((u) => u.lessons.includes(l.id))) errors.push(`課 ${l.id} 沒有列在任何單元裡`);
    const basicsLesson = l.newSigns.length > 0 && l.newSigns.every((id) => (signs.get(id)?.kind ?? 'word') !== 'word');
    if (l.kind === 'lesson' && basicsLesson) {
      // 基礎手勢課：一次可以教多一點，沒有句子（指拼練習詞代替）
      const n = l.newSigns.length;
      if (n > NEW_BASICS_MAX) errors.push(`課 ${l.id} 有 ${n} 個基礎手勢（最多 ${NEW_BASICS_MAX} 個）`);
      for (const f of l.fingerspell ?? []) {
        if (!spellText(f.text, b.signs)) errors.push(`課 ${l.id} 的指拼練習詞「${f.text}」有字母或注音還沒有對應的基礎手勢`);
      }
    } else if (l.kind === 'lesson') {
      const n = l.newSigns.length;
      if (n < NEW_SIGNS_MIN || n > NEW_SIGNS_MAX) errors.push(`課 ${l.id} 有 ${n} 個新詞（要 ${NEW_SIGNS_TARGET_MIN}–${NEW_SIGNS_MAX} 個）`);
      else if (n < NEW_SIGNS_TARGET_MIN) warnings.push(`課 ${l.id} 只有 ${n} 個新詞（目標 ${NEW_SIGNS_TARGET_MIN}–${NEW_SIGNS_MAX}）`);
      const ns = l.sentences.length;
      if (ns < SENTENCES_TARGET[0] || ns > SENTENCES_TARGET[1]) warnings.push(`課 ${l.id} 有 ${ns} 句（目標 ${SENTENCES_TARGET[0]}–${SENTENCES_TARGET[1]} 句）`);
    } else if (l.kind === 'knowledge') {
      if (!l.knowledgeId) errors.push(`知識課 ${l.id} 沒有 knowledgeId`);
      else if (!b.knowledge.some((k) => k.id === l.knowledgeId)) errors.push(`知識課 ${l.id} 的文章 ${l.knowledgeId} 不存在`);
      if (l.newSigns.length > 0) errors.push(`課 ${l.id}（knowledge）不應該有新詞`);
    } else if (l.newSigns.length > 0) {
      errors.push(`課 ${l.id}（${l.kind}）不應該有新詞`);
    }
    for (const sid of l.newSigns) {
      const s = signs.get(sid);
      if (!s) errors.push(`課 ${l.id} 的新詞 ${sid} 不存在`);
      else if (s.lesson !== l.id) errors.push(`詞 ${sid} 的 lesson 是 ${s.lesson}，卻列在課 ${l.id} 的新詞`);
      if (firstLesson.has(sid)) errors.push(`詞 ${sid} 在 ${firstLesson.get(sid)} 和 ${l.id} 都當新詞`);
      else firstLesson.set(sid, l.id);
    }
    for (const sid of l.demoSigns ?? []) if (!signs.has(sid)) errors.push(`課 ${l.id} 的示範詞 ${sid} 不存在`);
    for (const id of l.sentences) {
      const s = sentences.get(id);
      if (!s) errors.push(`課 ${l.id} 的句子 ${id} 不存在`);
      else if (s.lesson !== l.id) errors.push(`句子 ${id} 的 lesson 是 ${s.lesson}，卻列在課 ${l.id}`);
    }
    for (const id of l.examScope ?? []) if (!lessons.has(id)) errors.push(`單元考 ${l.id} 的範圍 ${id} 不存在`);
  }

  // 詞
  let pendingSources = 0;
  // 沒有動作的詞分兩種：出處待查（查不到比法，本來就做不出動作）只列報告；
  // 有出處卻沒有動作＝該做還沒做，嚴格模式算錯誤
  const pendingNoMotion: string[] = [];
  const sourcedNoMotion: string[] = [];
  for (const s of b.signs) {
    if (!lessons.has(s.lesson)) errors.push(`詞 ${s.id} 的課 ${s.lesson} 不存在`);
    else if (!firstLesson.has(s.id)) errors.push(`詞 ${s.id} 沒有列在課 ${s.lesson} 的新詞`);
    if (sourcesOf(s.source).length === 0) errors.push(`詞 ${s.id} 沒有 source`);
    else if (isSourcePending(s.source)) pendingSources++;
    if (isSourcePending(s.source) && s.reviewed) errors.push(`詞 ${s.id} 出處待查卻標成已審`);
    if (s.kind !== 'word' && !s.symbol) errors.push(`詞 ${s.id}（${s.kind}）要寫 symbol`);
    for (const c of s.confusables) {
      if (c.signId === s.id) errors.push(`詞 ${s.id} 的易混淆詞不能是自己`);
      else if (!signs.has(c.signId)) errors.push(`詞 ${s.id} 的易混淆詞 ${c.signId} 不存在`);
    }
    if (s.motion === null) (isSourcePending(s.source) ? pendingNoMotion : sourcedNoMotion).push(s.id);
    else for (const m of checkMotionTiming(s.motion)) errors.push(`詞 ${s.id} 的姿勢：${m}`);
  }
  if (pendingNoMotion.length > 0) {
    warnings.push(`${pendingNoMotion.length} 個詞出處待查、沒有動作（motion: null，不算錯誤）：${groupByLesson(pendingNoMotion, signs)}`);
  }
  if (sourcedNoMotion.length > 0) {
    strictOrWarn(`${sourcedNoMotion.length} 個詞有出處卻還沒有姿勢資料（motion: null）：${groupByLesson(sourcedNoMotion, signs)}`);
  }

  // 句子：每個詞都要在本課或之前學過
  for (const s of b.sentences) {
    const l = lessons.get(s.lesson);
    if (!l) {
      errors.push(`句子 ${s.id} 的課 ${s.lesson} 不存在`);
      continue;
    }
    if (!s.source.trim()) errors.push(`句子 ${s.id} 沒有 source`);
    if (s.source.trim() === SOURCE_PENDING) pendingSources++;
    if (s.source.trim() === SOURCE_PENDING && s.reviewed) errors.push(`句子 ${s.id} 出處待查卻標成已審`);
    for (const g of s.gloss) {
      const first = firstLesson.get(g);
      if (!signs.has(g)) errors.push(`句子 ${s.id} 用了不存在的詞 ${g}`);
      else if (!first) errors.push(`句子 ${s.id} 用的詞 ${g} 沒有在任何課教`);
      else if (compareLessons(parseLessonId(first), l) > 0) errors.push(`句子 ${s.id}（課 ${s.lesson}）用了還沒學的詞 ${g}（課 ${first} 才教）`);
    }
    for (const nm of s.nonManual ?? []) {
      if (nm.from > nm.to || nm.to >= s.gloss.length) errors.push(`句子 ${s.id} 的表情範圍 ${nm.from}–${nm.to} 超出詞數`);
    }
    if (!b.lessons.some((x) => x.sentences.includes(s.id))) warnings.push(`句子 ${s.id} 沒有列在任何課`);
  }
  if (pendingSources > 0) warnings.push(`${pendingSources} 個詞或句子的出處是「待查」（請列在 src/content/TODO-sources.md）`);

  // 路線與考試
  for (const r of b.routes) {
    for (const u of r.units) if (!b.units.some((x) => x.id === u)) strictOrWarn(`路線 ${r.id} 的單元 ${u} 不存在`);
    if (!b.exams.some((e) => e.id === r.graduationExamId)) strictOrWarn(`路線 ${r.id} 的畢業考 ${r.graduationExamId} 不存在`);
  }
  for (const e of b.exams) {
    if (!b.routes.some((r) => r.id === e.routeId)) warnings.push(`考試 ${e.id} 的路線 ${e.routeId} 不存在`);
    for (const sec of e.sections) {
      if (sec.kind === 'written') for (const it of sec.items) if (it.answer >= it.choices.length) errors.push(`考試 ${e.id} 題 ${it.id} 的答案超出選項`);
      if (sec.kind === 'practical')
        for (const it of sec.items) for (const sid of it.sentenceIds) if (!sentences.has(sid)) errors.push(`考試 ${e.id} 題 ${it.id} 的句子 ${sid} 不存在`);
      if (sec.kind === 'dialogue') for (const d of sec.dialogueIds) if (!b.dialogues.some((x) => x.id === d)) errors.push(`考試 ${e.id} 的對話 ${d} 不存在`);
    }
  }
  // 知識文章（第 3 波）
  dup('知識文章', b.knowledge.map((k) => k.id));
  for (const k of b.knowledge) {
    if (!b.lessons.some((l) => l.knowledgeId === k.id)) warnings.push(`知識文章 ${k.id} 沒有任何課用到`);
    for (const sec of k.sections) {
      if (isSourcePending(sec.source)) strictOrWarn(`知識文章 ${k.id}「${sec.heading}」的出處是待查`);
      if (sourcesOf(sec.source).every((x) => x === '自編')) errors.push(`知識文章 ${k.id}「${sec.heading}」的出處不能只寫「自編」`);
      for (const sid of sec.exampleSentences ?? []) if (!sentences.has(sid)) errors.push(`知識文章 ${k.id} 的示範句 ${sid} 不存在`);
      for (const gid of sec.exampleSigns ?? []) if (!signs.has(gid)) errors.push(`知識文章 ${k.id} 的示範詞 ${gid} 不存在`);
    }
    dup(`知識文章 ${k.id} 的題目`, k.questions.map((q) => q.id));
    for (const q of k.questions) if (q.answer >= q.choices.length) errors.push(`知識文章 ${k.id} 題 ${q.id} 的答案超出選項`);
    if (k.sections.some((s) => isSourcePending(s.source)) && k.reviewed) errors.push(`知識文章 ${k.id} 有待查出處卻標成已審`);
  }

  for (const d of b.dialogues) for (const t of d.turns) if (!sentences.has(t.sentenceId)) errors.push(`對話 ${d.id} 的句子 ${t.sentenceId} 不存在`);
  for (const id of ['hobby', 'chat', 'grade-c', 'grade-b', 'teach'] as const) {
    if (!b.routes.some((r) => r.id === id)) strictOrWarn(`缺少路線 ${id}`);
  }

  return { errors, warnings };
}

/** 把詞 id 依課分組，報告比較好讀：「50-1：a、b；51-2：c」 */
function groupByLesson(ids: string[], signs: Map<string, { lesson: string }>): string {
  const by = new Map<string, string[]>();
  for (const id of ids) {
    const l = signs.get(id)?.lesson ?? '?';
    by.set(l, [...(by.get(l) ?? []), id]);
  }
  return [...by].map(([l, xs]) => `${l}：${xs.join('、')}`).join('；');
}
