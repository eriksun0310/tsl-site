/**
 * 組卷：依 QuizRequest 決定考哪些項目、出幾題、每題什麼題型。
 *
 * 規則（docs/product-plan.md「考試模式」、src/contracts/quiz.ts 注解）：
 * - 課後小考 10 題：本課 6、舊課 4；舊課優先抽錯題本（到期的優先）、答錯過的、快忘記的。
 *   沒有舊課時全部出本課；舊課不夠 4 題時用本課補。
 * - 單元考 20 題，抽整個單元（examScope 或同單元所有一般課），題型混合。
 * - 每日複習約 10 題，從「快忘記」的項目抽（見 store/queries.ts dailyReviewItems）。
 * - 錯題本練習只出到期的。
 * - 句子題只用每個詞都學過的句子。
 * - 題型有開始的課（QUESTION_TYPE_FROM）；路線 emphasis 加重題型；同一份考試裡題型盡量分散。
 * - 排列：由易到難（看手語選意思在前、自己比在最後）。
 */
import type { Lesson, LessonId, QuestionType, SignId } from '@/contracts/content';
import { QUESTION_TYPES, compareLessons } from '@/contracts/content';
import type { ItemId, MistakeEntry } from '@/contracts/progress';
import type { Question, Quiz, QuizContext, QuizRequest } from '@/contracts/quiz';
import { QUIZ_RULES } from '@/contracts/quiz';
import { shuffle } from '@/contracts/runtime';
import { forgetScore, queries } from '@/store/queries';
import type { AssemblyType, BuildEnv, Draft } from './builders';
import { buildQuestion, typesOfItem } from './builders';
import type { Item } from './items';
import {
  itemFromId,
  itemLesson,
  knowledgeToItem,
  laterLesson,
  lessonAtOrAfter,
  sentenceToItem,
  signToItem,
  spellToItem,
  typeOpenAt,
  weightedPick,
} from './items';
import { lessonsForGoal } from '@/store/queries';

/** 題目排列順序（由易到難；知識題的 written 放在自己比前面） */
export const TYPE_ORDER: readonly AssemblyType[] = [
  'recognize',
  'handshape-name',
  'name-handshape',
  'pick-sign',
  'direction',
  'spot-error',
  'fingerspell',
  'sentence',
  'order',
  'written',
  'produce',
];

type Origin = Question['origin'];

/** 一次組卷的狀態 */
class Assembler {
  readonly used = new Set<string>();
  readonly typeCount: Record<string, number> = Object.fromEntries(QUESTION_TYPES.map((t) => [t, 0]));
  readonly out: { draft: Draft; origin: Origin }[] = [];

  constructor(
    readonly env: BuildEnv,
    readonly weights: Record<QuestionType, number>,
    /** 限定題型（考試題組的 generated 區塊用） */
    readonly allowed: readonly QuestionType[] = QUESTION_TYPES,
  ) {}

  private typesFor(item: Item): AssemblyType[] {
    return typesOfItem(item).filter((t) => (t === 'written' ? this.allowed === QUESTION_TYPES : this.allowed.includes(t) && typeOpenAt(t, this.env.frontier)));
  }

  /** 幫一個項目出一題（不重複同一個項目＋題型，除非 allowRepeat）。出不了回傳 false */
  private addOne(item: Item, origin: Origin, allowRepeat: boolean): boolean {
    let types = this.typesFor(item).filter((t) => allowRepeat || !this.used.has(`${item.id}|${t}`));
    // 整份考試的第一題當暖身：能出「看手語選意思」就出這個
    if (this.out.length === 0 && types.includes('recognize')) types = ['recognize', ...types.filter((t) => t !== 'recognize')];
    while (types.length > 0) {
      const i =
        this.out.length === 0 && types[0] === 'recognize'
          ? 0
          : weightedPick(
              this.env.rng,
              types.map((t) => (t === 'written' ? 1 : (this.weights[t] ?? 1)) / (1 + (this.typeCount[t] ?? 0))),
            );
      const t = types[i < 0 ? 0 : i] as AssemblyType;
      const d = buildQuestion(this.env, item, t);
      this.used.add(`${item.id}|${t}`);
      if (d) {
        this.typeCount[t] = (this.typeCount[t] ?? 0) + 1;
        this.out.push({ draft: d, origin });
        return true;
      }
      types = types.filter((x) => x !== t);
    }
    return false;
  }

  /**
   * 從 items（依優先順序）出 n 題：一輪一個項目一題，輪完再來一輪換題型；
   * 不同題型都用完了，allowRepeat 時才重複題型（選項會重新洗過）。回傳實際出了幾題。
   */
  fill(items: readonly Item[], n: number, origin: (item: Item) => Origin, opts: { allowRepeat?: boolean; maxRounds?: number } = {}): number {
    const start = this.out.length;
    const target = start + n;
    for (const repeat of opts.allowRepeat ? [false, true] : [false]) {
      let rounds = 0;
      while (this.out.length < target && rounds < (opts.maxRounds ?? Infinity)) {
        rounds++;
        let added = 0;
        for (const item of items) {
          if (this.out.length >= target) break;
          if (this.addOne(item, origin(item), repeat)) added++;
        }
        if (added === 0) break;
      }
    }
    return this.out.length - start;
  }

  questions(): Question[] {
    const sorted = this.out
      .map((x, i) => ({ ...x, i }))
      .sort((a, b) => TYPE_ORDER.indexOf(a.draft.type) - TYPE_ORDER.indexOf(b.draft.type) || a.i - b.i);
    // 第一題是暖身題就留在第一
    const first = this.out[0];
    if (first && first.draft.type === 'recognize') {
      const k = sorted.findIndex((x) => x.i === 0);
      sorted.unshift(...sorted.splice(k, 1));
    }
    return sorted.map((x, n) => ({ ...x.draft, id: `q${n + 1}`, origin: x.origin }) as Question);
  }
}

/* ---------- 共用 ---------- */

function routeWeights(ctx: QuizContext): Record<QuestionType, number> {
  const route = ctx.routeId ? ctx.content.getRoute(ctx.routeId) : undefined;
  return Object.fromEntries(QUESTION_TYPES.map((t) => [t, route?.emphasis[t] ?? 1])) as Record<QuestionType, number>;
}

function makeEnv(ctx: QuizContext, frontier: LessonId): BuildEnv {
  const learnedSigns = new Set<SignId>(ctx.content.signsLearnedThrough(frontier));
  const learnedSentences = ctx.content.bundle.sentences.filter(
    (s) => lessonAtOrAfter(frontier, s.lesson) && s.gloss.every((g) => learnedSigns.has(g)),
  );
  return { ctx, rng: ctx.rng, learnedSigns, learnedSentences, frontier };
}

/** 一課的項目：新詞＋句子（句子只取每個詞到 throughLesson 都學過的） */
function lessonItems(ctx: QuizContext, lesson: Lesson, throughLesson: LessonId): Item[] {
  const out: Item[] = [];
  for (const id of lesson.newSigns) {
    const s = ctx.content.getSign(id);
    // 還沒載入的詞（getSign 回傳 undefined）略過
    if (s) out.push(signToItem(s));
  }
  for (const id of lesson.sentences) {
    const s = ctx.content.getSentence(id);
    if (s && ctx.content.isSentenceAvailable(id, throughLesson)) out.push(sentenceToItem(s));
  }
  // 基礎手勢課的指拼練習詞（拼不出來、手勢沒載入的，出題時才略過）
  for (const f of lesson.fingerspell ?? []) out.push(spellToItem(lesson.id, f.text, f.zh));
  return out;
}

function mistakeOf(ctx: QuizContext, id: ItemId): MistakeEntry | undefined {
  return ctx.progress.mistakes[id];
}

/**
 * 複習的優先順序：錯題本到期 → 錯題本未到期 → 答錯過 → 其他；同一級依「快忘記」分數。
 * 先洗牌再穩定排序，分數一樣的隨機。
 */
function reviewPriority(ctx: QuizContext, items: Item[]): Item[] {
  const { progress: s, now } = ctx;
  const tier = (it: Item) => {
    const m = mistakeOf(ctx, it.id);
    if (m && m.dueAt <= now) return 0;
    if (m) return 1;
    if ((s.items[it.id]?.wrong ?? 0) > 0) return 2;
    return 3;
  };
  const due = (it: Item) => mistakeOf(ctx, it.id)?.dueAt ?? 0;
  return shuffle(ctx.rng, items).sort(
    (a, b) => tier(a) - tier(b) || (tier(a) === 0 ? due(a) - due(b) : 0) || forgetScore(s, b.id, now) - forgetScore(s, a.id, now),
  );
}

function originFor(ctx: QuizContext, fallback: Origin) {
  return (it: Item): Origin => (mistakeOf(ctx, it.id) ? 'mistake' : fallback);
}

function emptyQuiz(ctx: QuizContext, req: QuizRequest, key: string, shortfall: string): Quiz {
  return { id: quizId(ctx, req, key), request: req, questions: [], passRatio: QUIZ_RULES.passRatio, shortfall };
}

function quizId(ctx: QuizContext, req: QuizRequest, key: string): string {
  return `${req.kind}:${key}:${ctx.now}`;
}

function shortfallText(got: number, want: number, why: string): string | undefined {
  return got < want ? `只出得了 ${got} 題（要 ${want} 題）：${why}` : undefined;
}

/** 路線內的課 id；沒選路線（或路線不存在）回傳 null = 不限 */
function routeLessonSet(ctx: QuizContext): Set<LessonId> | null {
  const id = ctx.routeId ?? ctx.progress.goal;
  if (!id || !ctx.content.getRoute(id)) return null;
  return new Set(lessonsForGoal({ ...ctx.progress, goal: id }, ctx.content).map((l) => l.id));
}

/* ---------- 課後小考 ---------- */

/**
 * 知識課小考：從文章的 questions 出 written 題。
 * 題數照 lessonTotal；文章題目不夠就全出並寫 shortfall。文章沒載入時出空卷並說明。
 * 答錯的題會進錯題本（itemId = knowledge:<文章>/<題>），每日複習、錯題本能再出。
 */
function knowledgeQuiz(req: QuizRequest & { kind: 'lesson' }, ctx: QuizContext, lesson: Lesson): Quiz {
  const article = lesson.knowledgeId ? ctx.content.getKnowledge(lesson.knowledgeId) : undefined;
  if (!article) return emptyQuiz(ctx, req, lesson.id, lesson.knowledgeId ? `知識文章「${lesson.knowledgeId}」還沒載入` : '這課沒有指定知識文章');
  const env = makeEnv(ctx, lesson.id);
  const asm = new Assembler(env, routeWeights(ctx));
  const items = article.questions.map((q) => knowledgeToItem(article, q, lesson.id));
  // 錯題本的題排前面（題目超過 10 題時優先練答錯的），其他隨機；每題只出一次
  asm.fill(reviewPriority(ctx, items), QUIZ_RULES.lessonTotal, originFor(ctx, 'current'), { maxRounds: 1 });
  // 文章題目依原本順序不重要；questions() 會照題型排，written 同型保持抽出順序
  const questions = asm.questions();
  return {
    id: quizId(ctx, req, lesson.id),
    request: req,
    questions,
    passRatio: QUIZ_RULES.passRatio,
    shortfall: shortfallText(questions.length, QUIZ_RULES.lessonTotal, `本課文章只有 ${article.questions.length} 題`),
  };
}

function lessonQuiz(req: QuizRequest & { kind: 'lesson' }, ctx: QuizContext): Quiz {
  const lesson = ctx.content.getLesson(req.lessonId);
  if (!lesson) return emptyQuiz(ctx, req, req.lessonId, `找不到課 ${req.lessonId}`);
  if (lesson.kind === 'unit-exam') return unitExam({ kind: 'unit-exam', unit: lesson.unit, lessonId: lesson.id }, ctx, req);
  if (lesson.kind === 'intro') return emptyQuiz(ctx, req, req.lessonId, '入門課沒有小考');
  if (lesson.kind === 'knowledge') return knowledgeQuiz(req, ctx, lesson);

  const env = makeEnv(ctx, lesson.id);
  const asm = new Assembler(env, routeWeights(ctx));
  const current = shuffle(ctx.rng, lessonItems(ctx, lesson, lesson.id));
  // 舊課：排在本課前面的一般課；選了路線時只取路線內的（路線沒選的單元沒學過，不能出舊課題）
  const routeLessons = routeLessonSet(ctx);
  const earlier = ctx.content
    .lessonsInOrder()
    .filter((l) => compareLessons(l, lesson) < 0 && l.kind === 'lesson' && (!routeLessons || routeLessons.has(l.id)));
  const reviewItems = reviewPriority(
    ctx,
    earlier.flatMap((l) => lessonItems(ctx, l, lesson.id)),
  );

  // 舊課 4 題：每個項目一題，從優先順序最前面的開始
  const reviewWant = reviewItems.length > 0 ? QUIZ_RULES.lessonReview : 0;
  asm.fill(reviewItems, reviewWant, originFor(ctx, 'review'), { maxRounds: 1 });
  const reviewGot = asm.out.length;
  // 本課 6 題（舊課不夠就多出本課）；不同題型用完才重複
  asm.fill(current, QUIZ_RULES.lessonTotal - reviewGot, () => 'current', { allowRepeat: true });
  // 本課也出不滿，再用舊課補
  if (asm.out.length < QUIZ_RULES.lessonTotal) asm.fill(reviewItems, QUIZ_RULES.lessonTotal - asm.out.length, originFor(ctx, 'review'), { allowRepeat: true });

  const questions = asm.questions();
  return {
    id: quizId(ctx, req, lesson.id),
    request: req,
    questions,
    passRatio: QUIZ_RULES.passRatio,
    shortfall: shortfallText(questions.length, QUIZ_RULES.lessonTotal, `本課和舊課能出的題不夠`),
  };
}

/* ---------- 單元考 ---------- */

function unitExam(req: QuizRequest & { kind: 'unit-exam' }, ctx: QuizContext, original: QuizRequest = req): Quiz {
  const examLesson = ctx.content.getLesson(req.lessonId);
  const all = ctx.content.lessonsInOrder();
  const scope = examLesson?.examScope
    ? all.filter((l) => examLesson.examScope?.includes(l.id))
    : all.filter((l) => l.unit === req.unit && l.kind === 'lesson');
  if (scope.length === 0) return emptyQuiz(ctx, original, req.lessonId, `單元 ${req.unit} 沒有可以考的課`);

  const lastScope = scope[scope.length - 1] as Lesson;
  const frontier = examLesson ? laterLesson(lastScope.id, examLesson.id) : lastScope.id;
  const env = makeEnv(ctx, frontier);
  const asm = new Assembler(env, routeWeights(ctx));
  const items = scope.flatMap((l) => lessonItems(ctx, l, frontier));
  // 錯題本的排前面，其他隨機
  const mistakes = items.filter((it) => mistakeOf(ctx, it.id));
  const ordered = [...reviewPriority(ctx, mistakes), ...shuffle(ctx.rng, items.filter((it) => !mistakeOf(ctx, it.id)))];
  asm.fill(ordered, QUIZ_RULES.unitExamTotal, originFor(ctx, 'current'), { allowRepeat: true });

  const questions = asm.questions();
  return {
    id: quizId(ctx, original, req.lessonId),
    request: original,
    questions,
    passRatio: QUIZ_RULES.passRatio,
    shortfall: shortfallText(questions.length, QUIZ_RULES.unitExamTotal, `單元 ${req.unit} 的詞和句子不夠`),
  };
}

/* ---------- 每日複習、錯題本 ---------- */

/** 使用者進度最前面的課：打開過、考過、或答過題的課裡最後面那課 */
export function progressFrontier(ctx: QuizContext, items: Item[] = []): LessonId | null {
  let f: LessonId | null = null;
  for (const l of ctx.content.lessonsInOrder()) {
    const r = ctx.progress.lessons[l.id];
    if (r && (r.viewedAt != null || r.attempts > 0)) f = laterLesson(f, l.id);
  }
  for (const it of items) {
    const l = itemLesson(it);
    if (l) f = laterLesson(f, l);
  }
  return f;
}

function reviewQuiz(req: QuizRequest, ctx: QuizContext, ids: ItemId[], want: number, why: string): Quiz {
  const items = ids.map((id) => itemFromId(ctx.content, id)).filter((x): x is Item => !!x);
  const frontier = progressFrontier(ctx, items);
  if (!frontier || items.length === 0) return emptyQuiz(ctx, req, 'all', why);
  const env = makeEnv(ctx, frontier);
  const asm = new Assembler(env, routeWeights(ctx));
  const dueSet = new Set(queries.dueMistakes(ctx.progress, ctx.now).map((m) => m.itemId));
  asm.fill(items, want, (it) => (dueSet.has(it.id) ? 'mistake' : 'review'));
  const questions = asm.questions();
  return {
    id: quizId(ctx, req, dateKeyLike(ctx)),
    request: req,
    questions,
    passRatio: QUIZ_RULES.passRatio,
    shortfall: shortfallText(questions.length, want, why),
  };
}

function dateKeyLike(ctx: QuizContext): string {
  return String(Math.floor(ctx.now / 1000));
}

function dailyReview(req: QuizRequest, ctx: QuizContext): Quiz {
  const size = req.kind === 'daily-review' && req.size ? req.size : QUIZ_RULES.dailyReviewTotal;
  const ids = queries.dailyReviewItems(ctx.progress, ctx.now, size);
  return reviewQuiz(req, ctx, ids, size, '學過的詞還不多');
}

/** 錯題本一次最多練幾題 */
export const MISTAKE_PRACTICE_MAX = 20;

function mistakesQuiz(req: QuizRequest, ctx: QuizContext): Quiz {
  const ids = queries.dueMistakes(ctx.progress, ctx.now).map((m) => m.itemId).slice(0, MISTAKE_PRACTICE_MAX);
  const q = reviewQuiz(req, ctx, ids, ids.length, '今天沒有到期的錯題');
  return ids.length === 0 ? { ...q, shortfall: '今天沒有到期的錯題' } : q;
}

/* ---------- 畢業考、模擬題 ---------- */

function examQuiz(req: QuizRequest & { kind: 'exam' }, ctx: QuizContext): Quiz {
  const exam = ctx.content.getExam(req.examId);
  if (!exam) return emptyQuiz(ctx, req, req.examId, `找不到考試 ${req.examId}`);
  const questions: Question[] = [];
  const dialogueIds: string[] = [];
  const short: string[] = [];
  let n = 0;
  const nextId = () => `q${++n}`;

  for (const sec of exam.sections) {
    if (sec.kind === 'generated') {
      const scope = ctx.content.lessonsInOrder().filter((l) => sec.units.includes(l.unit) && l.kind === 'lesson');
      const last = scope[scope.length - 1];
      if (!last) {
        short.push(`「${sec.title}」沒有可以考的課`);
        continue;
      }
      const asm = new Assembler(makeEnv(ctx, last.id), routeWeights(ctx), sec.questionTypes);
      const items = shuffle(
        ctx.rng,
        scope.flatMap((l) => lessonItems(ctx, l, last.id)),
      );
      asm.fill(items, sec.count, () => 'current', { allowRepeat: true });
      const qs = asm.questions();
      if (qs.length < sec.count) short.push(`「${sec.title}」只出得了 ${qs.length} 題（要 ${sec.count} 題）`);
      for (const q of qs) questions.push({ ...q, id: nextId() });
    } else if (sec.kind === 'written') {
      for (const it of sec.items) {
        const order = shuffle(
          ctx.rng,
          it.choices.map((_, i) => i),
        );
        questions.push({
          id: nextId(),
          type: 'written',
          itemId: null,
          lessonId: null,
          origin: 'current',
          prompt: it.prompt,
          choices: order.map((i) => ({ label: it.choices[i] as string })),
          answerIndex: order.indexOf(it.answer),
          explanation: it.explanation,
        });
      }
    } else if (sec.kind === 'practical') {
      for (const it of sec.items) {
        questions.push({
          id: nextId(),
          type: 'practical',
          itemId: null,
          lessonId: null,
          origin: 'current',
          prompt: it.prompt,
          target: it.prompt,
          references: it.sentenceIds.map((sentenceId) => ({ kind: 'sentence', sentenceId })),
          rubric: it.rubric.slice(),
          timeLimitSec: it.timeLimitSec,
        });
      }
    } else {
      dialogueIds.push(...sec.dialogueIds);
    }
  }

  return {
    id: quizId(ctx, req, exam.id),
    request: req,
    questions,
    passRatio: exam.passRatio,
    timeLimitSec: exam.timeLimitSec,
    dialogueIds: dialogueIds.length ? dialogueIds : undefined,
    shortfall: short.length ? short.join('；') : undefined,
  };
}

/* ---------- 入口 ---------- */

export function generateQuiz(req: QuizRequest, ctx: QuizContext): Quiz {
  switch (req.kind) {
    case 'lesson':
      return lessonQuiz(req, ctx);
    case 'unit-exam':
      return unitExam(req, ctx);
    case 'daily-review':
      return dailyReview(req, ctx);
    case 'mistakes':
      return mistakesQuiz(req, ctx);
    case 'exam':
      return examQuiz(req, ctx);
  }
}
