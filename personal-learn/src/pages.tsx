import { useEffect, useMemo, useRef, useState } from 'react'
import { lessons, lessonById, wordById, words, topics, searchWords } from './data'
import { useProgress, dueIds, answerReview, resetAll, exportJson, importJson } from './store'
import { Icon, WordCard, Video, AnswerButtons } from './ui'

const href = (h: string) => { location.hash = h }
const regular = lessons.filter((l) => l.kind === 'lesson')
/** 第一個還有未標記詞的一般課；全部標記過就是 undefined */
const nextLesson = (st: ReturnType<typeof useProgress>) => regular.find((l) => l.words.some((id) => !st[id]))
// 匯入的進度可能含有不存在的詞，略過
const dueWords = (st: ReturnType<typeof useProgress>) => dueIds(st).filter((id) => wordById[id])

export function Home() {
  const st = useProgress()
  const due = dueWords(st)
  const known = Object.values(st).filter((r) => r.status === 'known').length
  const practice = Object.values(st).filter((r) => r.status === 'practice').length
  const next = nextLesson(st) ?? regular[0]
  const fresh = Object.keys(st).length === 0
  return (
    <>
      <h1 className="pagetitle">手語個人練習</h1>
      <div className="panel today">
        <div className="note">今天要做的事</div>
        {due.length > 0 ? (
          <>
            <div className="todo">先複習 {due.length} 個到期的詞</div>
            <a className="btn primary big" href="#/review"><Icon n="repeat" />開始複習</a>
            <div className="note">複習完再學第 {next.no} 課。</div>
          </>
        ) : (
          <>
            <div className="todo">{fresh ? '從第 1 課開始' : `學第 ${next.no} 課`}：{next.title}</div>
            <a className="btn primary big" href={`#/lesson/${next.id}`}><Icon n="book" />{fresh ? '開始第 1 課' : `繼續第 ${next.no} 課`}</a>
            <div className="note">{fresh
              ? `每課約 10 個詞。看影片，會了按「已會」，還不熟按「再練」，之後會自動安排複習。`
              : '今天沒有要複習的詞。'}</div>
          </>
        )}
      </div>
      {!fresh && <p className="note">已會 {known} 個（共 {words.length} 個詞）・還要再練 {practice} 個</p>}
      <h2>{fresh ? '前幾課' : '接下來的課'}</h2>
      <div className="list">
        {regular.slice(Math.max(0, next.no - 1), next.no + 2).map((l) => (
          <a key={l.id} className="li" href={`#/lesson/${l.id}`}>
            <span className="g">第 {l.no} 課</span><span className="d">{l.title}</span>
            <span className="chip">{l.words.length} 個詞</span>
          </a>
        ))}
      </div>
      <p><a href="#/lessons">看全部 {regular.length} 課</a></p>
    </>
  )
}

function LessonItem({ id, current }: { id: string; current?: boolean }) {
  const st = useProgress()
  const l = lessonById[id]
  const known = l.words.filter((w) => st[w]?.status === 'known').length
  const marked = l.words.some((w) => st[w])
  return (
    <a className={'item' + (current ? ' current' : '')} href={`#/lesson/${l.id}`}>
      <div className="t">{l.kind === 'review' ? l.title : `第 ${l.no} 課　${l.title}`}</div>
      {current && <span className="chip">現在</span>}
      {known === l.words.length && <span className="chip"><Icon n="check" />完成</span>}
      <div className="note">{marked ? `已會 ${known}／${l.words.length}` : `${l.words.length} 個詞`}</div>
      <div className="bar"><i style={{ width: `${(known / l.words.length) * 100}%` }} /></div>
    </a>
  )
}

const LessonGrid = ({ items, currentId }: { items: typeof lessons; currentId?: string }) => (
  <div className="grid">{items.map((l) => <LessonItem key={l.id} id={l.id} current={l.id === currentId} />)}</div>
)

function LessonFold({ label, items }: { label: string; items: typeof lessons }) {
  // 課數不含階段複習
  const n = items.filter((l) => l.kind === 'lesson').length
  return (
    <details className="fold">
      <summary>{label} {n || items.length} 課</summary>
      <LessonGrid items={items} />
    </details>
  )
}

export function LessonList() {
  const st = useProgress()
  const next = nextLesson(st)
  const sizes = regular.map((l) => l.words.length)
  const every = lessons.find((l) => l.kind === 'review')?.no
  // 從目前這課起直接顯示 9 個項目，前後的收起來
  const from = next ? lessons.indexOf(next) : 0
  const before = lessons.slice(0, from)
  const shown = next ? lessons.slice(from, from + 9) : lessons
  const after = lessons.slice(from + shown.length)
  return (
    <>
      <h1 className="pagetitle">課程</h1>
      <p className="note">共 {regular.length} 課，每課 {Math.min(...sizes)} 到 {Math.max(...sizes)} 個詞；每 {every} 課有一次階段複習。</p>
      <div className="row block">
        {next ? (
          <>
            <span>你上到第 {next.no} 課：{next.title}</span>
            <a className="btn primary big" href={`#/lesson/${next.id}`}><Icon n="book" />繼續第 {next.no} 課</a>
          </>
        ) : <span>每一課的詞都標記過了。</span>}
      </div>
      {before.length > 0 && <LessonFold label="前面的" items={before} />}
      <LessonGrid items={shown} currentId={next?.id} />
      {after.length > 0 && <LessonFold label="後面的" items={after} />}
    </>
  )
}

export function LessonPage({ id }: { id: string }) {
  const l = lessonById[id]
  const st = useProgress()
  // 進來時從第一個還沒標記的詞開始（都標過就從頭）
  const [i, setI] = useState(() => Math.max(0, l ? l.words.findIndex((x) => !st[x]) : 0))
  const [done, setDone] = useState(false)
  const [scrollTick, setScrollTick] = useState(0)
  const cardRef = useRef<HTMLDivElement>(null)
  // 畫面更新完再捲到詞卡頂端（扣掉固定在上方的選單）
  useEffect(() => {
    if (!scrollTick || !cardRef.current) return
    const header = document.querySelector<HTMLElement>('.top')?.offsetHeight ?? 0
    window.scrollTo(0, cardRef.current.getBoundingClientRect().top + window.scrollY - header)
  }, [scrollTick])
  // 手機上詞的分頁是橫向捲動的一列：換詞時把目前這個捲到中間
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('.tab.cur'), box = el?.parentElement
    if (el && box) box.scrollLeft = el.offsetLeft - box.clientWidth / 2 + el.offsetWidth / 2
  }, [i])
  if (!l) return <p>找不到這一課。<a href="#/lessons">回課程列表</a></p>
  const w = wordById[l.words[i]]
  const idx = lessons.indexOf(l)
  const nxt = lessons[idx + 1]
  const two = l.words.filter((x) => wordById[x].hands === 'two').length
  const count = (s: 'known' | 'practice') => l.words.filter((x) => st[x]?.status === s).length
  const marked = l.words.filter((x) => st[x]).length
  const go = (k: number) => { setI(k); setDone(false) }
  const afterMark = () => {
    if (i === l.words.length - 1) setDone(true); else setI(i + 1)
    setScrollTick((n) => n + 1)
  }
  return (
    <>
      <p className="note crumb"><a href="#/lessons">課程</a> / {l.kind === 'review' ? '階段複習' : `第 ${l.no} 課`}</p>
      <h1 className="pagetitle">{l.title}</h1>
      <div className="block prog">
        <div className="long">{done ? `${l.words.length} 個都看過了` : `第 ${i + 1} 個，共 ${l.words.length} 個・已標記 ${marked} 個`}</div>
        <div className="short" aria-hidden="true">{done ? l.words.length : i + 1} / {l.words.length}</div>
        <div className="bar" role="progressbar" aria-label="本課已標記的詞" aria-valuemin={0} aria-valuemax={l.words.length} aria-valuenow={marked}>
          <i style={{ width: `${(marked / l.words.length) * 100}%` }} />
        </div>
      </div>
      <p className="note crumb">{l.kind === 'review' ? '這幾課裡比較難的詞，再看一次。' : `${l.words.length} 個詞，其中 ${l.words.length - two} 個單手、${two} 個雙手。`}</p>
      <div className="tabs block" role="tablist">
        {l.words.map((id2, k) => {
          const s = st[id2]?.status
          const cur = !done && k === i
          const gloss = wordById[id2].gloss
          return (
            <button key={id2} role="tab" aria-selected={cur} aria-label={s ? `${gloss}，${s === 'known' ? '已會' : '再練'}` : gloss}
              className={'tab' + (cur ? ' cur' : '') + (s ? ` ${s}` : '')} onClick={() => go(k)}>
              {s === 'known' && <Icon n="check" />}{gloss}{s === 'practice' && <small>再練</small>}
            </button>
          )
        })}
      </div>
      <div ref={cardRef}>
        {done ? (
          <div className="panel card">
            <h2>這課完成，已會 {count('known')} 個、再練 {count('practice')} 個</h2>
            <div className="row">
              {count('practice') > 0 && <a className="btn primary" href="#/review"><Icon n="repeat" />複習再練的 {count('practice')} 個</a>}
              {nxt
                ? <a className={'btn' + (count('practice') > 0 ? '' : ' primary')} href={`#/lesson/${nxt.id}`}>下一課<Icon n="right" /></a>
                : <a className={'btn' + (count('practice') > 0 ? '' : ' primary')} href="#/lessons">回課程列表</a>}
              <button className={count('practice') > 0 ? 'linkbtn' : 'btn'} onClick={() => { go(0); setScrollTick((n) => n + 1) }}><Icon n="retry" />再看一次這課</button>
            </div>
          </div>
        ) : (
          <>
            <WordCard w={w} onMarked={afterMark} step={{ prev: i > 0 ? () => go(i - 1) : undefined, next: i < l.words.length - 1 ? () => go(i + 1) : undefined }} />
            <div className="row between block stepnav">
              <button className="btn small" disabled={i === 0} onClick={() => go(i - 1)}><Icon n="left" />上一個</button>
              <button className="btn small" disabled={i === l.words.length - 1} onClick={() => go(i + 1)}>下一個<Icon n="right" /></button>
            </div>
          </>
        )}
      </div>
      {l.review.length > 0 && (
        <>
          <h2>本課複習：前面學過的詞</h2>
          <p className="note">從前 1、3、7 課挑最難的詞，再看一眼。</p>
          <WordList ids={l.review} />
        </>
      )}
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
  const back = () => { if (history.length > 1) history.back(); else href('#/browse') }
  return (<><p className="crumb"><button className="btn small" onClick={back}><Icon n="left" />返回</button></p><WordCard w={w} showLesson /></>)
}

function TopicChips() {
  const [all, setAll] = useState(false)
  return (
    <div className="chips">
      {(all ? topics : topics.slice(0, 12)).map((t) => (<a key={t.unit} className="chip btn-like" href={`#/browse?topic=${t.unit}`}>{t.title}（{t.words.length}）</a>))}
      {!all && topics.length > 12 && <button className="linkbtn" onClick={() => setAll(true)}>顯示全部主題（共 {topics.length} 個）</button>}
    </div>
  )
}

export function Browse({ q, topic }: { q: string; topic: number | null }) {
  const [text, setText] = useState(q)
  const res = useMemo(() => (q ? searchWords(q) : topic != null ? words.filter((w) => w.unit === topic) : []), [q, topic])
  return (
    <>
      <h1 className="pagetitle">搜尋與主題</h1>
      <p className="note">想查某個詞怎麼比，在這裡找。</p>
      <form className="row" onSubmit={(e) => { e.preventDefault(); href(`#/browse?q=${encodeURIComponent(text)}`) }}>
        <input className="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="搜尋詞、說明、手形（例：一b）、主題" aria-label="搜尋" />
        <button className="btn primary" type="submit"><Icon n="search" />搜尋</button>
      </form>
      {q && res.length === 0 ? (
        <>
          <p>找不到「{q}」。換個詞試試，或從主題找：</p>
          <TopicChips />
        </>
      ) : (q || topic != null) ? (
        <>
          <h2>{q ? `「${q}」找到 ${res.length} 個` : `${topics.find((t) => t.unit === topic)?.title}（${res.length}）`}</h2>
          <WordList ids={res.map((w) => w.id)} />
        </>
      ) : (
        <>
          <h2>依主題瀏覽</h2>
          <TopicChips />
        </>
      )}
    </>
  )
}

export function Review() {
  const st = useProgress()
  const [queue, setQueue] = useState(() => dueWords(st))
  const [k, setK] = useState(0)
  const [show, setShow] = useState(false)
  if (!queue.length) return (<><h1 className="pagetitle">今日複習</h1><p>今天沒有要複習的詞。</p><a className="btn primary" href="#/lessons">去上課</a></>)
  if (k >= queue.length) {
    const ids = [...new Set(queue)]
    const known = ids.filter((x) => st[x]?.status === 'known').length
    const next = nextLesson(st)
    return (
      <>
        <h1>今日複習完成</h1>
        {/* 佇列多出來的長度就是按過「再練」的詞數，它們都排在明天 */}
        <p>共 {ids.length} 個詞，已會 {known} 個；明天會再看到 {queue.length - ids.length} 個</p>
        {next
          ? <a className="btn primary" href={`#/lesson/${next.id}`}><Icon n="book" />繼續第 {next.no} 課</a>
          : <a className="btn primary" href="#/"><Icon n="home" />回首頁</a>}
      </>
    )
  }
  const w = wordById[queue[k]]
  const next = (ok: boolean) => { setQueue(answerReview(queue, k, ok)); setShow(false); setK(k + 1) }
  return (
    <>
      <h1 className="pagetitle">今日複習</h1>
      <p className="note">{k + 1} / {queue.length}。先看影片想一想是什麼意思，再按顯示答案。</p>
      <div className="panel card split quiz">
        <div className="media"><Video w={w} autoKey={String(k)} /></div>
        <div className="side">
          <div className="answer" aria-live="polite">
            {show
              ? <><div className="gloss">{w.gloss}</div>{w.description && <div>{w.description}</div>}</>
              : <div className="note">這個詞是什麼意思？</div>}
          </div>
          {show ? (
            <AnswerButtons onAnswer={next} practiceNote="這一輪最後再出現一次" />
          ) : (
            <div><button className="btn primary" onClick={() => setShow(true)}><Icon n="eye" />顯示答案</button></div>
          )}
        </div>
      </div>
    </>
  )
}

export function Settings() {
  const count = Object.keys(useProgress()).filter((id) => wordById[id]).length
  const [msg, setMsg] = useState('')
  const [importing, setImporting] = useState(false)
  const [text, setText] = useState('')
  const [manual, setManual] = useState('') // 複製失敗時給使用者手動複製的內容
  const copy = async () => {
    try { await navigator.clipboard.writeText(exportJson()); setManual(''); setMsg('已複製') }
    catch { setManual(exportJson()); setMsg('複製失敗，請手動全選複製') }
  }
  const close = () => { setImporting(false); setText('') }
  const restore = () => {
    if (!confirm('匯入會蓋掉目前的進度，要繼續嗎？')) return
    try { importJson(text); close(); setManual(''); setMsg('已匯入') } catch { setMsg('這不是備份內容，沒有匯入') }
  }
  const clear = () => { if (confirm('要清除全部進度嗎？')) { resetAll(); setManual(''); setMsg('已清除') } }
  return (
    <>
      <h1 className="pagetitle">備份與重設</h1>
      <p className="note">進度只存在這台裝置的這個瀏覽器。換瀏覽器或清除瀏覽器資料前，先複製備份。</p>
      <p>目前記了 {count} 個詞的進度。</p>
      <div className="row block">
        <button className="btn primary" onClick={copy}><Icon n="copy" />複製備份</button>
        <button className="btn" aria-expanded={importing} onClick={() => setImporting(true)}>匯入</button>
        <button className="linkbtn" onClick={clear}>清除全部進度</button>
        <span className="note" role="status">{msg}</span>
      </div>
      {manual && <textarea className="search backup" readOnly value={manual} onFocus={(e) => e.currentTarget.select()} aria-label="備份內容" />}
      {importing && (
        <>
          <textarea className="search backup" value={text} onChange={(e) => setText(e.target.value)} placeholder="把之前複製的備份貼在這裡" aria-label="要匯入的備份" />
          <div className="row block">
            <button className="btn" onClick={restore}>確定匯入</button>
            <button className="linkbtn" onClick={() => { close(); setMsg('') }}>取消</button>
          </div>
        </>
      )}
    </>
  )
}
