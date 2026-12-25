/* global console */
// 把 ids.json（詞與辭典 id）＋ raw-entries.json（辭典詞條文字）整理成 words.json 與 lessons.json；
// 再把 raw-sentences.json（辭典例句）、raw-extra.json（例句用到但課程沒教的詞）、專案的知識文章排進課程，輸出 sentences.json、articles.json
// 用法：node scripts/build-data.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const data = path.resolve(here, '../data')
const root = path.resolve(here, '../..')
const rd = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const opt = (f, d) => (fs.existsSync(path.join(data, f)) ? rd(path.join(data, f)) : d)
const baseRows = rd(path.join(data, 'ids.json'))
const raw = rd(path.join(data, 'raw-entries.json'))
const rawSent = opt('raw-sentences.json', {})
const rawExtra = opt('raw-extra.json', {})
// 辭典全部詞條（scripts/fetch-all.mjs）：課程以外的詞只進搜尋和主題瀏覽，不動現有的課
const rawAll = opt('raw-all.json', { detail: {}, sent: {} })
// 去掉辭典詞名後面的 _A、_B（括號註記像「(地名)」要留著，那是不同的詞）
const strip = (t) => t.trim().replace(/\s*_[A-Z]\s*(?=$|[(（])/, '')
// 排例句到各課時沿用原本的比對方式，課的內容才不會變
const oldStrip = (t) => t.replace(/_[A-Za-z0-9]+$/, '')
const phaseOf = (e) => [1, 2, 3, 4, 5].filter((k) => e[`location${k}`]).map((k) => ({ loc: e[`location${k}`], hs: [e[`lo${k}_hs1`] ?? null, e[`lo${k}_hs2`] ?? null] }))
// 例句用到、課程沒教的詞：辭典查得到的才收，歸在「句子裡的詞」這個主題（900），不佔一般課的名額
const EXTRA_UNIT = 900
const extraKey = {}
const extraRows = []
for (const [name, e] of Object.entries(rawExtra)) {
  if (!e || !e.id) continue
  const phase = phaseOf(e)
  const key = 'x-' + e.id
  extraKey[name] = key
  if (extraRows.some((r) => r.key === key)) continue
  raw[e.id] = e
  extraRows.push({ key, dictId: e.id, gloss: strip(e.name), unit: String(EXTRA_UNIT), reviewed: false, sources: [`https://twtsl.ccu.edu.tw/TSL/word/${e.id}`], hands: phase.some((p) => p.hs[1]) ? 'two' : 'one', phase, srcLesson: 999, srcIdx: extraRows.length })
}
const rows = [...baseRows, ...extraRows]
// 分課表（data/lesson-groups.json）點到的常用課外詞條：建成課程的詞（主題 950「常用詞」），例句也一起排進課
const COMMON_UNIT = 950
const wanted = new Set(opt('lesson-groups.json', { groups: [] }).groups.flatMap((g) => g.words))
const commonSent = {}
for (const key of wanted) {
  if (!key.startsWith('x-') || rows.some((r) => r.key === key)) continue
  const id = key.slice(2), e = rawAll.detail[id]
  if (!e) continue
  raw[id] = e
  const phase = phaseOf(e)
  rows.push({ key, dictId: Number(id), gloss: strip(e.name), unit: String(COMMON_UNIT), reviewed: false, sources: [`https://twtsl.ccu.edu.tw/TSL/word/${id}`], hands: phase.some((p) => p.hs[1]) ? 'two' : 'one', phase, srcLesson: 900, srcIdx: rows.length })
  if (rawAll.sent[id]) commonSent[id] = rawAll.sent[id]
}
const handshapes = rd(path.join(root, 'docs/research/scripts/hand-lib/handshapes.json'))
const routes = rd(path.join(root, 'src/content/routes.json'))

// 單元標題（來自專案的單元清單，只讀）
const unitInfo = {}
const unitDir = path.join(root, 'src/content/units')
for (const f of fs.readdirSync(unitDir)) {
  if (!f.endsWith('.json')) continue
  for (const u of rd(path.join(unitDir, f))) unitInfo[u.id] = { title: u.title, theme: u.theme, stage: u.stage }
}
Object.assign(unitInfo, rd(path.join(root, 'src/content/units.json')).reduce((a, u) => ((a[u.id] = { title: u.title, theme: u.theme, stage: u.stage }), a), {}))
unitInfo[EXTRA_UNIT] = { title: '句子裡的詞', theme: '辭典例句用到、課程沒有另外教的詞', stage: null }
unitInfo[950] = { title: '常用詞', theme: '日常常用、後來排進課的詞', stage: null }

const LOC = {
  '101_forehead': '額頭', '102_temple': '太陽穴', '103_eyes': '眼睛', '104_nose': '鼻子', '105_ears': '耳朵', '106_cheeks': '臉頰',
  '107_mouth': '嘴巴', '108_chin': '下巴', '201_lower_face': '下半臉', '202_in_front_of_face': '臉前', '203_head': '頭',
  '301_neck': '脖子', '302_shoulders': '肩膀', '303_chest': '胸口', '304_abdomen': '腹部', '305_waist': '腰', '306_legs': '腿',
  '401_in_front_of_body': '身前（空中）', '402_back': '背後', '403_side': '身體旁邊',
  '501_lower_arm': '前臂', '502_upper_arm': '上臂', '503_arm': '手臂', '504_elbow': '手肘',
  '601_fingers': '另一手手指', '602_palm': '另一手手掌', '603_blades_of_hand': '另一手手刀邊', '604_back_of_hand': '另一手手背', '605_hand': '另一手', '606_wrist': '手腕',
}
const locWeight = (code) => {
  const n = Number(code?.[0])
  if (code === '401_in_front_of_body' || code === '403_side' || code === '402_back') return 0
  if (n === 3) return 0.5
  if (n === 1 || n === 2) return 1
  if (n === 5 || n === 6) return 1.5 // 要碰另一手或手臂，兩手要配合
  return 0.5
}
const hsName = (c) => c.replace(/^\d+_/, '')
// 手形複雜度：五指狀態種類越多、半彎的手指越多越複雜
const hsCache = {}
function hsComplexity(code) {
  if (code in hsCache) return hsCache[code]
  const h = handshapes[code]
  if (!h) return (hsCache[code] = null)
  const v = ['thumb', 'index', 'middle', 'ring', 'pinky'].map((k) => h[k])
  const levels = new Set(v.map((x) => Math.round(x * 2) / 2))
  const mid = v.filter((x) => x > 0.15 && x < 0.85).length
  return (hsCache[code] = Math.round(((levels.size - 1) + mid * 0.4) * 100) / 100)
}

const fixDesc = (s) => (s ? s.replace(/\s+([。，；])/g, '$1').trim() : null)
const toWord = (r) => {
  const e = raw[r.dictId] ?? null
  const phases = r.phase ?? []
  const desc = fixDesc(e?.description)
  const slots = phases.map((p) => p.hs.filter(Boolean))
  const cs = slots.map((hs) => {
    const x = hs.map(hsComplexity).filter((v) => v != null)
    return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null
  }).filter((v) => v != null)
  const hsScore = cs.length ? cs.reduce((a, b) => a + b, 0) / cs.length : 1
  const two = r.hands === 'two' || phases.some((p) => p.hs.filter(Boolean).length > 1)
  const locScore = phases.length ? phases.reduce((a, p) => a + locWeight(p.loc), 0) / phases.length : 0.5
  const seg = Math.max(0, phases.length - 1) * 0.8 + ((desc ?? '').match(/重複|再|然後|同時|接著|先/g) ?? []).length * 0.4
  const compound = desc && /^[^，。]{1,12}\+[^，。]{1,12}。?$/.test(desc) ? 1 : 0
  const score = 1.2 * hsScore + (two ? 0.7 : 0) + locScore + seg + compound
  return {
    id: r.key,
    gloss: r.gloss,
    _ord: [r.srcLesson, r.srcIdx],
    dictId: r.dictId,
    dictName: e?.name ?? null,
    description: desc,
    videoUrl: e?.video_url ? 'https://twtsl.ccu.edu.tw' + e.video_url : null,
    dictUrl: `https://twtsl.ccu.edu.tw/TSL/word/${r.dictId}`,
    extraSources: r.sources.filter((s) => !s.includes('twtsl.ccu.edu.tw')),
    unit: Number(r.unit),
    topic: unitInfo[Number(r.unit)]?.title ?? null,
    theme: unitInfo[Number(r.unit)]?.theme ?? null,
    stage: unitInfo[Number(r.unit)]?.stage ?? null,
    pos: null, // 辭典沒有詞類欄位，不編
    hands: two ? 'two' : 'one',
    handshapes: [...new Set(slots.flat())].map(hsName),
    locations: phases.map((p) => LOC[p.loc] ?? p.loc),
    segments: phases.length || null,
    polysemy: e ? e.polysemy : null,
    difficulty: {
      score: Math.round(score * 100) / 100,
      handshape: Math.round(hsScore * 100) / 100,
      two,
      location: Math.round(locScore * 100) / 100,
      segments: Math.round(seg * 100) / 100,
      compound: !!compound,
      missingCode: slots.flat().some((c) => hsComplexity(c) == null),
    },
    similar: { sameEntry: [], sameCodes: [] },
    missing: [!e && '辭典詞條', e && !e.video_url && '影片網址', e && !desc && '說明文字', !phases.length && '位置／手形碼'].filter(Boolean),
    _key: JSON.stringify(phases),
  }
}
const words = rows.map(toWord)
// 同形或相近：同一辭典詞條（同義詞）、位置與手形碼完全相同
const linkSimilar = (targets, among) => {
  const byEntry = {}, byKey = {}
  for (const w of among) {
    ;(byEntry[w.dictId] ??= []).push(w.id)
    if (w._key !== '[]') (byKey[w._key] ??= []).push(w.id)
  }
  for (const w of targets) {
    w.similar.sameEntry = byEntry[w.dictId].filter((i) => i !== w.id)
    w.similar.sameCodes = (byKey[w._key] ?? []).filter((i) => i !== w.id && !w.similar.sameEntry.includes(i)).slice(0, 8)
  }
}
linkSimilar(words, words)

// ---- 課程 ----
// 常用程度的依據（推測）：專案課綱路線 grade-c 的單元順序（人稱→問候→數字→家人→時間→…），
// 數字單元（53）排在數量前面，手形名稱單元（50）放到最後當參考。
const route = routes.find((r) => r.id === 'grade-c').units.filter((u) => u !== 50)
const order = []
for (const u of route) { if (u === 3) order.push(53); order.push(u) }
order.push(50)
const byUnit = {}
for (const w of words) (byUnit[w.unit] ??= []).push(w)
// 把全部詞依「單元順序、單元內由易到難」排成一串，再用動態規劃切成每課 8 到 12 個詞：
// 盡量在單元邊界切；非得跨單元時才把兩個主題併成一課（有罰分）。
// 由易到難：難度分成 1 分一級；同一級內照原本整理好的小課順序（例如「我」「你」先於「他們」）
const tier = (w) => Math.floor(w.difficulty.score)
const byEase = (a, b) => tier(a) - tier(b) || a._ord[0] - b._ord[0] || a._ord[1] - b._ord[1]
const stream = []
for (const u of order) {
  const ws = (byUnit[u] ?? []).slice().sort(byEase)
  stream.push(...ws)
}
const N = stream.length
const segCost = (i, j) => {
  const us = new Set(stream.slice(i, j).map((w) => w.unit))
  return 3 * (us.size - 1) + 0.2 * Math.abs(j - i - 10)
}
const best = Array(N + 1).fill(Infinity), prev = Array(N + 1).fill(-1)
best[0] = 0
for (let j = 1; j <= N; j++) for (let sz = 8; sz <= 12; sz++) {
  const i = j - sz
  if (i < 0 || best[i] === Infinity) continue
  const c = best[i] + segCost(i, j)
  if (c < best[j]) { best[j] = c; prev[j] = i }
}
if (best[N] === Infinity) throw new Error('切不出 8 到 12 的課')
const cuts = []
for (let j = N; j > 0; j = prev[j]) cuts.unshift([prev[j], j])
// 每個單元被切成幾課，用來加（一）（二）
const unitLessons = {}
cuts.forEach(([i, j], idx) => new Set(stream.slice(i, j).map((w) => w.unit)).forEach((u) => (unitLessons[u] ??= []).push(idx)))
const lessons = cuts.map(([i, j], idx) => {
  const ws = stream.slice(i, j)
  const us = [...new Set(ws.map((w) => w.unit))]
  const title = us.map((u) => {
    const t = unitInfo[u].title
    const list = unitLessons[u]
    return list.length > 1 ? `${t}（${'一二三四五六七八九十'[list.indexOf(idx)]}）` : t
  }).join('＋')
  return { title, theme: us.length > 1 ? '兩個主題合併' : unitInfo[us[0]].theme, stage: unitInfo[us[0]].stage, words: ws }
})
// 照意思分課（人工整理在 data/lesson-groups.json）：分好的組取代上面照難度切出來的課；沒列到的詞仍照原本的切法。
// skip 是和別的詞同一支辭典影片的寫法（九＝9），不重複排課，併成那個詞的別名。
const { skip = {}, groups: planGroups = [] } = opt('lesson-groups.json', {})
const planWord = Object.fromEntries(words.map((w) => [w.id, w]))
const grouped = new Set([...planGroups.flatMap((g) => g.words), ...Object.keys(skip)])
const planned = [
  ...planGroups.map((g) => {
    const ws = g.words.map((id) => { if (!planWord[id]) throw new Error('lesson-groups.json 有不存在的詞 ' + id); return planWord[id] })
    return { title: g.title, level: g.level ?? null, grouped: true, chapter: g.chapter, theme: g.chapter, stage: ws[0].stage, words: ws }
  }),
  ...lessons.map((l) => ({ ...l, chapter: '組合詞和手形', words: l.words.filter((w) => !grouped.has(w.id)) })).filter((l) => l.words.length),
]

// 編號與複習
const out = []
let n = 0
const hardest = (l, k) => [...l.words].sort((a, b) => b.difficulty.score - a.difficulty.score).slice(0, k).map((w) => w.id)
const regs = []
for (const l of planned) {
  n++
  const id = 'L' + String(n).padStart(3, '0')
  const review = []
  if (regs[n - 2]) review.push(...hardest(regs[n - 2], 3))
  if (regs[n - 4]) review.push(...hardest(regs[n - 4], 2))
  if (regs[n - 8]) review.push(...hardest(regs[n - 8], 1))
  const lesson = { id, no: n, kind: 'lesson', title: l.title, chapter: l.chapter, theme: l.theme, stage: l.stage, words: l.words.map((w) => w.id), review, why: '' }
  const avg = l.words.reduce((a, w) => a + w.difficulty.score, 0) / l.words.length
  lesson.avgDifficulty = Math.round(avg * 100) / 100
  const two = l.words.filter((w) => w.hands === 'two').length
  const face = l.words.filter((w) => w.locations.some((x) => /額|太陽|眼|鼻|耳|臉|嘴|下巴|頭/.test(x))).length
  const sorted = l.words
  const why = (w) => {
    const d = w.difficulty, r = []
    if (d.handshape >= 1.2) r.push('手形較複雜')
    if (d.two) r.push('雙手')
    if (d.location >= 1) r.push('位置在臉部或要碰另一手')
    if (d.segments >= 0.8) r.push('動作不只一段')
    if (d.compound) r.push('由兩個詞組成')
    return r.length ? r.join('、') : '手形與動作單純'
  }
  lesson.level = l.level ?? null
  lesson.why = l.grouped ? `${l.words.length} 個詞，照意思分在一起，常用的排前面。` : `${l.words.length} 個詞，由容易到難（難度先分級，同級照常用順序）。最前面的「${sorted[0].gloss}」${why(sorted[0])}；最後的「${sorted[sorted.length - 1].gloss}」${why(sorted[sorted.length - 1])}。平均難度 ${lesson.avgDifficulty}（${two} 個雙手、${face} 個在臉部）。主題是「${l.title}」，主題順序依推測的常用程度。`
  regs.push({ ...lesson, words: l.words })
  out.push(lesson)
  if (n % 5 === 0) {
    const picks = regs.slice(-5).flatMap((x) => hardest(x, 2))
    out.push({ id: 'R' + String(n / 5).padStart(2, '0'), no: n, kind: 'review', title: `階段複習：第 ${n - 4} 到 ${n} 課`, theme: '每課挑最難的 2 個詞再看一次', stage: lesson.stage, words: picks, review: [], why: '每 5 課一次，從這 5 課各挑最難的 2 個詞，間隔一段時間再看，幫助記憶。', avgDifficulty: null })
  }
}

// ---- A1／A2 分段（推測：官方沒有公布 A 等的範圍，照能力指標的描述分；分在哪一級寫在 lesson-groups.json）----
for (const l of out) if (l.kind !== 'lesson') l.level = null

// ---- 句子：辭典例句（整句影片網址、辭典寫的詞序、中文）----
const lessonNoOf = {}
for (const l of out) if (l.kind === 'lesson') for (const id of l.words) lessonNoOf[id] = l.no
const nameIds = {}
for (const w of words) {
  if (w.unit === EXTRA_UNIT && !lessonNoOf[w.id]) continue
  for (const n of [w.dictName ?? '', oldStrip(w.dictName ?? ''), ...w.gloss.split('／')]) if (n) (nameIds[n] ??= new Set()).add(w.id)
}
/** 例句裡的一個詞名 → 課程裡的詞（多個同名時取最早教的）；沒有就找補充詞；都沒有回傳 null */
const resolve = (t) => {
  const c = nameIds[t] ?? nameIds[oldStrip(t)]
  if (c) return [...new Set([...c].map((id) => skip[id] ?? id))].sort((x, y) => lessonNoOf[x] - lessonNoOf[y])[0]
  return extraKey[t] ?? null
}
const seen = new Set()
const sents = []
for (const [entryId, list] of Object.entries({ ...commonSent, ...rawSent })) for (const r of list) {
  if (seen.has(r.clip) || !r.video_url || !r.translation) continue
  seen.add(r.clip)
  const tokens = r.gloss.split(/[/／]/).filter((t) => t.trim()).map((t) => ({ t: strip(t), w: resolve(t), _raw: t }))
  const nos = tokens.map((k) => lessonNoOf[k.w]).filter(Boolean)
  sents.push({
    id: 'sen-' + r.clip.split('/').pop(), zh: r.translation.trim(), tokens,
    videoUrl: 'https://twtsl.ccu.edu.tw' + r.video_url,
    dictUrl: `https://twtsl.ccu.edu.tw/TSL/word/${entryId}`, entry: raw[entryId]?.name ?? null,
    reviewed: false, _min: nos.length ? Math.max(...nos) : n,
  })
}
// 排在「句子裡最晚教的那個詞」那一課；一課最多 5 句，多的往後一課放。短句先排
const PER = 5
const regsByNo = out.filter((l) => l.kind === 'lesson')
for (const l of regsByNo) { l.sentences = []; l.extra = [] }
// 同一課裡：新詞少的先排，再來短的先排
const fresh = (x) => x.tokens.filter((k) => !k.w || (k.w.startsWith('x-') && !lessonNoOf[k.w])).length
// 一句裡有兩個以上沒教過的詞，對初學太難：排到 A1、A2 的課後面
const afterA = regsByNo.filter((l) => l.level).length + 1
for (const x of sents) if (fresh(x) >= 2) x._min = Math.max(x._min, afterA)
sents.sort((a, b) => a._min - b._min || fresh(a) - fresh(b) || a.tokens.length - b.tokens.length || a.id.localeCompare(b.id))
const placed = new Set()
for (const sn of sents) {
  const l = regsByNo.slice(sn._min - 1).find((x) => x.sentences.length < PER) ?? regsByNo[regsByNo.length - 1]
  l.sentences.push(sn.id); sn.lesson = l.id; delete sn._min
  for (const k of sn.tokens) if (k.w?.startsWith('x-') && !lessonNoOf[k.w] && !placed.has(k.w)) { placed.add(k.w); l.extra.push(k.w) }
}
const usedWords = words.filter((w) => !skip[w.id] && (w.unit !== EXTRA_UNIT || placed.has(w.id) || lessonNoOf[w.id]))

// ---- 課程以外的詞條：照第一個手形分主題 ----
const haveDict = new Set(usedWords.map((w) => w.dictId))
const catRows = []
for (const [id, e] of Object.entries(rawAll.detail)) {
  if (!e?.name || haveDict.has(Number(id))) continue
  raw[id] = e
  const phase = phaseOf(e)
  catRows.push({ key: 'x-' + id, dictId: Number(id), gloss: strip(e.name), unit: '1000', reviewed: false, sources: [`https://twtsl.ccu.edu.tw/TSL/word/${id}`], hands: phase.some((p) => p.hs[1]) ? 'two' : 'one', phase, srcLesson: 999, srcIdx: catRows.length })
}
const catalog = catRows.map(toWord)
const shapeCount = {}
for (const w of catalog) { w._shape = w.handshapes[0] ?? ''; shapeCount[w._shape] = (shapeCount[w._shape] ?? 0) + 1 }
const shapes = Object.keys(shapeCount).sort((a, b) => !a - !b || shapeCount[b] - shapeCount[a])
for (const w of catalog) {
  w.unit = 1000 + shapes.indexOf(w._shape)
  w.topic = w._shape ? `手形「${w._shape}」` : '沒有手形資料'
  w.theme = '課程以外的辭典詞條'
}
const allWords = [...usedWords, ...catalog]
linkSimilar(catalog, allWords)
// 課程的詞先前是跟「含併掉寫法」的清單比對：併掉的換成留下的那一個，網站上沒有的拿掉（不然詞的頁面會整頁空白）
const inSite = new Set(allWords.map((w) => w.id))
for (const w of usedWords) for (const f of ['sameEntry', 'sameCodes']) {
  w.similar[f] = [...new Set(w.similar[f].map((i) => skip[i] ?? i))].filter((i) => i !== w.id && inSite.has(i))
}
for (const w of usedWords) w.similar.sameCodes = w.similar.sameCodes.filter((i) => !w.similar.sameEntry.includes(i))

// ---- 同名詞條（比法 A／B）----
const groups = {}
for (const w of allWords) {
  const n = w.dictName?.trim()
  if (n && n !== strip(n)) (groups[strip(n)] ??= new Map()).set(w.dictId, n)
}
for (const [, g] of Object.entries(groups)) {
  if (g.size < 2) continue
  const dictIds = [...g.entries()].sort((a, b) => a[1].localeCompare(b[1]) || a[0] - b[0]).map(([d]) => d)
  const first = dictIds.map((d) => allWords.find((w) => w.dictId === d).id)
  for (const w of allWords) {
    const k = dictIds.indexOf(w.dictId)
    if (k < 0) continue
    w.variant = 'ABCDEFGH'[k]
    w.variants = first.map((id, i) => (i === k ? w.id : id))
  }
}

// ---- 課程以外詞條的例句（只掛在詞的頁面，不排進課）----
for (const [entryId, list] of Object.entries(rawAll.sent)) for (const r of list) {
  if (seen.has(r.clip) || !r.video_url || !r.translation || !r.gloss) continue
  seen.add(r.clip)
  sents.push({
    id: 'sen-' + r.clip.split('/').pop(), zh: r.translation.trim(), tokens: r.gloss.split(/[/／]/).filter((t) => t.trim()).map((t) => ({ t: strip(t), w: null, _raw: t })),
    videoUrl: 'https://twtsl.ccu.edu.tw' + r.video_url,
    dictUrl: `https://twtsl.ccu.edu.tw/TSL/word/${entryId}`, entry: raw[entryId]?.name ?? null,
    reviewed: false, lesson: '',
  })
}

// ---- 例句裡的詞名對到詞條 ----
// 課程的詞排在前面，同名時先取課程教的那一個
const byDictName = {}, byBase = {}
const numbered = {} // 名稱 → 清單上帶 _A、_B 的詞條
for (const w of allWords) {
  const n = w.dictName?.trim()
  if (n) byDictName[n] ??= w.id
  for (const k of new Set([n ? strip(n) : '', ...w.gloss.split('／')])) if (k) byBase[k] ??= w.id
}
// 別名（同一詞條的其他名稱）排在正式詞名後面
for (const w of allWords) {
  const names = [w.dictName, ...(rawAll.names?.[w.dictId] ?? [])].filter(Boolean).map((n) => n.trim())
  for (const n of names) {
    byDictName[n] ??= w.id
    byBase[strip(n)] ??= w.id
    if (n !== strip(n)) {
      const g = (numbered[strip(n)] ??= new Map())
      if (!g.has(w.dictId)) g.set(w.dictId, { id: w.id, name: n })
    }
  }
  const alias = [...new Set(names.map(strip))].filter((n) => n !== strip(w.dictName ?? '') && !w.gloss.split('／').includes(n))
  if (alias.length) w.alias = alias
}
// 併掉的寫法（九＝9）當別名：搜得到、詞卡上看得到
for (const [from, to] of Object.entries(skip)) {
  const w = allWords.find((x) => x.id === to)
  const g = words.find((x) => x.id === from).gloss
  if (!w.alias?.includes(g)) (w.alias ??= []).push(g)
}
const wordOf = Object.fromEntries(allWords.map((w) => [w.id, w]))
const match = (rawName, prev) => {
  const full = rawName.trim(), name = strip(full)
  // 詞序裡寫明哪一種比法（看_N）：就是那一個
  if (full !== name && byDictName[full]) return { w: prev && wordOf[prev].dictId === wordOf[byDictName[full]].dictId ? prev : byDictName[full] }
  let w = prev ?? byBase[name]
  // 「考試S」這種少打底線的寫法
  const typo = !w && /^(.*[^A-Za-z])([A-Z])$/.exec(name)
  if (typo && byDictName[`${typo[1]}_${typo[2]}`]) return { w: byDictName[`${typo[1]}_${typo[2]}`] }
  let base
  if (!w) {
    // 帶人稱的變化形（送我、問我）：對到原形，畫面要寫明
    const m = /^(.+?)(我|你|他|她|他們|自己)$/.exec(name)
    if (m && byBase[m[1]]) { base = m[1]; w = byBase[m[1]] }
  }
  if (!w) return { w: null }
  // 詞序沒寫是哪一個：同名（含別名）帶編號的詞條不只一個就全部列出來
  const same = [...(numbered[base ?? name]?.values() ?? [])].sort((a, b) => a.name.localeCompare(b.name))
  let alts = wordOf[w].variants
  if (same.length > 1) {
    alts = same.map((x) => (x.id === w || wordOf[w].dictId === wordOf[x.id].dictId ? w : x.id))
    if (!alts.includes(w)) alts.unshift(w)
  }
  return { w, ...(alts ? { alts } : {}), ...(base ? { base } : {}) }
}
for (const x of sents) x.tokens = x.tokens.map((k) => ({ t: k.t, ...match(k._raw ?? k.t, k.w) }))

// ---- 入門與文法文章（來自專案的知識文章，只讀；每段都有出處，全部未審）----
const kdir = path.join(root, 'src/content/knowledge')
const zhKey = (z) => z.replace(/[。？！，、\s?!,.]/g, '')
const sentByZh = Object.fromEntries(sents.map((x) => [zhKey(x.zh), x.id]))
// 主站自己的提示（還沒做的功能）不搬
const SKIP = ['本站目前沒有收錄', '單元會補']
const article = (id, title, only) => {
  const d = rd(path.join(kdir, id + '.json'))
  const sections = d.sections.filter((x) => (!only || only.includes(x.heading)) && !x.paragraphs.some((p) => p.includes('3D'))).map((x) => {
    const ex = x.paragraphs.filter((p) => p.startsWith('看示範句：')).flatMap((p) => p.slice(5).split(/(?<=[。？！])/)).map((z) => sentByZh[zhKey(z)]).filter(Boolean)
    const src = [x.source].flat().filter((u) => typeof u === 'string' && u.startsWith('http'))
    return { heading: x.heading, paragraphs: x.paragraphs.filter((p) => !p.startsWith('看示範句：') && !SKIP.some((k) => p.includes(k))), examples: [...new Set(ex)], source: src, sourceLabel: x.sourceLabel ?? null }
  }).filter((x) => x.paragraphs.length || x.examples.length)
  return { id, title: title ?? d.title, summary: d.summary, sections, reviewed: false }
}
// [文章, 放在哪個單元的最後一課後面（0＝最前面）, 類別, 標題]
const READS = [
  ['natural-vs-signed', 0, '入門', '手語是什麼'], ['grammar-features', 0, '入門', '看手語要看哪五樣'], ['deaf-etiquette', 0, '入門', '怎麼跟聾人互動'],
  ['grammar-basic', '人和招呼', '文法', null], ['grammar-question-space', '方向和地方', '文法', null], ['grammar-compare', '方向和地方', '文法', null],
  ['grammar-degree-negation', '心情和能力', '文法', null], ['grammar-modality', '心情和能力', '文法', null], ['grammar-tense', '以前和以後', '文法', null],
  ['grammar-cause-condition', '問答', '文法', null], ['grammar-suggest-order', '吃喝和購物', '文法', null], ['grammar-cohesion', '方向和地方', '文法', null],
  ['grammar-change', '心情和能力', '文法', null], ['grammar-aspect', '以前和以後', '文法', null],
]
const articles = READS.map(([id, , , title]) => article(id, title))
// 延伸閱讀：不排進課程。[文章, 標題, 只收哪幾段]（法規與翻譯員考試的內容不放）
const MORE = [
  ['tsl-origin', '台灣手語的由來'], ['tsl-regional', '南北差異'], ['tsl-status', '手語詞彙的由來和新詞', ['詞彙的由來', '新詞研發']],
  ['deaf-identity', '聾人、聽障、聽人'], ['deaf-life', '聾人的生活與媒體'], ['deaf-arts', '聾人文學、藝術與聾價值'], ['deaf-orgs', '聾人團體'], ['sign-day', '國際手語日與聽障奧運'],
]
const more = MORE.map(([id, title, only]) => ({ ...article(id, title, only), extended: true }))
const lastOfChapter = (c) => out.reduce((at, l, i) => (l.kind === 'lesson' && l.chapter === c ? i : at), -1)
const lastOfLevel = (lv) => out.reduce((at, l, i) => (l.level === lv ? i : at), -1)
// 先算好每個要插進去的項目排在哪一個項目後面，再一次插入（小考緊跟在課後面的話，排在小考後面）
const inserts = []
const after = (i) => (out[i + 1]?.kind === 'review' ? i + 1 : i)
READS.forEach(([id, u, tag], k) => {
  const a = articles[k]
  const at = u === 0 ? -1 : after(lastOfChapter(u))
  inserts.push({ at, ord: k, item: { id: 'A-' + id, no: at < 0 ? 0 : out[at].no, kind: 'read', title: `${tag}：${a.title}`, theme: a.summary, stage: null, words: [], review: [], why: '', avgDifficulty: null, level: null, article: id } })
})
for (const lv of ['A1', 'A2']) {
  const at = after(lastOfLevel(lv))
  inserts.push({ at, ord: 99, item: { id: 'M-' + lv, no: out[at].no, kind: 'mock', title: `${lv} 模擬考`, theme: '照能力認證 A 等的題型：看影片選答案，加自己比比看', stage: null, words: [], review: [], why: '', avgDifficulty: null, level: lv } })
}
const final = []
const put = (at) => inserts.filter((x) => x.at === at).sort((a, b) => a.ord - b.ord).forEach((x) => final.push(x.item))
put(-1)
out.forEach((l, i) => { final.push(l); put(i) })

const inLesson = new Set(out.filter((l) => l.kind === 'lesson').flatMap((l) => l.words))
const lost = usedWords.filter((w) => !inLesson.has(w.id) && w.unit !== EXTRA_UNIT)
fs.writeFileSync(path.join(data, 'words.json'), JSON.stringify(allWords, (k, v) => (k.startsWith('_') ? undefined : v)))
fs.writeFileSync(path.join(data, 'lessons.json'), JSON.stringify(final, null, 1))
fs.writeFileSync(path.join(data, 'sentences.json'), JSON.stringify(sents))
fs.writeFileSync(path.join(data, 'articles.json'), JSON.stringify([...articles, ...more], null, 1))
const sizes = out.filter((l) => l.kind === 'lesson').map((l) => l.words.length)
console.log('詞', words.length, '課', sizes.length, '階段複習', out.length - sizes.length, '每課詞數', Math.min(...sizes), '~', Math.max(...sizes), '未入課', lost.length)
console.log('缺資料', words.filter((w) => w.missing.length).length, '缺手形碼', words.filter((w) => w.difficulty.missingCode).length)
const withS = regsByNo.filter((l) => l.sentences.length)
const lv = (x) => regsByNo.filter((l) => l.level === x)
console.log('句子', sents.length, '有句子的課', withS.length, '補充詞', placed.size, '詞名對不到詞條的', sents.flatMap((x) => x.tokens).filter((k) => !k.w).length)
for (const x of ['A1', 'A2']) console.log(x, '第', lv(x)[0].no, '到', lv(x).at(-1).no, '課，句子', lv(x).reduce((a, l) => a + l.sentences.length, 0))
console.log('文章', articles.map((a) => `${a.title}(${a.sections.length}段,例句${a.sections.reduce((n, x) => n + x.examples.length, 0)})`).join('、'))
