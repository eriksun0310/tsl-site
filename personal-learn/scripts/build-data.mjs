// 把 ids.json（詞與辭典 id）＋ raw-entries.json（辭典詞條文字）整理成 words.json 與 lessons.json
// 用法：node scripts/build-data.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const data = path.resolve(here, '../data')
const root = path.resolve(here, '../..')
const rd = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const rows = rd(path.join(data, 'ids.json'))
const raw = rd(path.join(data, 'raw-entries.json'))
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
const words = rows.map((r) => {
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
})
// 同形或相近：同一辭典詞條（同義詞）、位置與手形碼完全相同
const byEntry = {}, byKey = {}
for (const w of words) {
  ;(byEntry[w.dictId] ??= []).push(w.id)
  if (w._key !== '[]') (byKey[w._key] ??= []).push(w.id)
}
for (const w of words) {
  w.similar.sameEntry = byEntry[w.dictId].filter((i) => i !== w.id)
  w.similar.sameCodes = (byKey[w._key] ?? []).filter((i) => i !== w.id && !w.similar.sameEntry.includes(i)).slice(0, 8)
  delete w._key
}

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
// 編號與複習
const out = []
let n = 0
const hardest = (l, k) => [...l.words].sort((a, b) => b.difficulty.score - a.difficulty.score).slice(0, k).map((w) => w.id)
const regs = []
for (const l of lessons) {
  n++
  const id = 'L' + String(n).padStart(3, '0')
  const review = []
  if (regs[n - 2]) review.push(...hardest(regs[n - 2], 3))
  if (regs[n - 4]) review.push(...hardest(regs[n - 4], 2))
  if (regs[n - 8]) review.push(...hardest(regs[n - 8], 1))
  const lesson = { id, no: n, kind: 'lesson', title: l.title, theme: l.theme, stage: l.stage, words: l.words.map((w) => w.id), review, why: '' }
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
  lesson.why = `${l.words.length} 個詞，由容易到難（難度先分級，同級照常用順序）。最前面的「${sorted[0].gloss}」${why(sorted[0])}；最後的「${sorted[sorted.length - 1].gloss}」${why(sorted[sorted.length - 1])}。平均難度 ${lesson.avgDifficulty}（${two} 個雙手、${face} 個在臉部）。主題是「${l.title}」，主題順序依推測的常用程度。`
  regs.push({ ...lesson, words: l.words })
  out.push(lesson)
  if (n % 5 === 0) {
    const picks = regs.slice(-5).flatMap((x) => hardest(x, 2))
    out.push({ id: 'R' + String(n / 5).padStart(2, '0'), no: n, kind: 'review', title: `階段複習：第 ${n - 4} 到 ${n} 課`, theme: '每課挑最難的 2 個詞再看一次', stage: lesson.stage, words: picks, review: [], why: '每 5 課一次，從這 5 課各挑最難的 2 個詞，間隔一段時間再看，幫助記憶。', avgDifficulty: null })
  }
}
const wordsById = Object.fromEntries(words.map((w) => [w.id, w]))
const inLesson = new Set(out.filter((l) => l.kind === 'lesson').flatMap((l) => l.words))
const lost = words.filter((w) => !inLesson.has(w.id))
fs.writeFileSync(path.join(data, 'words.json'), JSON.stringify(words, (k, v) => (k === '_ord' ? undefined : v), 1))
fs.writeFileSync(path.join(data, 'lessons.json'), JSON.stringify(out, null, 1))
const sizes = out.filter((l) => l.kind === 'lesson').map((l) => l.words.length)
console.log('詞', words.length, '課', sizes.length, '階段複習', out.length - sizes.length, '每課詞數', Math.min(...sizes), '~', Math.max(...sizes), '未入課', lost.length)
console.log('缺資料', words.filter((w) => w.missing.length).length, '缺手形碼', words.filter((w) => w.difficulty.missingCode).length)
