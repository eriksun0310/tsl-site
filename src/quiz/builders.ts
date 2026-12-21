/**
 * 7 種題型的出題器：給一個項目（詞或句子），做出一題；做不出來（內容不夠）回傳 null。
 *
 * 錯誤選項的規則（product-plan「出題規則」）：
 * - 優先用易混淆詞（Sign.confusables，以及把這個詞列為易混淆的詞）
 * - 再來是同一課、其他已學過的詞
 * - 空間類的詞（spatial）在「看中文選手語」放一段左右相反版本（swap-hands 變體）
 * - 句子題只用已學過的句子；選項優先用跟正確答案共用詞的句子
 */
import type { ErrorVariantKind, LessonId, QuestionType, Sentence, Sign, SignId } from '@/contracts/content';
import { REFERENTS, REFERENT_LABELS, spellText } from '@/contracts/content';
import { normalizeSpellingChar } from '@/contracts/curriculum';
import type { AnimationRef, BasicsQuestion, CoreQuestion, TextChoice, WrittenQuestion } from '@/contracts/quiz';
import { QUIZ_RULES } from '@/contracts/quiz';
import type { Rng } from '@/contracts/runtime';
import { rngInt, shuffle } from '@/contracts/runtime';
import type { QuizContext } from '@/contracts/quiz';
import type { Item } from './items';
import { uniq } from './items';

/** 出題時的共用環境 */
export interface BuildEnv {
  ctx: QuizContext;
  rng: Rng;
  /** 已學過的詞（distractor 優先從這裡挑） */
  learnedSigns: Set<SignId>;
  /** 已學過、每個詞都學過的句子 */
  learnedSentences: Sentence[];
  /** 進度最前面的課（決定題型開放、哪些句子能當選項） */
  frontier: LessonId;
}

/** 題目還沒有 id、origin（由組卷的人填） */
export type Draft = DistributiveOmit<CoreQuestion | BasicsQuestion | WrittenQuestion, 'id' | 'origin'>;
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** 每種項目可以出的題型 */
export const SIGN_TYPES: readonly QuestionType[] = ['recognize', 'pick-sign', 'direction', 'spot-error', 'produce'];
export const SENTENCE_TYPES: readonly QuestionType[] = ['sentence', 'order', 'produce'];
/** 基礎手勢（kind ≠ word）可以出的題型：基礎手勢題＋看手語選意思、自己比（方向、找錯、看中文選手語不適用） */
export const BASICS_SIGN_TYPES: readonly QuestionType[] = ['handshape-name', 'name-handshape', 'recognize', 'produce'];

/** 組卷用的題型（QuestionType ＋ 知識題的 written） */
export type AssemblyType = QuestionType | 'written';

/** 這個項目可以出哪些題型（還沒依課序過濾） */
export function typesOfItem(item: Item): readonly AssemblyType[] {
  switch (item.kind) {
    case 'sign':
      return item.sign.kind === 'word' ? SIGN_TYPES : BASICS_SIGN_TYPES;
    case 'sentence':
      return SENTENCE_TYPES;
    case 'knowledge':
      return ['written'];
    case 'spell':
      return ['fingerspell'];
  }
}

const seed = (rng: Rng) => rngInt(rng, 2 ** 31);

/**
 * 一個詞的錯誤選項候選（依優先順序，不含自己、不含同中文的詞）：
 * 易混淆 → 反向易混淆 → 同課 → 其他已學過。
 * 只用已學過的詞（S6 合併 1：選項不能出現還沒學過的詞）。
 */
export function signDistractors(env: BuildEnv, target: Sign): Sign[] {
  const { content } = env.ctx;
  const learned = env.learnedSigns;
  const confusables = target.confusables.map((c) => c.signId);
  const reverse = content.bundle.signs.filter((s) => s.confusables.some((c) => c.signId === target.id)).map((s) => s.id);
  const learnedList = [...learned];
  const sameLesson = shuffle(
    env.rng,
    learnedList.filter((id) => content.getSign(id)?.lesson === target.lesson),
  );
  const others = shuffle(env.rng, learnedList);
  const ordered = uniq([
    ...confusables.filter((id) => learned.has(id)),
    ...reverse.filter((id) => learned.has(id)),
    ...sameLesson,
    ...others,
  ]);
  const out: Sign[] = [];
  const glosses = new Set([target.gloss]);
  for (const id of ordered) {
    if (id === target.id) continue;
    const s = content.getSign(id);
    if (!s || glosses.has(s.gloss)) continue;
    glosses.add(s.gloss);
    out.push(s);
  }
  return out;
}

/** 一個句子的錯誤選項候選：共用詞多的已學句子 → 其他已學句子（只用每個詞都學過的句子） */
export function sentenceDistractors(env: BuildEnv, target: Sentence): Sentence[] {
  const overlap = (s: Sentence) => s.gloss.filter((g) => target.gloss.includes(g)).length;
  const learned = shuffle(env.rng, env.learnedSentences).sort((a, b) => overlap(b) - overlap(a));
  const out: Sentence[] = [];
  const zh = new Set([target.zh]);
  for (const s of uniq(learned)) {
    if (s.id === target.id || zh.has(s.zh)) continue;
    zh.add(s.zh);
    out.push(s);
  }
  return out;
}

function recognize(env: BuildEnv, sign: Sign): Draft | null {
  const ds = signDistractors(env, sign).slice(0, QUIZ_RULES.textChoices - 1);
  if (ds.length < 1) return null;
  const opts = shuffle(env.rng, [sign, ...ds]);
  const choices: TextChoice[] = opts.map((s) => ({ label: s.gloss, signId: s.id }));
  return {
    type: 'recognize',
    itemId: `sign:${sign.id}`,
    lessonId: sign.lesson,
    prompt: '這是什麼意思？',
    stimulus: { kind: 'sign', signId: sign.id },
    choices,
    answerIndex: opts.indexOf(sign),
  };
}

function pickSign(env: BuildEnv, sign: Sign): Draft | null {
  const need = QUIZ_RULES.animationChoices - 1;
  const wrong: AnimationRef[] = [];
  const variants = env.ctx.availableErrorVariants(sign);
  if (sign.spatial && variants.includes('swap-hands')) {
    wrong.push({ kind: 'sign', signId: sign.id, variant: 'swap-hands', seed: seed(env.rng) });
  }
  for (const d of signDistractors(env, sign)) {
    if (wrong.length >= need) break;
    // 選項是動畫：還沒有姿勢資料的詞不能當選項
    if (!d.motion) continue;
    wrong.push({ kind: 'sign', signId: d.id });
  }
  if (wrong.length < 1) return null;
  const right: AnimationRef = { kind: 'sign', signId: sign.id };
  const choices = shuffle(env.rng, [right, ...wrong]);
  return {
    type: 'pick-sign',
    itemId: `sign:${sign.id}`,
    lessonId: sign.lesson,
    prompt: `哪一段是「${sign.gloss}」？`,
    target: sign.gloss,
    choices,
    answerIndex: choices.indexOf(right),
  };
}

function direction(_env: BuildEnv, sign: Sign): Draft | null {
  if (!sign.referent) return null;
  // 選項固定順序（比的人自己／我／旁邊的人），作答時比較好找
  const choices = REFERENTS.map((r) => ({ label: REFERENT_LABELS[r], referent: r }));
  return {
    type: 'direction',
    itemId: `sign:${sign.id}`,
    lessonId: sign.lesson,
    prompt: '對方比這個，是在指誰？',
    stimulus: { kind: 'sign', signId: sign.id },
    choices,
    answerIndex: REFERENTS.indexOf(sign.referent),
  };
}

function spotError(env: BuildEnv, sign: Sign): Draft | null {
  const kinds = env.ctx.availableErrorVariants(sign);
  if (kinds.length === 0) return null;
  // 空間類的詞優先考左右
  const kind: ErrorVariantKind = sign.spatial && kinds.includes('swap-hands') ? 'swap-hands' : (kinds[rngInt(env.rng, kinds.length)] as ErrorVariantKind);
  const right: AnimationRef = { kind: 'sign', signId: sign.id };
  const wrong: AnimationRef = { kind: 'sign', signId: sign.id, variant: kind, seed: seed(env.rng) };
  const choices = shuffle(env.rng, [right, wrong]);
  return {
    type: 'spot-error',
    itemId: `sign:${sign.id}`,
    lessonId: sign.lesson,
    prompt: `哪一段「${sign.gloss}」比對了？`,
    signId: sign.id,
    choices,
    answerIndex: choices.indexOf(right),
    errorKind: kind,
  };
}

function sentenceQ(env: BuildEnv, s: Sentence): Draft | null {
  const ds = sentenceDistractors(env, s).slice(0, QUIZ_RULES.textChoices - 1);
  if (ds.length < 1) return null;
  const opts = shuffle(env.rng, [s, ...ds]);
  return {
    type: 'sentence',
    itemId: `sentence:${s.id}`,
    lessonId: s.lesson,
    prompt: '這句是什麼意思？',
    stimulus: { kind: 'sentence', sentenceId: s.id },
    choices: opts.map((x) => ({ label: x.zh, sentenceId: x.id })),
    answerIndex: opts.indexOf(s),
  };
}

function order(env: BuildEnv, s: Sentence): Draft | null {
  if (s.gloss.length < 2 || new Set(s.gloss).size < 2) return null;
  const { content } = env.ctx;
  const cards = s.gloss.map((id) => ({ signId: id, label: content.getSign(id)?.gloss ?? id }));
  let shuffled = shuffle(env.rng, cards);
  // 洗出來剛好是正確順序就再洗（最多 10 次，最後一次直接反轉）
  for (let i = 0; i < 10 && shuffled.every((c, k) => c.signId === s.gloss[k]); i++) shuffled = shuffle(env.rng, cards);
  if (shuffled.every((c, k) => c.signId === s.gloss[k])) shuffled = cards.slice().reverse();
  return {
    type: 'order',
    itemId: `sentence:${s.id}`,
    lessonId: s.lesson,
    prompt: '照手語的順序排好詞卡',
    stimulus: { kind: 'sentence', sentenceId: s.id },
    cards: shuffled,
    answer: s.gloss.slice(),
  };
}

function produce(_env: BuildEnv, item: Extract<Item, { kind: 'sign' | 'sentence' }>): Draft {
  if (item.kind === 'sign') {
    return {
      type: 'produce',
      itemId: item.id,
      lessonId: item.sign.lesson,
      prompt: `自己比比看：「${item.sign.gloss}」`,
      target: item.sign.gloss,
      reference: { kind: 'sign', signId: item.sign.id },
    };
  }
  return {
    type: 'produce',
    itemId: item.id,
    lessonId: item.sentence.lesson,
    prompt: `自己比比看：「${item.sentence.zh}」`,
    target: item.sentence.zh,
    reference: { kind: 'sentence', sentenceId: item.sentence.id },
  };
}

/* ---------- 基礎手勢題（第 3 波） ---------- */

/**
 * 基礎手勢的錯誤選項候選（不含自己、不含同名稱）：
 * 易混淆（已學過、已載入）→ 反向易混淆 → 同 kind 的已學過詞。只用同 kind 的詞，手形才有得比。
 */
export function basicsDistractors(env: BuildEnv, target: Sign): Sign[] {
  const { content } = env.ctx;
  const learned = env.learnedSigns;
  const reverse = content.bundle.signs.filter((s) => s.confusables.some((c) => c.signId === target.id)).map((s) => s.id);
  const sameKind = shuffle(
    env.rng,
    content.bundle.signs.filter((s) => s.kind === target.kind && learned.has(s.id)).map((s) => s.id),
  );
  const ordered = uniq([...target.confusables.map((c) => c.signId), ...reverse, ...sameKind]);
  const out: Sign[] = [];
  const glosses = new Set([target.gloss]);
  for (const id of ordered) {
    if (id === target.id || !learned.has(id)) continue;
    const s = content.getSign(id);
    if (!s || s.kind !== target.kind || glosses.has(s.gloss)) continue;
    glosses.add(s.gloss);
    out.push(s);
  }
  return out;
}

function handshapeName(env: BuildEnv, sign: Sign): Draft | null {
  if (sign.kind === 'word') return null;
  const ds = basicsDistractors(env, sign).slice(0, QUIZ_RULES.textChoices - 1);
  if (ds.length < 1) return null;
  const opts = shuffle(env.rng, [sign, ...ds]);
  return {
    type: 'handshape-name',
    itemId: `sign:${sign.id}`,
    lessonId: sign.lesson,
    prompt: '這個手勢叫什麼？',
    stimulus: { kind: 'sign', signId: sign.id },
    choices: opts.map((s) => ({ label: s.gloss, signId: s.id })),
    answerIndex: opts.indexOf(sign),
  };
}

function nameHandshape(env: BuildEnv, sign: Sign): Draft | null {
  if (sign.kind === 'word') return null;
  // 選項是動畫：還沒有姿勢資料的詞不能當選項
  const wrong = basicsDistractors(env, sign)
    .filter((d) => d.motion)
    .slice(0, QUIZ_RULES.animationChoices - 1)
    .map((d): AnimationRef & { kind: 'sign' } => ({ kind: 'sign', signId: d.id }));
  if (wrong.length < 1) return null;
  const right: AnimationRef & { kind: 'sign' } = { kind: 'sign', signId: sign.id };
  const choices = shuffle(env.rng, [right, ...wrong]);
  return {
    type: 'name-handshape',
    itemId: `sign:${sign.id}`,
    lessonId: sign.lesson,
    prompt: `哪一段是「${sign.gloss}」？`,
    target: sign.gloss,
    choices,
    answerIndex: choices.indexOf(right),
  };
}

/** 已學過、已載入的注音／字母手勢 */
function learnedSpellingSigns(env: BuildEnv): Sign[] {
  return env.ctx.content.bundle.signs.filter((s) => (s.kind === 'zhuyin' || s.kind === 'letter') && env.learnedSigns.has(s.id));
}

/** 把 text 裡第 n 個「會被拼的字元」換成 symbol（聲調、空白原樣保留） */
function replaceSpellChar(text: string, n: number, symbol: string): string {
  let k = 0;
  return [...text]
    .map((ch) => (normalizeSpellingChar(ch) !== '' && k++ === n ? symbol : ch))
    .join('');
}

/**
 * 指拼：從課的 fingerspell 練習詞出。換成手勢串（只用已學過的注音／字母），串裡每個手勢都要有動作。
 * 錯誤選項：同一課其他練習詞 → 把其中一個字母換成同種類的另一個。
 * 選項標「拼的文字」；每個選項都有中文意思時才附（只有部分有的話會洩漏答案，一律不附）。
 */
function fingerspellQ(env: BuildEnv, item: Extract<Item, { kind: 'spell' }>): Draft | null {
  const { content } = env.ctx;
  const spellers = learnedSpellingSigns(env);
  const signIds = spellText(item.text, spellers);
  if (!signIds) return null;
  const signs = signIds.map((id) => content.getSign(id));
  if (signs.some((s) => !s?.motion)) return null;

  const lesson = content.getLesson(item.lessonId);
  const seenTexts = new Set([item.text]);
  const wrong: { text: string; zh?: string }[] = [];
  for (const o of shuffle(env.rng, lesson?.fingerspell ?? [])) {
    if (seenTexts.has(o.text)) continue;
    seenTexts.add(o.text);
    wrong.push(o);
  }
  // 換一個字母：換成同種類、symbol 只有一個字元的另一個手勢
  const total = signIds.length;
  const positions = shuffle(env.rng, [...Array(total).keys()]);
  for (const pos of positions) {
    if (wrong.length >= QUIZ_RULES.textChoices - 1) break;
    const orig = signs[pos];
    if (!orig) continue;
    const alts = shuffle(
      env.rng,
      spellers.filter((s) => s.kind === orig.kind && s.id !== orig.id && s.motion && s.symbol && [...s.symbol].length === 1),
    );
    for (const alt of alts) {
      const text = replaceSpellChar(item.text, pos, alt.symbol as string);
      if (seenTexts.has(text)) continue;
      seenTexts.add(text);
      wrong.push({ text });
      break;
    }
  }
  const picked = wrong.slice(0, QUIZ_RULES.textChoices - 1);
  if (picked.length < 1) return null;
  const all = shuffle(env.rng, [{ text: item.text, zh: item.zh }, ...picked]);
  const withZh = all.every((o) => !!o.zh);
  const label = (o: { text: string; zh?: string }) => (withZh ? `${o.text}（${o.zh}）` : o.text);
  return {
    type: 'fingerspell',
    itemId: null,
    lessonId: item.lessonId,
    prompt: '這串指拼拼的是什麼？',
    stimulus: { kind: 'spelling', signIds, text: item.text },
    choices: all.map((o) => ({ label: label(o) })),
    answerIndex: all.findIndex((o) => o.text === item.text),
  };
}

/** 知識題：文章的選擇題，選項洗牌；答案索引跟著換 */
function written(env: BuildEnv, item: Extract<Item, { kind: 'knowledge' }>): Draft | null {
  const q = item.question;
  if (q.choices.length < 2 || q.answer < 0 || q.answer >= q.choices.length) return null;
  const order = shuffle(
    env.rng,
    q.choices.map((_, i) => i),
  );
  return {
    type: 'written',
    itemId: item.id,
    lessonId: item.lessonId,
    prompt: q.prompt,
    choices: order.map((i) => ({ label: q.choices[i] as string })),
    answerIndex: order.indexOf(q.answer),
    explanation: q.explanation,
  };
}

/**
 * 這個項目能不能播動畫：7 種題型都要播動畫（題目、選項或對照答案），
 * 還沒有姿勢資料（motion: null）的詞、含這種詞的句子都不出題（S6 合併 1）。
 */
export function isAnimatable(env: BuildEnv, item: Item): boolean {
  switch (item.kind) {
    case 'sign':
      return !!item.sign.motion;
    case 'sentence':
      return item.sentence.gloss.every((id) => !!env.ctx.content.getSign(id)?.motion);
    case 'knowledge':
      // 知識題是文字題，不播動畫
      return true;
    case 'spell':
      // 手勢串在 fingerspellQ 裡檢查（要先換成手勢才知道是哪幾個）
      return true;
  }
}

/** 依題型出一題 */
export function buildQuestion(env: BuildEnv, item: Item, type: AssemblyType): Draft | null {
  if (!isAnimatable(env, item)) return null;
  if (item.kind === 'knowledge') return type === 'written' ? written(env, item) : null;
  if (item.kind === 'spell') return type === 'fingerspell' ? fingerspellQ(env, item) : null;
  if (item.kind === 'sign') {
    const s = item.sign;
    switch (type) {
      case 'recognize':
        return recognize(env, s);
      case 'pick-sign':
        return pickSign(env, s);
      case 'direction':
        return direction(env, s);
      case 'spot-error':
        return spotError(env, s);
      case 'produce':
        return produce(env, item);
      case 'handshape-name':
        return handshapeName(env, s);
      case 'name-handshape':
        return nameHandshape(env, s);
      default:
        return null;
    }
  }
  switch (type) {
    case 'sentence':
      return sentenceQ(env, item.sentence);
    case 'order':
      return order(env, item.sentence);
    case 'produce':
      return produce(env, item);
    default:
      return null;
  }
}
