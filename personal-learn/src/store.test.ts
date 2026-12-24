// 執行：node --experimental-strip-types --test src/store.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'

const KEY = 'tsl-personal-learn-v1'
// 啟動前先放一份壞掉的存檔（字串 null），再載入 store
const mem = new Map<string, string>([[KEY, 'null']])
globalThis.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => { mem.set(k, v) },
} as Storage
const { importJson, exportJson, resetAll, answerReview, dueIds, dueLabel } = await import('./store.ts')

const day = (offset: number) => {
  const d = new Date(); d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const rec = { box: 1, due: day(0), status: 'known', seen: 1 }
const state = () => JSON.parse(exportJson())

test('存檔是 null 時，啟動後當成沒有進度', () => {
  assert.deepEqual(state(), {})
})

test('不合格的匯入會丟出錯誤，且不改動進度與存檔', () => {
  importJson(JSON.stringify({ a: rec }))
  const before = mem.get(KEY)
  const bad = ['null', '[]', '123', '"x"', '{', '{"a":null}', '{"a":[]}', '{"a":{}}',
    ...Object.keys(rec).map((f) => JSON.stringify({ a: { ...rec, [f]: undefined } })),
    JSON.stringify({ a: { ...rec, due: '明天' } }), JSON.stringify({ a: { ...rec, status: 'x' } }),
    JSON.stringify({ a: rec, b: { ...rec, box: '1' } })]
  for (const s of bad) {
    assert.throws(() => importJson(s), undefined, s)
    assert.deepEqual(state(), { a: rec })
    assert.equal(mem.get(KEY), before)
  }
})

test('合格的資料可以匯入', () => {
  const data = { a: rec, b: { ...rec, status: 'practice', box: 0 } }
  importJson(JSON.stringify(data))
  assert.deepEqual(state(), data)
  assert.deepEqual(JSON.parse(mem.get(KEY)!), data)
})

test('再練的詞同一輪重排一次；一輪結束後排到明天', () => {
  resetAll()
  importJson(JSON.stringify({ a: { ...rec, box: 0 }, b: { ...rec, box: 0 } }))
  let queue = ['a', 'b']
  queue = answerReview(queue, 0, false)
  assert.deepEqual(queue, ['a', 'b', 'a'])
  assert.equal(state().a.due, day(0))
  queue = answerReview(queue, 1, true)
  queue = answerReview(queue, 2, false)
  assert.deepEqual(queue, ['a', 'b', 'a'])
  assert.equal(state().a.status, 'practice')
  assert.equal(state().a.due, day(1))
  assert.deepEqual(dueIds(state()), [])
})

test('下次複習日講成人話', () => {
  assert.equal(dueLabel(day(0)), '今天會再複習')
  assert.equal(dueLabel(day(1)), '明天再複習')
  assert.equal(dueLabel(day(4)), '4 天後再複習')
  assert.equal(dueLabel(day(-3)), '今天會再複習')
})
