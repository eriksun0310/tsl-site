// 執行：node --experimental-strip-types --test src/quiz.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { quizPool, buildQuiz, typedOk, acceptable } from './quiz.ts'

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

test('每堂小考都出得了 10 題，選項不重複、答案一定在裡面、沒有其實同義的干擾', () => {
  for (const r of lessons.filter((l: { kind: string }) => l.kind === 'review')) {
    const pool = quizPool(lessons, r.id, dict)
    for (const seed of [1, 2, 3]) {
      const qs = buildQuiz(pool, dict, new Set(), seeded(seed))
      assert.equal(qs.length, 10, r.id)
      assert.equal(new Set(qs.map((q) => q.id)).size, 10)
      for (const q of qs) {
        assert.ok(pool.includes(q.id))
        if (q.type === 'sign') continue
        assert.ok(q.options.includes(q.id))
        assert.equal(q.options.length, q.type === 'pick' ? 2 : 4, `${r.id} ${q.id}`)
        const glosses = q.options.map((id) => dict[id].gloss)
        assert.equal(new Set(glosses).size, glosses.length)
        assert.equal(new Set(q.options.map((id) => dict[id].videoUrl)).size, q.options.length)
        for (const id of q.options) if (id !== q.id) assert.ok(!dict[q.id].similar.sameEntry.includes(id))
      }
      assert.ok(qs.filter((q) => q.type === 'pick').length <= 2)
      assert.ok(qs.filter((q) => q.type === 'sign').length <= 3)
    }
  }
})

test('每次抽的題目不一樣', () => {
  const pool = quizPool(lessons, 'R01', dict)
  const a = buildQuiz(pool, dict, new Set(), seeded(1)).map((q) => q.id).join()
  const b = buildQuiz(pool, dict, new Set(), seeded(99)).map((q) => q.id).join()
  assert.notEqual(a, b)
})

test('按過再練的詞比較容易被抽到', () => {
  const pool = quizPool(lessons, 'R01', dict)
  const hot = new Set(pool.slice(0, 5))
  let hit = 0
  for (let s = 1; s <= 200; s++) hit += buildQuiz(pool, dict, hot, seeded(s)).filter((q) => hot.has(q.id)).length
  // 平均抽：5 個詞在 10/pool 的機率下，200 次約 200*5*10/pool
  assert.ok(hit > 200 * 5 * 10 / pool.length * 1.3, String(hit))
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
