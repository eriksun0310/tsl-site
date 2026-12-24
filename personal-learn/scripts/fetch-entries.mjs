/* global process, setTimeout, fetch, console */
// 慢速抓取辭典詞條「文字資料」（不抓影片）。可中斷續抓，結果存 data/raw-entries.json
// 用法：node scripts/fetch-entries.mjs [上限筆數]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const out = path.resolve(here, '../data/raw-entries.json')
const rows = JSON.parse(fs.readFileSync(path.resolve(here, '../data/ids.json'), 'utf8'))
const ids = [...new Set(rows.map((r) => r.dictId))]
const limit = Number(process.argv[2] || ids.length)
const raw = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let done = 0
for (const id of ids) {
  if (done >= limit) break
  if (raw[id]) { done++; continue }
  try {
    const res = await fetch(`https://twtsl.ccu.edu.tw/api/querySearch?id=${id}&lang=zh`, { headers: { 'User-Agent': 'personal-study-script (low rate)' } })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const j = await res.json()
    raw[id] = j.Record?.[0] ?? null
  } catch (e) {
    console.error('失敗', id, e.message)
    await sleep(5000)
    continue
  }
  done++
  if (done % 20 === 0) { fs.writeFileSync(out, JSON.stringify(raw)); console.log(done, '/', ids.length) }
  await sleep(1200)
}
fs.writeFileSync(out, JSON.stringify(raw))
console.log('完成', Object.keys(raw).length)
