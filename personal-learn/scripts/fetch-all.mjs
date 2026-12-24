/* global process, setTimeout, fetch, console, AbortSignal */
// 盤點辭典全部詞條：照筆畫列出清單，沒抓過的詞條補抓「文字資料」和例句（不抓影片檔）。
// 慢速、可中斷續抓。結果存 data/raw-all.json：{ list: {id: 詞名}, names: {id: [清單上的所有名稱]}, detail: {id: 詞條}, sent: {id: 例句} }
// 同一個詞條在清單上可能有好幾個名稱（公共汽車／公車），別名都要留
// 用法：node scripts/fetch-all.mjs [--list-only]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const rd = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null)
const data = path.resolve(here, '../data')
const out = path.join(data, 'raw-all.json')
const P = rd(out) ?? { list: {}, strokes: {}, detail: {}, sent: {} }
// 之前抓過的不重抓：本站其他腳本的結果，加上專案研究資料夾的快取（只讀）
const prior = rd(path.resolve(here, '../../docs/research/.ccu-progress.json'))
const entries = rd(path.join(data, 'raw-entries.json')) ?? {}
const extra = Object.values(rd(path.join(data, 'raw-extra.json')) ?? {}).filter((e) => e?.id)
const haveDetail = { ...Object.fromEntries(Object.entries(prior?.detail ?? {}).filter(([, v]) => v)), ...Object.fromEntries(extra.map((e) => [e.id, e])), ...entries }
const haveSent = { ...(prior?.sent ?? {}), ...(rd(path.join(data, 'raw-sentences.json')) ?? {}) }

// 舊的結果沒有存別名：清單重列一次
if (!P.names) { P.names = {}; P.strokes = {} }
const addName = (id, n) => { if (!(P.names[id] ??= []).includes(n)) P.names[id].push(n) }
const save = () => { fs.writeFileSync(out + '.tmp', JSON.stringify(P)); fs.renameSync(out + '.tmp', out) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let fails = 0
async function get(p) {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch('https://twtsl.ccu.edu.tw' + p, { headers: { 'User-Agent': 'personal-study-script (low rate)' }, signal: AbortSignal.timeout(30000) })
      // 被擋就整個停下來，不硬抓
      if (res.status === 403 || res.status === 429) { save(); console.error('辭典站回應', res.status, '停止抓取'); process.exit(1) }
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const j = await res.json()
      await sleep(500)
      fails = 0
      return j
    } catch (e) {
      console.error('失敗', p, e.message)
      await sleep(5000 * (i + 1))
    }
  }
  if (++fails >= 5) { save(); console.error('連續失敗太多次，停止'); process.exit(1) }
  return null
}

// 1. 清單：筆畫 1 到 80，每個筆畫翻頁到底
for (let s = 1; s <= 80; s++) {
  if (P.strokes[s] !== undefined) continue
  let total = 0, got = 0, ok = true
  for (let page = 1; ; page++) {
    const j = await get(`/api/pinSearch?field=stroke&value=${s}&lang=zh&page=${page}&pageSize=50`)
    if (!j) { ok = false; break }
    total = j.Total ?? 0
    for (const r of j.Record ?? []) { P.list[r.id] = r.name; addName(r.id, r.name) }
    got += j.Record?.length ?? 0
    if (!j.Record?.length || got >= total) break
  }
  if (ok) { P.strokes[s] = total; save() }
}
// 筆畫清單漏掉的（沒有筆畫數的詞條，例如星期一）：照編號把空號查一遍
const max = Math.max(...Object.keys(P.list).map(Number))
P.gaps ??= {}
for (let id = 1; id <= max + 60; id++) {
  if (P.list[id] || P.gaps[id]) continue
  const e = haveDetail[id] ?? (await get(`/api/querySearch?id=${id}&lang=zh`))?.Record
  const hit = Array.isArray(e) ? e[0] : e
  if (hit?.name) { P.list[id] = hit.name; P.detail[id] = hit }
  else if (e) P.gaps[id] = 1
}
save()
const ids = Object.keys(P.list)
const needD = ids.filter((id) => !haveDetail[id] && !P.detail[id])
const needS = ids.filter((id) => !haveSent[id] && !P.sent[id])
console.log('清單', ids.length, '要補抓詞條', needD.length, '例句', needS.length)
if (process.argv.includes('--list-only')) process.exit(0)

// 2. 詞條與例句
let n = 0
for (const id of ids) {
  if (needD.includes(id)) { const j = await get(`/api/querySearch?id=${id}&lang=zh`); if (j?.Record?.[0]) P.detail[id] = j.Record[0] }
  if (needS.includes(id)) { const j = await get(`/api/sentence?id=${id}&lang=zh`); if (j) P.sent[id] = j.Record ?? [] }
  if (++n % 100 === 0) { save(); console.log(n, '/', ids.length) }
}
// 把沿用的資料併進來，之後建資料只要讀這一個檔
for (const id of ids) {
  if (!P.detail[id] && haveDetail[id]) P.detail[id] = haveDetail[id]
  if (!P.sent[id] && haveSent[id]) P.sent[id] = haveSent[id]
}
save()
console.log('完成，詞條', Object.keys(P.detail).length, '有例句資料', Object.keys(P.sent).length)
