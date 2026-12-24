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
  /** 辭典有同名的詞條時：這一個是比法幾、各個比法的詞 id（含自己，順序就是 A、B…） */
  variant?: string; variants?: string[]
  /** 辭典清單上同一詞條的其他名稱 */
  alias?: string[]
  /** 有這個欄位表示這一筆其實是句子（小考和複習把句子當成一個詞來考） */
  sentence?: Sentence
}
/** 辭典例句：t 是辭典寫的詞名，w 是對得上的詞（對不上是 null）。
 * alts：詞序沒寫是哪一種比法時的全部比法；base：句子裡是帶人稱的變化形，w 是原形 */
export type Sentence = { id: string; zh: string; tokens: { t: string; w: string | null; alts?: string[]; base?: string }[]; videoUrl: string; dictUrl: string; entry: string | null; reviewed: boolean; lesson: string }
export type Article = { id: string; title: string; summary: string; reviewed: boolean; sections: { heading: string; paragraphs: string[]; examples: string[]; source: string[]; sourceLabel: string | null }[]; extended?: boolean }
export type Link = { title: string; url: string; note: string }
export type Resources = { general: Link[]; byUnit: Record<string, Link[]> }
export type Lesson = {
  id: string; no: number; kind: 'lesson' | 'review' | 'read' | 'mock'; title: string; theme: string; stage: string | null
  words: string[]; review: string[]; why: string; avgDifficulty: number | null
  /** 這一課的辭典例句；extra 是例句帶進來的新詞；level 是對應能力認證的 A1／A2（推測）；article 是文章 id */
  sentences?: string[]; extra?: string[]; level: 'A1' | 'A2' | null; article?: string; chapter?: string // chapter：大主題，同一章的課排在一起
}
export const words = wordsJson as unknown as Word[]
export const lessons = lessonsJson as unknown as Lesson[]
export const wordById: Record<string, Word> = Object.fromEntries(words.map((w) => [w.id, w]))
export const lessonById: Record<string, Lesson> = Object.fromEntries(lessons.map((l) => [l.id, l]))
export const lessonOfWord: Record<string, string> = {}
for (const l of lessons) if (l.kind === 'lesson') for (const id of [...l.words, ...(l.extra ?? [])]) lessonOfWord[id] = l.id
export const sentences = sentencesJson as unknown as Sentence[]
export const sentById: Record<string, Sentence> = Object.fromEntries(sentences.map((s) => [s.id, s]))
const articles = articlesJson as unknown as Article[]
export const articleById: Record<string, Article> = Object.fromEntries(articles.map((a) => [a.id, a]))
/** 不排進課程的延伸閱讀 */
export const moreArticles = articles.filter((a) => a.extended)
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
  // 沒有自己一課的主題（句子裡的詞、課程以外的詞）排最後
  return [...m.values()].sort((a, b) => (first[a.unit] ?? 1e9 + a.unit) - (first[b.unit] ?? 1e9 + b.unit))
})()
/** 主題編號 1000 起是課程以外的辭典詞條（只在搜尋和主題瀏覽） */
export const CATALOG_UNIT = 1000
export const courseWords = words.filter((w) => w.unit < CATALOG_UNIT)

/** 一個詞的辭典例句：詞序裡有它，或是它那個詞條底下的例句；課程裡的排前面 */
export const sentencesOfWord = (w: Word): Sentence[] => sentences
  .filter((s) => s.dictUrl === w.dictUrl || s.tokens.some((k) => k.w === w.id || k.alts?.includes(w.id)))
  .sort((a, b) => Number(!a.lesson) - Number(!b.lesson))

export const isQuestion = (s: Sentence) => /[？?]\s*$/.test(s.zh)
/** 一個等級的表達題提問：這一級的課裡的問句；不夠 n 句，從其他問句補（沒學過的詞越少越先） */
export function expressIds(level: string, n = 10, rng: () => number = Math.random): string[] {
  const mine = lessons.filter((l) => l.kind === 'lesson' && l.level === level)
  const shuffle = (a: string[]) => a.map((id) => ({ id, k: rng() })).sort((x, y) => x.k - y.k).map((x) => x.id)
  const own = shuffle(mine.flatMap((l) => l.sentences ?? []).filter((id) => isQuestion(sentById[id]))).slice(0, n)
  const learned = new Set(mine.flatMap((l) => [...l.words, ...(l.extra ?? [])]))
  const unknown = (s: Sentence) => s.tokens.filter((k) => !k.w || !learned.has(k.w)).length
  const rest = sentences.filter((s) => isQuestion(s) && !own.includes(s.id)).sort((a, b) => unknown(a) - unknown(b) || a.tokens.length - b.tokens.length || a.id.localeCompare(b.id))
  return [...own, ...shuffle(rest.slice(0, (n - own.length) * 2).map((s) => s.id)).slice(0, n - own.length)]
}
export const stageName: Record<string, string> = { intro: '入門', 'stage-1': '第一階段', 'stage-2': '第二階段', 'stage-3': '第三階段', 'stage-4': '第四階段', 'stage-5': '第五階段' }
export const difficultyLabel = (s: number) => (s < 2.5 ? '容易' : s < 4 ? '中等' : '較難')

export function searchWords(q: string): Word[] {
  const t = q.trim().toLowerCase()
  if (!t) return []
  // 排序：詞名剛好一樣的最前面，再來是詞名包含的，最後才是說明或主題裡提到的
  const names = (w: Word) => [w.gloss, ...(w.alias ?? []), w.dictName ?? ''].map((x) => x.toLowerCase())
  const rank = (w: Word) => {
    const n = names(w)
    if (n.some((x) => x.split('／').includes(t) || x.replace(/_[a-z0-9]+$/, '') === t)) return 0
    return n.some((x) => x.includes(t)) ? 1 : 2
  }
  return words.filter((w) =>
    w.gloss.toLowerCase().includes(t) || (w.alias ?? []).some((a) => a.toLowerCase().includes(t)) || (w.dictName ?? '').toLowerCase().includes(t) || (w.description ?? '').includes(t) ||
    w.handshapes.some((h) => h.toLowerCase() === t) || (w.topic ?? '').includes(t)).sort((x, y) => rank(x) - rank(y))
}
