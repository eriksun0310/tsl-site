/**
 * 出題用的「項目」（詞或句子）和共用小工具。
 */
import type { ContentRepository, KnowledgeArticle, LessonId, QuestionType, Sentence, Sign, WrittenItem } from '@/contracts/content';
import { compareLessons, parseLessonId } from '@/contracts/content';
import type { ItemId } from '@/contracts/progress';
import { knowledgeItem, parseItemId, parseKnowledgeItem, sentenceItem, signItem } from '@/contracts/progress';
import { QUESTION_TYPE_FROM } from '@/contracts/quiz';
import type { Rng } from '@/contracts/runtime';

/**
 * 出題項目：
 * - sign／sentence：詞、句子
 * - knowledge：知識課文章的一題（第 3 波）
 * - spell：課的指拼練習詞（第 3 波）。不進熟練度、錯題本；id 只是組卷時去重用（「spell:課/文字」），不是真的 ItemId
 */
export type Item =
  | { kind: 'sign'; id: ItemId; sign: Sign }
  | { kind: 'sentence'; id: ItemId; sentence: Sentence }
  | { kind: 'knowledge'; id: ItemId; article: KnowledgeArticle; question: WrittenItem; lessonId: LessonId | null }
  | { kind: 'spell'; id: ItemId; lessonId: LessonId; text: string; zh?: string };

export function spellToItem(lessonId: LessonId, text: string, zh?: string): Item {
  return { kind: 'spell', id: `spell:${lessonId}/${text}` as ItemId, lessonId, text, zh };
}

/** 知識文章是哪一課（Lesson.knowledgeId 指到它的課） */
export function lessonOfKnowledge(content: ContentRepository, articleId: string): LessonId | null {
  return content.lessonsInOrder().find((l) => l.knowledgeId === articleId)?.id ?? null;
}

export function knowledgeToItem(article: KnowledgeArticle, question: WrittenItem, lessonId: LessonId | null): Item {
  return { kind: 'knowledge', id: knowledgeItem(article.id, question.id), article, question, lessonId };
}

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
  // 知識題：文章還沒載入、題目被刪掉都回傳 null（略過，不報錯）
  if (p.kind === 'knowledge') {
    const k = parseKnowledgeItem(p.id);
    const article = content.getKnowledge(k.articleId);
    const question = article?.questions.find((q) => q.id === k.questionId);
    return article && question ? knowledgeToItem(article, question, lessonOfKnowledge(content, article.id)) : null;
  }
  const s = content.getSentence(p.id);
  return s ? sentenceToItem(s) : null;
}

/** 項目是哪一課教的；知識題找不到課時是 null */
export function itemLesson(item: Item): LessonId | null {
  switch (item.kind) {
    case 'sign':
      return item.sign.lesson;
    case 'sentence':
      return item.sentence.lesson;
    default:
      return item.lessonId;
  }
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
