import wordsJson from '../data/words.json'
import lessonsJson from '../data/lessons.json'

export type Word = {
  id: string; gloss: string; dictId: number; dictName: string | null; description: string | null
  videoUrl: string | null; dictUrl: string; extraSources: string[]
  unit: number; topic: string | null; theme: string | null; stage: string | null
  pos: string | null; hands: 'one' | 'two'; handshapes: string[]; locations: string[]; segments: number | null
  polysemy: number | null
  difficulty: { score: number; handshape: number; two: boolean; location: number; segments: number; compound: boolean; missingCode: boolean }
  similar: { sameEntry: string[]; sameCodes: string[] }
  missing: string[]
}
export type Lesson = {
  id: string; no: number; kind: 'lesson' | 'review'; title: string; theme: string; stage: string | null
  words: string[]; review: string[]; why: string; avgDifficulty: number | null
}
export const words = wordsJson as unknown as Word[]
export const lessons = lessonsJson as unknown as Lesson[]
export const wordById: Record<string, Word> = Object.fromEntries(words.map((w) => [w.id, w]))
export const lessonById: Record<string, Lesson> = Object.fromEntries(lessons.map((l) => [l.id, l]))
export const lessonOfWord: Record<string, string> = {}
for (const l of lessons) if (l.kind === 'lesson') for (const id of l.words) lessonOfWord[id] = l.id
export const topics = (() => {
  const m = new Map<number, { unit: number; title: string; words: Word[] }>()
  for (const w of words) {
    if (!m.has(w.unit)) m.set(w.unit, { unit: w.unit, title: w.topic ?? String(w.unit), words: [] })
    m.get(w.unit)!.words.push(w)
  }
  // 依課程順序排
  const first: Record<number, number> = {}
  lessons.forEach((l, i) => { if (l.kind === 'lesson') for (const id of l.words) first[wordById[id].unit] ??= i })
  return [...m.values()].sort((a, b) => first[a.unit] - first[b.unit])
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
