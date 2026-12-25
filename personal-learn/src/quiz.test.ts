// 執行：node --experimental-strip-types --test src/quiz.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { quizPool, buildQuiz, retryQuestions, typedOk, acceptable } from './quiz.ts'

const read = (f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'))
const words = read('words.json'), lessons = read('lessons.json')
const dict = Object.fromEntries(words.map((w: { id: string }) => [w.id, w]))
// 固定的亂數，結果才能重現
const seeded = (s: number) => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }

test('第一堂小考的範圍是第 1 到 5 課的詞', () => {
  const pool = quizPool(lessons, 'R01', dict)
  const want = lessons.filter((l: { kind: string; no: number }) => l.kind === 'lesson' && l.no <= 5).flatMap((l: { words: string[] }) => l.words)
  assert.deepEqual([...pool].sort(), [...new Set(want)].sort())
})

test('第二堂小考只考第 6 到 10 課，不含前一輪', () => {
  const pool = quizPool(lessons, 'R02', dict)
  assert.ok(pool.length > 0)
  assert.ok(!pool.includes('wo'))
})

test('每堂小考都出得了 10 題：配對 1、連考 1，詞不重複，選項分得開', () => {
  for (const r of lessons.filter((l: { kind: string }) => l.kind === 'review')) {
    const pool = quizPool(lessons, r.id, dict)
    for (const seed of [1, 2, 3]) {
      const qs = buildQuiz(pool, dict, new Set(), seeded(seed))
      assert.equal(qs.length, 10, r.id)
      const all = qs.flatMap((q) => q.ids)
      assert.equal(all.length, 15, r.id)
      assert.equal(new Set(all).size, 15)
      assert.equal(qs.filter((q) => q.type === 'match').length, 1, r.id)
      assert.equal(qs.filter((q) => q.type === 'seq').length, 1, r.id)
      assert.ok(qs.filter((q) => q.type === 'pick').length <= 2)
      assert.ok(qs.filter((q) => q.type === 'sign').length <= 3)
      for (const q of qs) {
        assert.equal(q.id, q.type === 'match' ? q.id : q.ids[0])
        for (const id of q.ids) assert.ok(pool.includes(id))
        if (q.type === 'sign') continue
        for (const id of q.ids) assert.ok(q.options.includes(id))
        assert.equal(q.options.length, { pick: 2, meaning: 4, match: 4, seq: 6 }[q.type], `${r.id} ${q.id}`)
        const glosses = q.options.map((id) => dict[id].gloss)
        assert.equal(new Set(glosses).size, glosses.length)
        assert.equal(new Set(q.options.map((id) => dict[id].videoUrl)).size, q.options.length)
        for (const a of q.ids) for (const b of q.options) if (a !== b) assert.ok(!dict[a].similar.sameEntry.includes(b))
      }
    }
  }
})

test('再考一次：配對和連考裡錯的詞改成選意思，單詞題原題重考', () => {
  const pool = quizPool(lessons, 'R01', dict)
  const qs = buildQuiz(pool, dict, new Set(), seeded(5))
  const m = qs.find((q) => q.type === 'match')!, s = qs.find((q) => q.type === 'seq')!, one = qs.find((q) => q.type === 'sign')!
  const wrong = new Set([m.ids[1], m.ids[2], s.ids[0], one.id])
  const again = retryQuestions(qs, wrong, pool, dict, seeded(6))
  assert.equal(again.length, 4)
  assert.deepEqual(again.map((q) => q.id).sort(), [...wrong].sort())
  for (const q of again) {
    assert.equal(q.type, q.id === one.id ? 'sign' : 'meaning')
    if (q.type === 'meaning') { assert.equal(q.options.length, 4); assert.ok(q.options.includes(q.id)) }
  }
})

test('每日複習：只考到期的詞，詞少時不出配對和連考', () => {
  const pool = quizPool(lessons, 'R01', dict)
  const few = pool.slice(0, 5)
  const a = buildQuiz(pool, dict, new Set(), seeded(3), 10, few)
  assert.deepEqual(a.flatMap((q) => q.ids).sort(), [...few].sort())
  assert.ok(a.every((q) => q.type !== 'match' && q.type !== 'seq'))
  const many = pool.slice(0, 12)
  const b = buildQuiz(pool, dict, new Set(), seeded(3), 10, many)
  assert.deepEqual(b.flatMap((q) => q.ids).sort(), [...many].sort())
  assert.equal(b.filter((q) => q.type === 'match' || q.type === 'seq').length, 2)
  for (const q of b) for (const id of q.options) assert.ok(pool.includes(id) || dict[q.id].similar.sameCodes.includes(id))
})

test('每次抽的題目不一樣', () => {
  const pool = quizPool(lessons, 'R01', dict)
  const a = buildQuiz(pool, dict, new Set(), seeded(1)).flatMap((q) => q.ids).join()
  const b = buildQuiz(pool, dict, new Set(), seeded(99)).flatMap((q) => q.ids).join()
  assert.notEqual(a, b)
})

test('按過再練的詞比較容易被抽到', () => {
  const pool = quizPool(lessons, 'R01', dict)
  const hot = new Set(pool.slice(0, 5))
  let hit = 0
  for (let s = 1; s <= 200; s++) hit += buildQuiz(pool, dict, hot, seeded(s)).flatMap((q) => q.ids).filter((id) => hot.has(id)).length
  // 平均抽：5 個詞在 10/pool 的機率下，200 次約 200*5*10/pool
  assert.ok(hit > 200 * 5 * 15 / pool.length * 1.3, String(hit))
})

test('打字：斜線任一個、數字的國字、前後空白都算對；別的詞算錯', () => {
  assert.ok(typedOk('感謝', dict.xiexie, dict))
  assert.ok(typedOk(' 謝謝 ', dict.xiexie, dict))
  assert.ok(typedOk('八', dict['num-8'], dict))
  assert.ok(typedOk('8', dict['num-8'], dict))
  assert.ok(!typedOk('', dict.xiexie, dict))
  assert.ok(!typedOk('再見', dict.xiexie, dict))
  assert.ok(acceptable(dict.xiexie, dict).length >= 2)
})

// ---- 句子題 ----
import { sentenceQs, quizLessons } from './quiz.ts'
// 排進課程的句子（課程以外詞條的例句 lesson 是空的，只掛在詞的頁面）
const sents = read('sentences.json').filter((s: { lesson: string }) => s.lesson)
// 句子包成跟詞一樣的形狀（跟 data.ts 的 asWord 同樣的欄位）
const sdict = Object.fromEntries(sents.map((s: { id: string; zh: string; videoUrl: string }) => [s.id, { id: s.id, gloss: s.zh, videoUrl: s.videoUrl, similar: { sameEntry: [], sameCodes: [] }, sentence: s }]))
const all = { ...dict, ...sdict }

test('每一句都有影片網址、中文、出處，而且排在某一課', () => {
  const lessonIds = new Set(lessons.map((l: { id: string }) => l.id))
  for (const s of sents) {
    assert.match(s.videoUrl, /^https:\/\/twtsl\.ccu\.edu\.tw\/sentence\//)
    assert.ok(s.zh && s.tokens.length >= 2 && s.dictUrl.startsWith('https://twtsl.ccu.edu.tw/TSL/word/'))
    assert.equal(s.reviewed, false)
    assert.ok(lessonIds.has(s.lesson))
  }
  const inLessons = lessons.flatMap((l: { sentences?: string[] }) => l.sentences ?? [])
  assert.equal(inLessons.length, sents.length)
  assert.equal(new Set(inLessons).size, sents.length)
})

test('句子裡對得上的詞都查得到，而且不會比這一課晚教', () => {
  const noOf: Record<string, number> = {}
  for (const l of lessons) if (l.kind === 'lesson') for (const id of [...l.words, ...(l.extra ?? [])]) noOf[id] = l.no
  const lno = Object.fromEntries(lessons.map((l: { id: string; no: number }) => [l.id, l.no]))
  // 原形對應（k.base）和課程以外的詞是另外補上的對照，不算在「先教過」裡
  for (const s of sents) for (const k of s.tokens) if (k.w && !k.base && !k.alts && !dict[k.w].alias?.includes(k.t) && noOf[k.w] !== undefined) {
    assert.ok(dict[k.w], `${s.id} 的 ${k.t}`)
    assert.ok(noOf[k.w] <= lno[s.lesson], `${s.id} 的 ${k.t} 在第 ${noOf[k.w]} 課，句子在第 ${lno[s.lesson]} 課`)
  }
})

test('句子題：選意思有 4 個不同的中文選項，排詞序的選項剛好是每個詞一個', () => {
  const ids = sents.map((s: { id: string }) => s.id)
  for (const seed of [1, 2, 3]) {
    const qs = sentenceQs(ids, ids, all, seeded(seed), 30)
    assert.equal(qs.length, 30)
    for (const q of qs) {
      if (q.type === 'meaning') {
        assert.equal(q.options.length, 4)
        assert.ok(q.options.includes(q.id))
        assert.equal(new Set(q.options.map((o) => all[o].gloss)).size, 4)
      } else if (q.type === 'order') {
        const n = all[q.id].sentence.tokens.length
        assert.ok(n >= 3 && n <= 6)
        assert.deepEqual([...q.options].sort(), [...Array(n).keys()].map(String).sort())
      } else assert.equal(q.type, 'sign')
    }
    assert.ok(new Set(qs.map((q) => q.type)).size === 3)
  }
  assert.ok(sentenceQs(ids, ids, all, seeded(5), 10, ['meaning']).every((q) => q.type === 'meaning'))
})

test('小考往前找 5 課時跳過文章和模擬考', () => {
  for (const l of lessons) if (l.kind === 'review') {
    const got = quizLessons(lessons, l.id)
    assert.ok(got.length >= 1 && got.length <= 5)
    assert.ok(got.every((x) => x.kind === 'lesson'))
  }
  assert.deepEqual(quizLessons(lessons, 'R01').map((x) => x.no), [1, 2, 3, 4, 5])
})

test('課程裡的文章和模擬考都放得進去，原本的課和小考順序不變', () => {
  const kinds = lessons.map((l: { kind: string }) => l.kind)
  assert.deepEqual(kinds.slice(0, 4), ['read', 'read', 'read', 'lesson'])
  assert.deepEqual(lessons.filter((l: { kind: string }) => l.kind === 'mock').map((l: { id: string }) => l.id), ['M-A1', 'M-A2'])
  const nos = lessons.filter((l: { kind: string }) => l.kind === 'lesson').map((l: { no: number }) => l.no)
  assert.deepEqual(nos, nos.map((_: number, i: number) => i + 1))
})

// ---- 收進全部辭典詞條之後的資料 ----
const sentences = read('sentences.json'), articles = read('articles.json')
type W = { id: string; unit: number; dictId: number; variant?: string; variants?: string[] }

test('詞 id 不重複；原本的 id 照舊（進度存在 localStorage）', () => {
  assert.equal(Object.keys(dict).length, words.length)
  for (const id of ['wo', 'ni']) assert.ok(dict[id])
})

test('課程以外的詞不排進任何一課', () => {
  const inLesson = new Set(lessons.flatMap((l: { words: string[]; review: string[] }) => [...l.words, ...l.review]))
  for (const w of words as W[]) if (w.unit >= 1000) assert.ok(!inLesson.has(w.id), w.id)
})

test('同名詞條互相指得到，比法從 A 排', () => {
  for (const w of words as W[]) {
    if (!w.variants) continue
    assert.ok(w.variants.length >= 2 && w.variants.includes(w.id))
    assert.equal(w.variant, 'ABCDEFGH'[w.variants.indexOf(w.id)])
    for (const v of w.variants) assert.equal(dict[v].variants.length, w.variants.length)
  }
})

test('例句裡對到的詞都存在；原形要寫明，全部比法要含預設的那一個', () => {
  const inLesson = new Set(lessons.flatMap((l: { sentences?: string[] }) => l.sentences ?? []))
  for (const s of sentences) {
    assert.equal(!!s.lesson, inLesson.has(s.id), s.id)
    assert.equal(s.reviewed, false)
    for (const k of s.tokens) {
      if (k.w) assert.ok(dict[k.w], `${s.id} ${k.t}`)
      if (k.base) assert.ok(k.t.startsWith(k.base) && k.t !== k.base)
      if (k.alts) assert.ok(k.alts.includes(k.w) && k.alts.every((v: string) => dict[v]))
    }
  }
})

test('文章都沒有 3D 角色和主站的提示', () => {
  for (const a of articles) {
    assert.equal(a.reviewed, false)
    for (const x of a.sections) for (const p of x.paragraphs) assert.ok(!/3D|單元會補/.test(p), p)
  }
})

test('照意思分的課：每個詞照分組表排在同一課，併掉的寫法不重複排', () => {
  const plan = read('lesson-groups.json')
  const regular = lessons.filter((l: { kind: string }) => l.kind === 'lesson')
  const all = regular.flatMap((l: { words: string[] }) => l.words)
  assert.equal(all.length, new Set(all).size)
  plan.groups.forEach((g: { words: string[] }, i: number) => assert.deepEqual(regular[i].words, g.words))
  for (const id of Object.keys(plan.skip)) assert.ok(!all.includes(id), id)
})

test('詞指到的相近詞、同名詞條都存在（指到不存在的詞，詞的頁面會整頁空白）', () => {
  for (const w of words) for (const id of [...w.similar.sameEntry, ...w.similar.sameCodes, ...(w.variants ?? [])]) assert.ok(dict[id], `${w.id} → ${id}`)
})
