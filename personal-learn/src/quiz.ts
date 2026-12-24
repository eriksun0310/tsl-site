// 小考的出題規則（不碰畫面、不碰存檔，方便測試）
import type { Word, Lesson } from './data'

// 看影片選意思／分辨相近的詞／自己比比看／配對／連考／看整句排出詞序
export type QType = 'meaning' | 'pick' | 'sign' | 'match' | 'seq' | 'order'
/** ids：這一題考到的詞（配對 4 個、連考 3 個照播放順序，其餘 1 個）；id 是第一個；options：選項 */
export type Question = { id: string; ids: string[]; type: QType; options: string[] }
type Dict = Record<string, Word>
type Rng = () => number

const shuffle = <T,>(a: T[], rng: Rng): T[] => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] }
  return b
}

/** 小考範圍：這堂小考前面最多 5 堂一般課的詞（碰到上一堂小考就停），只留有影片的 */
export function quizPool(lessons: Lesson[], quizId: string, dict: Dict): string[] {
  return [...new Set(quizLessons(lessons, quizId).flatMap((l) => l.words))].filter((id) => dict[id]?.videoUrl)
}
/** 這堂小考前面最多 5 堂一般課（文章和模擬考跳過不算，碰到上一堂小考就停） */
export function quizLessons(lessons: Lesson[], quizId: string): Lesson[] {
  const at = lessons.findIndex((l) => l.id === quizId)
  const got: Lesson[] = []
  for (let i = at - 1; i >= 0 && got.length < 5; i--) {
    if (lessons[i].kind === 'read' || lessons[i].kind === 'mock') continue
    if (lessons[i].kind !== 'lesson') break
    got.unshift(lessons[i])
  }
  return got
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

/** 一題「看影片選意思」（詞或句子都可以；pool 用來找另外 3 個選項） */
export const meaningQ = (id: string, pool: string[], dict: Dict, rng: Rng = Math.random): Question =>
  ({ id, ids: [id], type: 'meaning', options: meaningOptions(dict[id], pool, dict, rng) })

/**
 * 句子題：從 from 抽 n 句。輪流出「看整句選意思」「看整句排出詞序」「自己比比看」；
 * 選項湊不滿 4 個就不出選意思，詞序只出 3 到 6 個詞的句子（選項是下標，同名的詞可以互換）。
 * kinds 可以指定只出哪幾種。
 */
export function sentenceQs(from: string[], pool: string[], dict: Dict, rng: Rng = Math.random, n = 3, kinds: QType[] = ['meaning', 'order', 'sign']): Question[] {
  const qs: Question[] = []
  shuffle(from.filter((id) => dict[id]?.sentence), rng).slice(0, n).forEach((id, k) => {
    const len = dict[id].sentence!.tokens.length
    const m = meaningQ(id, pool.filter((x) => dict[x]?.sentence), dict, rng)
    const can: Partial<Record<QType, Question>> = {
      meaning: m.options.length === 4 ? m : undefined,
      order: len >= 3 && len <= 6 ? { id, ids: [id], type: 'order', options: shuffle(dict[id].sentence!.tokens.map((_, i) => String(i)), rng) } : undefined,
      sign: { id, ids: [id], type: 'sign', options: [] },
    }
    const want = [...kinds.slice(k % kinds.length), ...kinds.slice(0, k % kinds.length)]
    const q = want.map((t) => can[t]).find(Boolean) ?? can.sign!
    qs.push(q)
  })
  return qs
}

/** 分辨題的另一支影片：比法相近、但確定是不同的詞；找不到就回傳 undefined */
function pickRival(w: Word, pool: string[], dict: Dict, dup: Set<string>, rng: Rng): string | undefined {
  if (dup.has(w.gloss)) return undefined // 同名的詞有兩種比法，問「哪一支是它」不公平
  const ok = (id: string) => dict[id] && rival(w, dict[id])
  const near = shuffle(w.similar.sameCodes.filter(ok), rng)
  return near.find((id) => pool.includes(id)) ?? near[0]
}

/** 從 ids 依序挑出 k 個互相都分得開的詞（不同名、不同影片、不是同一詞條）；湊不滿回傳 undefined */
function distinctGroup(ids: string[], dict: Dict, k: number, base: string[] = []): string[] | undefined {
  const got: string[] = []
  for (const id of ids) {
    if (got.length >= k) break
    if ([...base, ...got].every((o) => rival(dict[o], dict[id]) && rival(dict[id], dict[o]))) got.push(id)
  }
  return got.length === k ? got : undefined
}

/**
 * 抽 n 題：按過「再練」的詞比較容易被抽到。
 * 詞夠多時含配對 1 題（4 個詞）、連考 1 題（3 個詞）；其餘約為 分辨 2、自己比 3、剩下選意思。順序打亂。
 * from：只從這些詞出題（每日複習用，只考到期的詞）；pool 仍用來找干擾選項。
 */
export function buildQuiz(pool: string[], dict: Dict, practice: Set<string>, rng: Rng = Math.random, n = 10, from: string[] = pool): Question[] {
  const order = from.filter((id) => dict[id]?.videoUrl).map((id) => ({ id, key: Math.pow(rng(), 1 / (practice.has(id) ? 3 : 1)) })).sort((a, b) => b.key - a.key).map((x) => x.id)
  const qs: Question[] = []
  let rest = order
  const drop = (ids: string[]) => { rest = rest.filter((id) => !ids.includes(id)) }
  if (n >= 4 && order.length >= 9) {
    const m = distinctGroup(rest, dict, 4)
    if (m) { drop(m); qs.push({ id: m[0], ids: shuffle(m, rng), type: 'match', options: shuffle(m, rng) }) }
    const sq = distinctGroup(rest, dict, 3)
    // 連考的另外 3 個選項不佔題目名額，從整個範圍裡挑
    const extra = sq && distinctGroup(shuffle(pool.filter((id) => !sq.includes(id)), rng), dict, 3, sq)
    if (sq && extra) { drop(sq); qs.push({ id: sq[0], ids: sq, type: 'seq', options: shuffle([...sq, ...extra], rng) }) }
  }
  const count: Record<string, number> = {}
  for (const w of Object.values(dict)) count[w.gloss] = (count[w.gloss] ?? 0) + 1
  const dup = new Set(Object.keys(count).filter((g) => count[g] > 1))
  let picks = 0, signs = 0
  for (const id of shuffle(rest.slice(0, n - qs.length), rng)) {
    const w = dict[id]
    const other = picks < 2 ? pickRival(w, pool, dict, dup, rng) : undefined
    if (other) { picks++; qs.push({ id, ids: [id], type: 'pick', options: shuffle([id, other], rng) }) }
    else if (signs < 3) { signs++; qs.push({ id, ids: [id], type: 'sign', options: [] }) }
    else qs.push({ id, ids: [id], type: 'meaning', options: meaningOptions(w, pool, dict, rng) })
  }
  return shuffle(qs, rng)
}

/** 答錯再考一次：單詞題原題重考、選項重排；配對和連考裡錯的詞改成「看影片選意思」 */
export function retryQuestions(qs: Question[], wrong: Set<string>, pool: string[], dict: Dict, rng: Rng = Math.random): Question[] {
  const out: Question[] = []
  for (const q of qs) {
    if (q.type === 'match' || q.type === 'seq') {
      for (const id of q.ids) if (wrong.has(id)) out.push({ id, ids: [id], type: 'meaning', options: meaningOptions(dict[id], pool, dict, rng) })
    } else if (wrong.has(q.id)) out.push({ ...q, options: shuffle(q.options, rng) })
  }
  return shuffle(out, rng)
}
