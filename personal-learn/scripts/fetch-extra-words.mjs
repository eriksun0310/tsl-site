/* global setTimeout, fetch, console */
// 例句裡出現、但課程沒教的詞：照辭典例句寫的詞名，慢速查出辭典詞條（只抓文字與影片網址，不抓影片檔）。
// 可中斷續抓，結果存 data/raw-extra.json：{ 詞名: 詞條或 null }
// 用法：node scripts/fetch-extra-words.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const rd = (f) => JSON.parse(fs.readFileSync(path.resolve(here, '../data', f), 'utf8'))
const out = path.resolve(here, '../data/raw-extra.json')
const words = rd('words.json')
const sents = rd('raw-sentences.json')
const strip = (t) => t.replace(/_[A-Za-z0-9]+$/, '')
const known = new Set()
for (const w of words) for (const n of [w.dictName ?? '', strip(w.dictName ?? ''), ...w.gloss.split('／')]) if (n) known.add(n)
const need = new Set()
for (const list of Object.values(sents)) for (const s of list) for (const t of s.gloss.split(/[/／]/)) {
  if (t && !known.has(t) && !known.has(strip(t))) need.add(t)
}
const raw = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const get = async (u) => {
  const res = await fetch('https://twtsl.ccu.edu.tw' + u, { headers: { 'User-Agent': 'personal-study-script (low rate)' } })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return res.json()
}
let done = 0
for (const name of need) {
  done++
  if (name in raw) continue
  try {
    const list = (await get(`/api/manualSearch?name=${encodeURIComponent(name)}&lang=zh&page=1&pageSize=50`)).Record ?? []
    // 只收詞名完全一樣的詞條；例句沒寫 _A／_B 時，辭典只有一種比法才收
    const variants = list.filter((r) => strip(r.name) === name)
    const hit = list.find((r) => r.name === name) ?? (variants.length === 1 ? variants[0] : null)
    await sleep(600)
    raw[name] = hit ? ((await get(`/api/querySearch?id=${hit.id}&lang=zh`)).Record?.[0] ?? null) : null
    if (!hit && variants.length > 1) raw[name] = { ambiguous: variants.map((r) => r.name) }
  } catch (e) {
    console.error('失敗', name, e.message)
    await sleep(5000)
    continue
  }
  if (done % 20 === 0) { fs.writeFileSync(out, JSON.stringify(raw)); console.log(done, '/', need.size) }
  await sleep(600)
}
fs.writeFileSync(out, JSON.stringify(raw))
const v = Object.values(raw)
console.log('完成', v.length, '查到', v.filter((x) => x && x.id).length, '查不到', v.filter((x) => !x).length, '有多種比法', v.filter((x) => x && x.ambiguous).length)
