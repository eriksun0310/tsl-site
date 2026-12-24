import { useEffect, useMemo, useState } from 'react'
import { lessons, lessonById, wordById, words, topics, searchWords, stageName, difficultyLabel, type Word } from './data'
import { useProgress, dueIds, mark, today, resetAll, exportJson, importJson } from './store'
import { Icon, WordCard, Video, Details } from './ui'

const href = (h: string) => { location.hash = h }

export function Home() {
  const st = useProgress()
  const due = dueIds(st)
  const known = Object.values(st).filter((r) => r.status === 'known').length
  const practice = Object.values(st).filter((r) => r.status === 'practice').length
  const regular = lessons.filter((l) => l.kind === 'lesson')
  const next = regular.find((l) => l.words.some((id) => !st[id])) ?? regular[0]
  return (
    <>
      <h1>手語個人練習</h1>
      <p className="note">僅供個人學習，不公開、不散布辭典影片。影片直接從台灣手語線上辭典播放。</p>
      <div className="stats">
        <div className="stat"><b>{due.length}</b>今天要複習</div>
        <div className="stat"><b>{known}</b>已會（共 {words.length} 個詞）</div>
        <div className="stat"><b>{practice}</b>再練</div>
      </div>
      <div className="row">
        {due.length > 0
          ? <a className="btn primary" href="#/review"><Icon n="repeat" />開始今日複習（{due.length}）</a>
          : <a className="btn primary" href={`#/lesson/${next.id}`}><Icon n="book" />繼續第 {next.no} 課：{next.title}</a>}
      </div>
      {due.length === 0 && <p className="note">今天沒有要複習的詞。學完新詞並標記後，會依間隔自動排進複習。</p>}
      <h2>最近的課</h2>
      <div className="grid">
        {regular.slice(Math.max(0, next.no - 2), next.no + 2).map((l) => <LessonItem key={l.id} id={l.id} />)}
      </div>
      <p><a href="#/lessons">看全部 {regular.length} 課</a></p>
    </>
  )
}

function LessonItem({ id }: { id: string }) {
  const st = useProgress()
  const l = lessonById[id]
  const known = l.words.filter((w) => st[w]?.status === 'known').length
  return (
    <a className="item" href={`#/lesson/${l.id}`}>
      <div className="t">{l.kind === 'review' ? l.title : `第 ${l.no} 課　${l.title}`}</div>
      <div className="note">{l.words.length} 個詞{l.avgDifficulty != null && `・${difficultyLabel(l.avgDifficulty)}`}・已會 {known}</div>
      <div className="bar"><i style={{ width: `${(known / l.words.length) * 100}%` }} /></div>
    </a>
  )
}

export function LessonList() {
  const groups: [string, typeof lessons][] = []
  for (const l of lessons) {
    const s = stageName[l.stage ?? ''] ?? '其他'
    const g = groups[groups.length - 1]
    if (g && g[0] === s) g[1].push(l); else groups.push([s, [l]])
  }
  return (
    <>
      <h1>課程</h1>
      <p className="note">共 {lessons.filter((l) => l.kind === 'lesson').length} 課，每課 8 到 12 個詞；每 5 課有一次階段複習。順序是推測的常用程度，再依難度由易到難，說明見 README。</p>
      {groups.map(([s, ls], i) => (
        <section key={i}>
          <h2>{s}</h2>
          <div className="grid">{ls.map((l) => <LessonItem key={l.id} id={l.id} />)}</div>
        </section>
      ))}
    </>
  )
}

export function LessonPage({ id }: { id: string }) {
  const l = lessonById[id]
  const st = useProgress()
  const [i, setI] = useState(0)
  useEffect(() => setI(0), [id])
  if (!l) return <p>找不到這一課。<a href="#/lessons">回課程列表</a></p>
  const w = wordById[l.words[i]]
  const idx = lessons.indexOf(l)
  const prev = lessons[idx - 1], nxt = lessons[idx + 1]
  return (
    <>
      <p className="note"><a href="#/lessons">課程</a> / {l.kind === 'review' ? '階段複習' : `第 ${l.no} 課`}</p>
      <h1>{l.title}</h1>
      <p className="note">{l.why}</p>
      <div className="tabs" role="tablist" style={{ margin: '12px 0' }}>
        {l.words.map((id2, k) => (
          <button key={id2} role="tab" aria-selected={k === i} className={'tab' + (k === i ? ' cur' : '') + (st[id2]?.status === 'known' ? ' known' : st[id2] ? ' practice' : '')} onClick={() => setI(k)}>{wordById[id2].gloss}</button>
        ))}
      </div>
      <WordCard w={w} />
      <div className="row" style={{ marginTop: 12, justifyContent: 'space-between' }}>
        <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}><Icon n="left" />上一個</button>
        <span className="note">{i + 1} / {l.words.length}</span>
        <button className="btn" disabled={i === l.words.length - 1} onClick={() => setI(i + 1)}>下一個<Icon n="right" /></button>
      </div>
      {l.review.length > 0 && (
        <>
          <h2>本課複習：前面學過的詞</h2>
          <p className="note">從前 1、3、7 課挑最難的詞，再看一眼。</p>
          <WordList ids={l.review} />
        </>
      )}
      <div className="row" style={{ marginTop: 24, justifyContent: 'space-between' }}>
        {prev ? <a className="btn" href={`#/lesson/${prev.id}`}><Icon n="left" />上一課</a> : <span />}
        {nxt && <a className="btn" href={`#/lesson/${nxt.id}`}>下一課<Icon n="right" /></a>}
      </div>
    </>
  )
}

export function WordList({ ids }: { ids: string[] }) {
  const st = useProgress()
  return (
    <div className="list">
      {ids.map((id) => {
        const w = wordById[id]
        return (
          <a key={id} className="li" href={`#/word/${id}`}>
            <span className="g">{w.gloss}</span>
            <span className="d">{w.description ?? '（辭典未提供說明）'}</span>
            <span className="chip">{st[id] ? (st[id].status === 'known' ? '已會' : '再練') : '未學'}</span>
          </a>
        )
      })}
    </div>
  )
}

export function WordPage({ id }: { id: string }) {
  const w = wordById[id]
  if (!w) return <p>找不到這個詞。</p>
  return (<><p className="note"><a href="javascript:history.back()">返回</a></p><WordCard w={w} /></>)
}

export function Browse({ q, topic }: { q: string; topic: number | null }) {
  const [text, setText] = useState(q)
  useEffect(() => setText(q), [q])
  const res = useMemo(() => (q ? searchWords(q) : topic != null ? words.filter((w) => w.unit === topic) : []), [q, topic])
  return (
    <>
      <h1>搜尋與主題</h1>
      <form className="row" onSubmit={(e) => { e.preventDefault(); href(`#/browse?q=${encodeURIComponent(text)}`) }}>
        <input className="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="搜尋詞、說明、手形（例：一b）、主題" aria-label="搜尋" />
        <button className="btn primary" type="submit"><Icon n="search" />搜尋</button>
      </form>
      {(q || topic != null) ? (
        <>
          <h2>{q ? `「${q}」找到 ${res.length} 個` : `${topics.find((t) => t.unit === topic)?.title}（${res.length}）`}</h2>
          <WordList ids={res.map((w) => w.id)} />
        </>
      ) : (
        <>
          <h2>依主題瀏覽</h2>
          <div className="chips">
            {topics.map((t) => (<a key={t.unit} className="chip btn-like" href={`#/browse?topic=${t.unit}`}>{t.title}（{t.words.length}）</a>))}
          </div>
        </>
      )}
    </>
  )
}

export function Review() {
  const st = useProgress()
  const [queue] = useState(() => dueIds(st))
  const [k, setK] = useState(0)
  const [show, setShow] = useState(false)
  if (!queue.length) return (<><h1>今日複習</h1><p>今天沒有要複習的詞。</p><a className="btn primary" href="#/lessons">去上課</a></>)
  if (k >= queue.length) return (<><h1>今日複習完成</h1><p>共 {queue.length} 個詞。標「再練」的詞今天稍後或明天還會出現。</p><a className="btn primary" href="#/">回首頁</a></>)
  const w = wordById[queue[k]]
  const next = (ok: boolean) => { mark(w.id, ok); setShow(false); setK(k + 1) }
  return (
    <>
      <h1>今日複習</h1>
      <p className="note">{k + 1} / {queue.length}。先看影片想一想是什麼意思，再按顯示答案。</p>
      <div className="panel card">
        {show ? <><div className="gloss">{w.gloss}</div><Details w={w} /></> : <div className="note">這個詞是什麼意思？</div>}
        <Video w={w} autoKey={String(k)} />
        {show ? (
          <div className="row">
            <button className="btn primary" onClick={() => next(true)}><Icon n="check" />已會</button>
            <button className="btn" onClick={() => next(false)}><Icon n="retry" />再練</button>
          </div>
        ) : (
          <div><button className="btn primary" onClick={() => setShow(true)}><Icon n="eye" />顯示答案</button></div>
        )}
      </div>
    </>
  )
}

export function Settings() {
  const [msg, setMsg] = useState('')
  return (
    <>
      <h1>備份與重設</h1>
      <p className="note">進度只存在這個瀏覽器的 localStorage。換瀏覽器前可先複製備份。今天是 {today()}。</p>
      <textarea id="bk" className="search" style={{ width: '100%', minHeight: 120 }} defaultValue={exportJson()} aria-label="進度備份" />
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn primary" onClick={() => { try { importJson((document.getElementById('bk') as HTMLTextAreaElement).value); setMsg('已匯入') } catch { setMsg('格式不對') } }}>匯入上面的內容</button>
        <button className="btn" onClick={() => { if (confirm('要清除全部進度嗎？')) { resetAll(); setMsg('已清除') } }}>清除全部進度</button>
        <span className="note">{msg}</span>
      </div>
    </>
  )
}
