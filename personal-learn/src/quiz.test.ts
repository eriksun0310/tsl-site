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
