/* global process, setTimeout, fetch, console */
// 慢速抓取辭典「例句」的文字資料（詞序、中文、影片網址；不抓影片檔）。可中斷續抓，結果存 data/raw-sentences.json
// 用法：node scripts/fetch-sentences.mjs [上限筆數]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const out = path.resolve(here, '../data/raw-sentences.json')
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
    const res = await fetch(`https://twtsl.ccu.edu.tw/api/sentence?id=${id}&lang=zh`, { headers: { 'User-Agent': 'personal-study-script (low rate)' } })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    raw[id] = (await res.json()).Record ?? []
  } catch (e) {
    console.error('失敗', id, e.message)
    await sleep(5000)
    continue
  }
  done++
  if (done % 50 === 0) { fs.writeFileSync(out, JSON.stringify(raw)); console.log(done, '/', ids.length) }
  await sleep(700)
}
fs.writeFileSync(out, JSON.stringify(raw))
const all = Object.values(raw).flat()
console.log('完成', Object.keys(raw).length, '個詞條，例句', all.length, '筆，不重複', new Set(all.map((s) => s.clip)).size)
