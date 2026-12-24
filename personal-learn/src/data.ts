import wordsJson from '../data/words.json'
import lessonsJson from '../data/lessons.json'
import sentencesJson from '../data/sentences.json'
import articlesJson from '../data/articles.json'
import resourcesJson from '../data/resources.json'

export type Word = {
  id: string; gloss: string; dictId: number; dictName: string | null; description: string | null
  videoUrl: string | null; dictUrl: string; extraSources: string[]
  unit: number; topic: string | null; theme: string | null; stage: string | null
  pos: string | null; hands: 'one' | 'two'; handshapes: string[]; locations: string[]; segments: number | null
  polysemy: number | null
  difficulty: { score: number; handshape: number; two: boolean; location: number; segments: number; compound: boolean; missingCode: boolean }
  similar: { sameEntry: string[]; sameCodes: string[] }
  missing: string[]
  /** 有這個欄位表示這一筆其實是句子（小考和複習把句子當成一個詞來考） */
  sentence?: Sentence
}
/** 辭典例句：t 是辭典寫的詞名，w 是對得上的詞（對不上是 null） */
export type Sentence = { id: string; zh: string; tokens: { t: string; w: string | null }[]; videoUrl: string; dictUrl: string; entry: string | null; reviewed: boolean; lesson: string }
export type Article = { id: string; title: string; summary: string; reviewed: boolean; sections: { heading: string; paragraphs: string[]; examples: string[]; source: string[]; sourceLabel: string | null }[] }
export type Link = { title: string; url: string; note: string }
export type Resources = { general: Link[]; byUnit: Record<string, Link[]> }
export type Lesson = {
  id: string; no: number; kind: 'lesson' | 'review' | 'read' | 'mock'; title: string; theme: string; stage: string | null
  words: string[]; review: string[]; why: string; avgDifficulty: number | null
  /** 這一課的辭典例句；extra 是例句帶進來的新詞；level 是對應能力認證的 A1／A2（推測）；article 是文章 id */
  sentences?: string[]; extra?: string[]; level: 'A1' | 'A2' | null; article?: string
}
export const words = wordsJson as unknown as Word[]
export const lessons = lessonsJson as unknown as Lesson[]
export const wordById: Record<string, Word> = Object.fromEntries(words.map((w) => [w.id, w]))
export const lessonById: Record<string, Lesson> = Object.fromEntries(lessons.map((l) => [l.id, l]))
export const lessonOfWord: Record<string, string> = {}
for (const l of lessons) if (l.kind === 'lesson') for (const id of [...l.words, ...(l.extra ?? [])]) lessonOfWord[id] = l.id
export const sentences = sentencesJson as unknown as Sentence[]
export const sentById: Record<string, Sentence> = Object.fromEntries(sentences.map((s) => [s.id, s]))
export const articleById: Record<string, Article> = Object.fromEntries((articlesJson as unknown as Article[]).map((a) => [a.id, a]))
export const resources = resourcesJson as unknown as Resources
export const orderText = (s: Sentence) => s.tokens.map((k) => k.t).join('／')
/** 句子包成跟詞一樣的形狀，小考和複習就能共用同一套題型 */
const asWord = (s: Sentence): Word => ({
  id: s.id, gloss: s.zh, dictId: 0, dictName: s.entry, description: `手語的順序：${orderText(s)}`, videoUrl: s.videoUrl, dictUrl: s.dictUrl, extraSources: [],
  unit: -1, topic: null, theme: null, stage: null, pos: null, hands: 'one', handshapes: [], locations: [], segments: null, polysemy: null,
  difficulty: { score: 0, handshape: 0, two: false, location: 0, segments: 0, compound: false, missingCode: false },
  similar: { sameEntry: [], sameCodes: [] }, missing: [], sentence: s,
})
/** 詞和句子都查得到 */
export const itemById: Record<string, Word> = { ...wordById, ...Object.fromEntries(sentences.map((s) => [s.id, asWord(s)])) }
export const topics = (() => {
  const m = new Map<number, { unit: number; title: string; words: Word[] }>()
  for (const w of words) {
    if (!m.has(w.unit)) m.set(w.unit, { unit: w.unit, title: w.topic ?? String(w.unit), words: [] })
    m.get(w.unit)!.words.push(w)
  }
  // 依課程順序排
  const first: Record<number, number> = {}
  lessons.forEach((l, i) => { if (l.kind === 'lesson') for (const id of l.words) first[wordById[id].unit] ??= i })
  // 沒有自己一課的主題（句子裡的詞）排最後
  return [...m.values()].sort((a, b) => (first[a.unit] ?? 1e9) - (first[b.unit] ?? 1e9))
})()
export const stageName: Record<string, string> = { intro: '入門', 'stage-1': '第一階段', 'stage-2': '第二階段', 'stage-3': '第三階段', 'stage-4': '第四階段', 'stage-5': '第五階段' }
export const difficultyLabel = (s: number) => (s < 2.5 ? '容易' : s < 4 ? '中等' : '較難')

export function searchWords(q: string): Word[] {
  const t = q.trim().toLowerCase()
  if (!t) return []
  return words.filter((w) =>
    w.gloss.toLowerCase().includes(t) || (w.dictName ?? '').toLowerCase().includes(t) || (w.description ?? '').includes(t) ||
    w.handshapes.some((h) => h.toLowerCase() === t) || (w.topic ?? '').includes(t))
}
