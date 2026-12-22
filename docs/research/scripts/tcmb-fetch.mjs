// 抓國家文化記憶庫（tcmb.culture.tw）的台灣手語資料，只抓文字，不抓影片和圖片。
// 用法：node docs/research/scripts/tcmb-fetch.mjs
// 步驟：1) 用搜尋 API 收集 id（存 .tcmb-ids.json）
//       2) 逐筆抓詳細頁 API（每秒最多 1 次；進度存 .tcmb-progress.json，中斷可接著抓）
//       3) 整理成 docs/research/tcmb-signs.json（只留 CC BY 的；其他記在 skipped）
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const out = path.resolve(here, '..')
const idsFile = path.join(out, '.tcmb-ids.json')
const progFile = path.join(out, '.tcmb-progress.json')
const finalFile = path.join(out, 'tcmb-signs.json')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const UA = 'tsl-site-research/1.0 (text only, 1 req/s)'

async function search(keyword, start, rows, filter = { fetchIndex: 'Culture_Media' }) {
  const paras = {
    keyword, random: false, sort: 'relevance', order: 'desc',
    filter, start: String(start), rows: String(rows), fuzzyMode: '0',
  }
  const res = await fetch('https://searchapi.culture.tw/v2/search/text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
    body: new URLSearchParams({ paras: JSON.stringify(paras) }).toString(),
  })
  if (!res.ok) throw new Error('search ' + res.status)
  return res.json()
}

async function collectIds() {
  if (fs.existsSync(idsFile)) return JSON.parse(fs.readFileSync(idsFile, 'utf8'))
  const found = {}
  for (const kw of ['臺灣手語詞彙', '台灣手語手形名稱', '台灣手語', '手語', '聾人文化', '台南手語']) {
    let start = 0
    for (;;) {
      const d = await search(kw, start, 50)
      for (const r of d.records ?? []) {
        if (!found[r.materialId]) found[r.materialId] = { id: r.materialId, title: r.materialName, rights: r.rights, index: r.fetchIndex }
      }
      start += 50
      await sleep(1000)
      if (!d.records?.length || start >= d.totalSize) break
    }
    console.log('搜尋', kw, '累計', Object.keys(found).length)
  }
  fs.writeFileSync(idsFile, JSON.stringify(found, null, 1))
  return found
}

const stripHtml = (h) =>
  String(h ?? '').replace(/<\/p>\s*/g, '\n').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/[ \t]+\n/g, '\n').trim()

async function detail(id, index = 'Culture_Media') {
  const res = await fetch(`https://tcmbdata.culture.tw/api/collection/detail/${index}?uid=${id}`, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error('detail ' + res.status)
  return res.json()
}

function normalize(id, d, index = 'Culture_Media') {
  const text = stripHtml(d.description)
  const m = text.match(/(?:動作|手勢)說明[：:]\s*([\s\S]*?)(?:\n?結構分析|$)/)
  const s = text.match(/結構分析\s*([\s\S]*)$/)
  return {
    id,
    title: d.title,
    index,
    kind: /^台灣手語手形名稱/.test(d.title) ? 'handshape' : 'word',
    url: `https://tcmb.culture.tw/zh-tw/detail?id=${id}&indexCode=${index}`,
    motion: m ? (d.title?.startsWith('台灣手語手形名稱') ? m[1].trim().split('\n')[0] : m[1]).replace(/\s+/g, '') : '',
    structure: s ? s[1].replace(/\s+/g, ' ').trim() : '',
    keywords: d.keywords ?? [],
    contentLic: d.contentLic ?? '',
    imageLic: d.imageLic ?? '',
    creator: d.creator ?? '',
    createDept: d.createDept ?? '',
    citation: d.citation ?? '',
    subjects: d.subjects ?? [],
    dates: d.dates ?? [],
  }
}

// 手形名稱在 Culture_Object（不是 Culture_Media）；文字是 CC BY，圖片是 NC（我們不用圖）
async function collectHandshapes() {
  const f = path.join(out, '.tcmb-handshape-ids.json')
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'))
  const found = {}
  for (const kw of ['台灣手語手形名稱', '手形名稱', '手形']) {
    let start = 0
    for (;;) {
      const d = await search(kw, start, 50, {})
      for (const r of d.records ?? []) {
        if (/^台灣手語手形名稱/.test(r.materialName)) found[r.materialId] = { id: r.materialId, title: r.materialName, rights: r.rights, index: r.fetchIndex }
      }
      start += 50
      await sleep(1000)
      if (!d.records?.length || start >= Math.min(d.totalSize, 600)) break
    }
    console.log('手形搜尋', kw, '累計', Object.keys(found).length)
  }
  fs.writeFileSync(f, JSON.stringify(found, null, 1))
  return found
}

const ids = { ...(await collectIds()), ...(await collectHandshapes()) }
const prog = fs.existsSync(progFile) ? JSON.parse(fs.readFileSync(progFile, 'utf8')) : {}
const list = Object.values(ids).filter((x) => /手語|聾/.test(x.title) && !/李仰豪|電影節|輔具|鬧鐘|打電話|開創|聽與聾|致聾|談手語/.test(x.title))
console.log('候選', list.length, '已抓', Object.keys(prog).length)
for (const x of list) {
  if (prog[x.id]) continue
  try {
    prog[x.id] = normalize(x.id, await detail(x.id, x.index ?? 'Culture_Media'), x.index ?? 'Culture_Media')
  } catch (e) {
    console.error('失敗', x.id, e.message)
    await sleep(3000)
    continue
  }
  if (Object.keys(prog).length % 25 === 0) {
    fs.writeFileSync(progFile, JSON.stringify(prog))
    console.log('進度', Object.keys(prog).length, '/', list.length)
  }
  await sleep(1100)
}
fs.writeFileSync(progFile, JSON.stringify(prog))

const all = Object.values(prog).filter((r) => /^(臺灣手語詞彙|台灣手語手形名稱)/.test(r.title))
const isBy = (r) => /^CC BY$/i.test(r.contentLic.trim())
const kept = all.filter(isBy)
const skipped = all.filter((r) => !isBy(r)).map((r) => ({ id: r.id, title: r.title, contentLic: r.contentLic, imageLic: r.imageLic }))
kept.sort((a, b) => Number(a.id) - Number(b.id))
fs.writeFileSync(finalFile, JSON.stringify({
  fetchedAt: new Date().toISOString().slice(0, 10),
  license: 'CC BY 3.0 TW',
  licenseUrl: 'https://creativecommons.org/licenses/by/3.0/tw/',
  total: all.length, ccBy: kept.length, skipped, items: kept,
}, null, 1))
console.log('完成：', all.length, '筆，CC BY', kept.length, '，跳過', skipped.length)
