// 小考的出題規則（不碰畫面、不碰存檔，方便測試）
import type { Word, Lesson } from './data'

export type QType = 'meaning' | 'pick' | 'sign' // 看影片選意思／分辨相近的詞／自己比比看
export type Question = { id: string; type: QType; options: string[] }
type Dict = Record<string, Word>
type Rng = () => number

const shuffle = <T,>(a: T[], rng: Rng): T[] => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] }
  return b
}

/** 小考範圍：這堂小考前面最多 5 堂一般課的詞（碰到上一堂小考就停），只留有影片的 */
export function quizPool(lessons: Lesson[], quizId: string, dict: Dict): string[] {
  const at = lessons.findIndex((l) => l.id === quizId)
  const ids: string[] = []
  let n = 0
  for (let i = at - 1; i >= 0 && n < 5; i--) {
    if (lessons[i].kind !== 'lesson') break
    ids.unshift(...lessons[i].words); n++
  }
  return [...new Set(ids)].filter((id) => dict[id]?.videoUrl)
}

const DIGITS = '零一二三四五六七八九十'
const norm = (s: string) => s.replace(/\s+/g, '').replace(/[（(].*?[）)]/g, '').replace(/〇/g, '零').toLowerCase()
/** 一個詞可以接受的打字答案：斜線分開的每一個，加上同一辭典詞條的詞 */
export function acceptable(w: Word, dict: Dict): string[] {
  const out = new Set<string>()
  for (const g of [w.gloss, ...w.similar.sameEntry.map((id) => dict[id]?.gloss ?? '')]) {
    for (const part of [g, ...g.split(/[／/、]/)]) {
      const p = norm(part)
      if (!p) continue
      out.add(p)
      if (/^\d+$/.test(p) && Number(p) <= 10) out.add(DIGITS[Number(p)])
    }
  }
  return [...out]
}
export const typedOk = (input: string, w: Word, dict: Dict) => !!norm(input) && acceptable(w, dict).includes(norm(input))

/** 可以放在同一題當干擾的詞：不能其實是同一個答案 */
const rival = (a: Word, b: Word) =>
  a.id !== b.id && a.gloss !== b.gloss && a.videoUrl !== b.videoUrl && !!b.videoUrl &&
  !a.similar.sameEntry.includes(b.id) && !b.similar.sameEntry.includes(a.id)

function meaningOptions(w: Word, pool: string[], dict: Dict, rng: Rng): string[] {
  // 同名、或同一支影片（同義詞）的只放一個，免得兩個選項其實一樣
  const seen = new Set<string | null>([w.gloss])
  const take: string[] = []
  const add = (ids: string[]) => {
    for (const id of shuffle(ids, rng)) {
      const o = dict[id]
      if (take.length >= 3 || !o || !rival(w, o) || seen.has(o.gloss) || seen.has(o.videoUrl)) continue
      seen.add(o.gloss); seen.add(o.videoUrl); take.push(id)
    }
  }
  add(w.similar.sameCodes.filter((id) => pool.includes(id))) // 先放比法相近的
  add(pool)
  add(w.similar.sameCodes)
  return shuffle([w.id, ...take], rng)
}

/** 分辨題的另一支影片：比法相近、但確定是不同的詞；找不到就回傳 undefined */
function pickRival(w: Word, pool: string[], dict: Dict, dup: Set<string>, rng: Rng): string | undefined {
  if (dup.has(w.gloss)) return undefined // 同名的詞有兩種比法，問「哪一支是它」不公平
  const ok = (id: string) => dict[id] && rival(w, dict[id])
  const near = shuffle(w.similar.sameCodes.filter(ok), rng)
  return near.find((id) => pool.includes(id)) ?? near[0]
}

/** 抽 n 題：按過「再練」的詞比較容易被抽到；題型約為 分辨 2、自己比 3、其餘選意思，順序打亂 */
export function buildQuiz(pool: string[], dict: Dict, practice: Set<string>, rng: Rng = Math.random, n = 10): Question[] {
  const bag = pool.map((id) => ({ id, key: Math.pow(rng(), 1 / (practice.has(id) ? 3 : 1)) }))
  const chosen = bag.sort((a, b) => b.key - a.key).slice(0, n).map((x) => x.id)
  const count: Record<string, number> = {}
  for (const w of Object.values(dict)) count[w.gloss] = (count[w.gloss] ?? 0) + 1
  const dup = new Set(Object.keys(count).filter((g) => count[g] > 1))
  const qs: Question[] = []
  let picks = 0, signs = 0
  for (const id of shuffle(chosen, rng)) {
    const w = dict[id]
    const other = picks < 2 ? pickRival(w, pool, dict, dup, rng) : undefined
    if (other) { picks++; qs.push({ id, type: 'pick', options: shuffle([id, other], rng) }) }
    else if (signs < 3) { signs++; qs.push({ id, type: 'sign', options: [] }) }
    else qs.push({ id, type: 'meaning', options: meaningOptions(w, pool, dict, rng) })
  }
  return shuffle(qs, rng)
}

/** 答錯再考一次時，把選項重新打亂 */
export const reshuffle = (qs: Question[], rng: Rng = Math.random): Question[] =>
  shuffle(qs, rng).map((q) => ({ ...q, options: shuffle(q.options, rng) }))
