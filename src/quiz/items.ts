/**
 * 出題用的「項目」（詞或句子）和共用小工具。
 */
import type { ContentRepository, LessonId, QuestionType, Sentence, Sign } from '@/contracts/content';
import { compareLessons, parseLessonId } from '@/contracts/content';
import type { ItemId } from '@/contracts/progress';
import { parseItemId, sentenceItem, signItem } from '@/contracts/progress';
import { QUESTION_TYPE_FROM } from '@/contracts/quiz';
import type { Rng } from '@/contracts/runtime';

export type Item = { kind: 'sign'; id: ItemId; sign: Sign } | { kind: 'sentence'; id: ItemId; sentence: Sentence };

export function signToItem(sign: Sign): Item {
  return { kind: 'sign', id: signItem(sign.id), sign };
}

export function sentenceToItem(sentence: Sentence): Item {
  return { kind: 'sentence', id: sentenceItem(sentence.id), sentence };
}

export function itemFromId(content: ContentRepository, id: ItemId): Item | null {
  const p = parseItemId(id);
  if (p.kind === 'sign') {
    const s = content.getSign(p.id);
    return s ? signToItem(s) : null;
  }
  // 知識題（第 3 波）：出題器 session 會接上；現在先略過，不出題、不報錯
  if (p.kind === 'knowledge') return null;
  const s = content.getSentence(p.id);
  return s ? sentenceToItem(s) : null;
}

export function itemLesson(item: Item): LessonId {
  return item.kind === 'sign' ? item.sign.lesson : item.sentence.lesson;
}

/** a 在 b 之後（或同一課）？用課號比，不需要課真的存在 */
export function lessonAtOrAfter(a: LessonId, b: LessonId): boolean {
  return compareLessons(parseLessonId(a), parseLessonId(b)) >= 0;
}

/** 這種題型在 frontier 這課開始出了沒 */
export function typeOpenAt(type: QuestionType, frontier: LessonId): boolean {
  return lessonAtOrAfter(frontier, QUESTION_TYPE_FROM[type]);
}

/** 兩課中比較後面的那個 */
export function laterLesson(a: LessonId | null, b: LessonId): LessonId {
  return a && lessonAtOrAfter(a, b) ? a : b;
}

/** 依權重抽一個索引；權重全為 0 時回傳 -1 */
export function weightedPick(rng: Rng, weights: readonly number[]): number {
  const total = weights.reduce((a, b) => a + Math.max(0, b), 0);
  if (total <= 0) return -1;
  let r = rng.next() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= Math.max(0, weights[i] ?? 0);
    if (r < 0) return i;
  }
  return weights.length - 1;
}

/** 去重（保留第一個） */
export function uniq<T>(arr: readonly T[]): T[] {
  return [...new Set(arr)];
}
