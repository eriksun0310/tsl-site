import { useEffect, useMemo, useRef, useState } from 'react'
import { lessons, lessonById, lessonOfWord, wordById, itemById, sentById, sentences, words, courseWords, sentencesOfWord, CATALOG_UNIT, topics, searchWords, resources, type Word } from './data'
import { useProgress, dueIds, postpone, resetAll, exportJson, importJson } from './store'
import { Quiz, quizTitle } from './quiz-page'
import { buildQuiz, sentenceQs } from './quiz'
import { SentenceView, SentenceStage, LinkList, readSet } from './learn'
import { Icon, WordCard } from './ui'

const href = (h: string) => { location.hash = h }
const regular = lessons.filter((l) => l.kind === 'lesson')
/** 第一個還有未標記詞的一般課；全部標記過就是 undefined */
const nextLesson = (st: ReturnType<typeof useProgress>) => regular.find((l) => [...l.words, ...(l.sentences ?? [])].some((id) => !st[id]))
// 匯入的進度可能含有不存在的詞，略過
const dueWords = (st: ReturnType<typeof useProgress>) => dueIds(st).filter((id) => wordById[id])
const dueSents = (st: ReturnType<typeof useProgress>) => dueIds(st).filter((id) => sentById[id])

export function Home() {
  const st = useProgress()
  const due = [...dueWords(st), ...dueSents(st)]
  const recs = Object.keys(st).filter((id) => wordById[id]?.unit < CATALOG_UNIT).map((id) => st[id])
  const known = recs.filter((r) => r.status === 'known').length
  const practice = recs.filter((r) => r.status === 'practice').length
  const lv = (x: string) => regular.filter((l) => l.level === x)
  const doneIn = (x: string) => lv(x).filter((l) => [...l.words, ...(l.sentences ?? [])].every((id) => st[id])).length
  const next = nextLesson(st) ?? regular[0]
  const fresh = Object.keys(st).length === 0
  return (
    <>
      <h1 className="pagetitle">手語個人練習</h1>
      <div className="narrow">
      <div className="panel today">
        <div className="note">今天要做的事</div>
        {due.length > 0 ? (
          <>
            <div className="todo">先複習 {due.length} 個到期的詞和句子</div>
            <a className="btn primary big" href="#/review"><Icon n="repeat" />開始複習</a>
            <div className="note">複習完再學第 {next.no} 課。</div>
          </>
        ) : (
          <>
            <div className="todo">{fresh ? '從第 1 課開始' : `學第 ${next.no} 課`}：{next.title}</div>
            <a className="btn primary big" href={`#/lesson/${next.id}`}><Icon n="book" />{fresh ? '開始第 1 課' : `繼續第 ${next.no} 課`}</a>
            <div className="note">{fresh
              ? `每課約 10 個詞，學完接著看用到這些詞的句子。會了按「已會」，還不熟按「再練」，之後會自動安排複習。`
              : '今天沒有要複習的詞。'}</div>
          </>
        )}
      </div>
      {!fresh && <p className="note center">已會 {known} 個（課程共 {courseWords.length} 個詞）・還要再練 {practice} 個</p>}
      <div className="panel goal">
        <div className="note">目標：能力認證 A 等</div>
        {(['A1', 'A2'] as const).map((x) => (
          <div key={x} className="row goalrow"><b>{x}</b><div className="bar"><i style={{ width: `${(doneIn(x) / lv(x).length) * 100}%` }} /></div><span className="note">{doneIn(x)} / {lv(x).length} 課</span></div>
        ))}
        {fresh && <a className="textlink" href={`#/lesson/${lessons[0].id}`}>第一次學手語？先看 3 篇入門<Icon n="right" /></a>}
        <a className="textlink" href="#/resources">考試怎麼考、表達題、延伸閱讀<Icon n="right" /></a>
      </div>
      </div>
    </>
  )
}

function LessonItem({ id, current }: { id: string; current?: boolean }) {
  const st = useProgress()
  const l = lessonById[id]
  // 小考每次重新抽題，沒有「做到哪」可言，只寫題數
  if (l.kind === 'review') return (<a className="item" href={`#/lesson/${l.id}`}><div className="t">{quizTitle(l.title)}</div><div className="note">隨機抽 10 題，加這幾課的句子</div></a>)
  if (l.kind === 'mock') return (<a className="item" href={`#/lesson/${l.id}`}><div className="t">{l.title}</div><div className="note">20 題，照能力認證的題型</div></a>)
  if (l.kind === 'read') return (<a className="item" href={`#/lesson/${l.id}`}><div className="t">{l.title}</div>{readSet().has(l.id) && <span className="chip"><Icon n="check" />看過了</span>}<div className="note">{l.theme}</div></a>)
  const ns = l.sentences?.length ?? 0
  const known = l.words.filter((w) => st[w]?.status === 'known').length
  const marked = l.words.some((w) => st[w])
  const allDone = known === l.words.length && (l.sentences ?? []).every((x) => st[x])
  return (
    <a className={'item' + (current ? ' current' : '')} href={`#/lesson/${l.id}`}>
      <div className="t">第 {l.no} 課　{l.title}</div>
      {allDone && <span className="chip"><Icon n="check" />完成</span>}
      {l.level && <span className="chip">{l.level}</span>}
      <div className="note">{l.chapter && `${l.chapter}・`}{marked ? `已會 ${known}／${l.words.length}` : `${l.words.length} 個詞`}{ns > 0 && `・${ns} 句`}</div>
      {marked && <div className="bar"><i style={{ width: `${(known / l.words.length) * 100}%` }} /></div>}
      {/* 整張卡就是連結；這顆只是讓「現在該按哪裡」一眼看得出來 */}
      {current && <span className="btn primary go"><Icon n="book" />{marked ? '繼續這一課' : '開始這一課'}</span>}
    </a>
  )
}

const LessonGrid = ({ items, currentId }: { items: typeof lessons; currentId?: string }) => (
  <div className="grid">{items.map((l) => <LessonItem key={l.id} id={l.id} current={l.id === currentId} />)}</div>
)

function LessonFold({ label, items }: { label: string; items: typeof lessons }) {
  // 課數不含小考
  const n = items.filter((l) => l.kind === 'lesson').length
  return (
    <details className="fold">
      <summary>{n ? `${label} ${n} 課` : `${label} ${items.length} 篇入門文章`}</summary>
      <LessonGrid items={items} />
    </details>
  )
}

export function LessonList() {
  const st = useProgress()
  const next = nextLesson(st)
  // 從目前這課起直接顯示 9 個項目，前後的收起來
  // 還沒開始學的人從最前面的入門文章看起
  const from = next && Object.keys(st).length > 0 ? lessons.indexOf(next) : 0
  const before = lessons.slice(0, from)
  const shown = next ? lessons.slice(from, from + 12) : lessons
  const after = lessons.slice(from + shown.length)
  return (
    <>
      <h1 className="pagetitle">課程</h1>
      {!next && <p>每一課的詞都標記過了。</p>}
      {before.length > 0 && <LessonFold label="前面的" items={before} />}
      <LessonGrid items={shown} currentId={next?.id} />
      {after.length > 0 && <LessonFold label="後面的" items={after} />}
      <p><a className="textlink" href="#/resources">表達題練習、延伸閱讀<Icon n="right" /></a></p>
    </>
  )
}

export function LessonPage({ id }: { id: string }) {
  const l = lessonById[id]
  const st = useProgress()
  // 進來時從第一個還沒標記的詞開始（都標過就從頭）
  const [i, setI] = useState(() => Math.max(0, l ? l.words.findIndex((x) => !st[x]) : 0))
  const [done, setDone] = useState(false)
  const sents = l?.sentences ?? []
  // 詞都標過、句子還有沒比過的：直接從那一句開始
  const [stage, setStage] = useState<'words' | 'sents'>(() => (l && sents.some((x) => !st[x]) && l.words.every((x) => st[x]) ? 'sents' : 'words'))
  const [sentStart, setSentStart] = useState(() => Math.max(0, sents.findIndex((x) => !st[x])))
  const [pos, setPos] = useState('')
  const [scrollTick, setScrollTick] = useState(0)
  const [listOpen, setListOpen] = useState(false) // 手機：這一課的詞清單
  const cardRef = useRef<HTMLDivElement>(null)
  // 畫面更新完再捲到詞卡頂端（扣掉固定在上方的選單）
  useEffect(() => {
    if (!scrollTick || !cardRef.current) return
    const header = document.querySelector<HTMLElement>('.top')?.offsetHeight ?? 0
    window.scrollTo(0, cardRef.current.getBoundingClientRect().top + window.scrollY - header)
  }, [scrollTick])
  if (!l) return <p>找不到這一課。<a href="#/lessons">回課程列表</a></p>
  const w = wordById[l.words[i]]
  const idx = lessons.indexOf(l)
  const nxt = lessons[idx + 1]
  const two = l.words.filter((x) => wordById[x].hands === 'two').length
  // 同一課有同名的詞（比法 A、B 放在一起教）：名字後面標出是哪一種
  const label = (x: string) => {
    const word = wordById[x]
    return l.words.some((y) => y !== x && wordById[y].gloss === word.gloss) && word.variant ? `${word.gloss} ${word.variant}` : word.gloss
  }
  // 完成畫面的數字把句子也算進去
  const count = (s: 'known' | 'practice') => [...l.words, ...sents].filter((x) => st[x]?.status === s).length
  const marked = l.words.filter((x) => st[x]).length
  const go = (k: number) => { setI(k); setDone(false); setStage('words'); setListOpen(false) }
  const toSents = () => { setSentStart(0); setPos(''); setDone(false); setStage('sents'); setListOpen(false); setScrollTick((n) => n + 1) }
  const inSents = stage === 'sents' && !done
  const links = resources.byUnit[String(wordById[l.words[0]].unit)] ?? []
  const afterMark = () => {
    if (i < l.words.length - 1) setI(i + 1); else if (sents.length) { setSentStart(0); setPos(''); setStage('sents') } else setDone(true)
    setScrollTick((n) => n + 1)
  }
  // 最後一個詞的「下一個」：有句子就看句子，沒有就直接到下一課
  const last = i === l.words.length - 1
  const next = !last ? () => go(i + 1) : sents.length ? toSents : nxt ? () => { location.hash = `#/lesson/${nxt.id}`; window.scrollTo(0, 0) } : undefined
  const nextLabel = !last ? '下一個' : sents.length ? '看句子' : !nxt ? '下一個' : nxt.kind === 'lesson' ? '下一課' : nxt.kind === 'review' ? '小考' : nxt.kind === 'mock' ? '模擬考' : '看文章'
  return (
    <>
      <p className="note crumb"><a href="#/lessons">課程</a> / 第 {l.no} 課{l.chapter && `・${l.chapter}`}</p>
      <h1 className="pagetitle">{l.title}</h1>
      <div className="block prog">
        <div className="long">{done ? '這一課都看過了' : inSents ? (pos || `句子 ${sentStart + 1} / ${sents.length}`) : `第 ${i + 1} 個，共 ${l.words.length} 個・已標記 ${marked} 個`}</div>
        <div className="short" aria-hidden="true">{done ? `${l.words.length} / ${l.words.length}` : inSents ? (pos || `句子 ${sentStart + 1} / ${sents.length}`) : `${i + 1} / ${l.words.length}`}</div>
        <div className="bar" role="progressbar" aria-label="本課已標記的詞" aria-valuemin={0} aria-valuemax={l.words.length} aria-valuenow={marked}>
          <i style={{ width: `${(marked / l.words.length) * 100}%` }} />
        </div>
      </div>
      <p className="note crumb">{l.words.length} 個詞，其中 {l.words.length - two} 個單手、{two} 個雙手。{sents.length > 0 && `學完詞接著看 ${sents.length} 個句子。`}</p>
      <div className="tabs block desk" role="tablist">
        {l.words.map((id2, k) => {
          const s = st[id2]?.status
          const cur = !done && !inSents && k === i
          const gloss = label(id2)
          return (
            <button key={id2} role="tab" aria-selected={cur} aria-label={s ? `${gloss}，${s === 'known' ? '已會' : '再練'}` : gloss}
              className={'tab' + (cur ? ' cur' : '') + (s ? ` ${s}` : '')} onClick={() => go(k)}>
              {s === 'known' && <Icon n="check" />}{gloss}{s === 'practice' && <small>再練</small>}
            </button>
          )
        })}
        {sents.length > 0 && <button role="tab" aria-selected={inSents} className={'tab' + (inSents ? ' cur' : '')} onClick={toSents}>句子（{sents.length}）</button>}
      </div>
      <div ref={cardRef}>
        {inSents ? (
          <div className="quizcol"><SentenceStage key={sentStart} ids={sents} start={sentStart} onPos={setPos} onDone={() => { setDone(true); setScrollTick((n) => n + 1) }} /></div>
        ) : done ? (
          <div className="panel card">
            <h2>這課完成，已會 {count('known')} 個、再練 {count('practice')} 個</h2>
            <div className="row">
              {count('practice') > 0 && <a className="btn primary" href="#/review"><Icon n="repeat" />複習再練的 {count('practice')} 個</a>}
              {nxt
                ? <a className={'btn' + (count('practice') > 0 ? '' : ' primary')} href={`#/lesson/${nxt.id}`}>{nxt.kind === 'review' ? '小考' : nxt.kind === 'lesson' ? '下一課' : `下一步：${nxt.title}`}<Icon n="right" /></a>
                : <a className={'btn' + (count('practice') > 0 ? '' : ' primary')} href="#/lessons">回課程列表</a>}
              <button className={count('practice') > 0 ? 'linkbtn' : 'btn'} onClick={() => { go(0); setScrollTick((n) => n + 1) }}><Icon n="retry" />再看一次這課</button>
            </div>
            {links.length > 0 && (<><div className="note block">想多看一點：這個主題的教學影片（開新分頁）</div><LinkList items={links} /></>)}
          </div>
        ) : (
          <>
            <WordCard w={w} onMarked={afterMark} onTitle={() => setListOpen(true)} step={{ prev: i > 0 ? () => go(i - 1) : undefined, next, nextLabel }} />
            <div className="row between block stepnav">
              <button className="btn small" disabled={i === 0} onClick={() => go(i - 1)}><Icon n="left" />上一個</button>
              <button className="btn small" disabled={!next} onClick={next}>{nextLabel}<Icon n="right" /></button>
            </div>
          </>
        )}
      </div>
      {listOpen && (
        <div className="sheet-wrap mob" role="dialog" aria-label="這一課的詞">
          <button className="sheet-dim" aria-label="關閉" onClick={() => setListOpen(false)} />
          <div className="sheet">
            <div className="note">這一課的 {l.words.length} 個詞，點一個就跳過去</div>
            {l.words.map((id2, k) => {
              const s2 = st[id2]?.status
              return (
                <button key={id2} className={'sheet-li' + (!done && !inSents && k === i ? ' cur' : '')} onClick={() => go(k)}>
                  <span>{k + 1}　{label(id2)}</span>
                  <span className={s2 === 'known' ? 'status-known' : 'note'}>{!done && !inSents && k === i ? '現在' : s2 === 'known' ? '已會' : s2 === 'practice' ? '再練' : '還沒看'}</span>
                </button>
              )
            })}
            {sents.length > 0 && <button className={'sheet-li' + (inSents ? ' cur' : '')} onClick={toSents}><span>句子（{sents.length}）</span><span className="note">{inSents ? '現在' : sents.every((x) => st[x]) ? '比過了' : '還沒比'}</span></button>}
          </div>
        </div>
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
            <span className="g">{w.gloss}{w.variant && <small> 比法 {w.variant}</small>}{w.alias && <small>（{w.alias.join('、')}）</small>}</span>
            <span className="d">{w.description ?? '（辭典未提供說明）'}</span>
            <span className="chip st">{st[id] ? (st[id].status === 'known' ? '已會' : '再練') : '未學'}</span>
          </a>
        )
      })}
    </div>
  )
}

export function WordPage({ id }: { id: string }) {
  const w = wordById[id]
  const sn = sentById[id]
  const back0 = () => { if (history.length > 1) history.back(); else href('#/browse') }
  if (sn) return (<><p className="crumb"><button className="btn small" onClick={back0}><Icon n="left" />返回</button></p><div className="quizcol"><div className="panel card quizcard"><SentenceView s={sn} /></div></div></>)
  if (!w) return <p>找不到這個詞。</p>
  const back = () => { if (history.length > 1) history.back(); else href('#/browse') }
  return (<><p className="crumb"><button className="btn small" onClick={back}><Icon n="left" />返回</button></p><WordCard key={w.id} w={w} showLesson /><WordSentences key={'s' + w.id} w={w} /></>)
}

/** 這個詞的辭典例句，先列 8 句 */
function WordSentences({ w }: { w: Word }) {
  const [all, setAll] = useState(false)
  const list = sentencesOfWord(w)
  if (!list.length) return null
  return (
    <>
      <h2>辭典例句（{list.length}）</h2>
      <div className="list">{(all ? list : list.slice(0, 8)).map((s) => (<a key={s.id} className="li wrongli" href={`#/word/${s.id}`}><span className="d">{s.zh}</span><Icon n="right" /></a>))}</div>
      {!all && list.length > 8 && <button className="linkbtn" onClick={() => setAll(true)}>顯示全部 {list.length} 句</button>}
    </>
  )
}

function ChipGroup({ list, unit }: { list: typeof topics; unit: string }) {
  const [all, setAll] = useState(false)
  return (
    <div className="chips">
      {(all ? list : list.slice(0, 12)).map((t) => (<a key={t.unit} className="chip btn-like" href={`#/browse?topic=${t.unit}`}>{t.title}（{t.words.length}）</a>))}
      {!all && list.length > 12 && <button className="linkbtn" onClick={() => setAll(true)}>顯示全部{unit}（共 {list.length} 個）</button>}
    </div>
  )
}

function TopicChips() {
  const course = topics.filter((t) => t.unit < CATALOG_UNIT), rest = topics.filter((t) => t.unit >= CATALOG_UNIT)
  return (
    <>
      <ChipGroup list={course} unit="主題" />
      {rest.length > 0 && (
        <>
          <h2>課程以外的詞（照手形找，{words.length - courseWords.length} 個）</h2>
          <ChipGroup list={rest} unit="手形" />
        </>
      )}
    </>
  )
}

export function Browse({ q, topic }: { q: string; topic: number | null }) {
  const [text, setText] = useState(q)
  const term = text.trim()
  const res = useMemo(() => (term ? searchWords(term) : topic != null ? words.filter((w) => w.unit === topic) : []), [term, topic])
  // 邊打字邊找；網址跟著記下來，從單詞頁按返回時結果還在
  const type = (v: string) => {
    setText(v)
    history.replaceState(null, '', v.trim() ? `#/browse?q=${encodeURIComponent(v.trim())}` : '#/browse')
  }
  return (
    <>
      <h1 className="pagetitle">搜尋與主題</h1>
      <form className="row" role="search" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur() }}>
        <input className="search" type="search" enterKeyHint="search" value={text} onChange={(e) => type(e.target.value)} placeholder="輸入想查的詞" aria-label="搜尋詞、說明、手形或主題" />
      </form>
      {term && res.length === 0 ? (
        <>
          <p>找不到「{term}」。換個詞試試，或從主題找：</p>
          <TopicChips />
        </>
      ) : (term || topic != null) ? (
        <>
          <h2>{term ? `「${term}」找到 ${res.length} 個` : `${topics.find((t) => t.unit === topic)?.title}（${res.length}）`}</h2>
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
  const due = [...dueWords(st), ...dueSents(st)]
  // 只在進來時決定有沒有東西要複習：做完一輪後到期的詞變 0，仍要留在成績畫面
  const [had] = useState(() => due.length > 0 || sessionStorage.getItem('tsl-quiz-return') === 'review')
  if (!had) return (<><h1 className="pagetitle">今日複習</h1><p>今天沒有要複習的詞和句子。</p><a className="btn primary" href="#/lessons">去上課</a></>)
  // 干擾選項從學過的那幾課裡找
  const pool = [...new Set(Object.keys(st).flatMap((id) => lessonById[lessonOfWord[id]]?.words ?? (wordById[id] ? [id, ...words.filter((w) => w.unit === wordById[id].unit).slice(0, 10).map((w) => w.id)] : [])))].filter((id) => wordById[id]?.videoUrl)
  const next = nextLesson(st)
  // 句子題的其他選項：學到的那幾課的句子
  const upto = Math.max(0, ...Object.keys(st).map((id) => lessonById[lessonOfWord[id] ?? sentById[id]?.lesson]?.no ?? 0))
  const spool = sentences.filter((x) => lessonById[x.lesson].no <= upto).map((x) => x.id)
  return (
    <Quiz id="review" title="今日複習" pool={[...pool, ...spool]} wrongNote="答錯的明天會再出現。" onFinish={postpone}
      // 一輪最多 10 題（15 個詞），比較不熟的先考
      make={() => [...buildQuiz(pool, wordById, new Set(), Math.random, 10, dueWords(st).slice(0, 15)), ...sentenceQs(dueSents(st), spool, itemById)]}
      actions={(_wrong, _total, restart) => (due.length > 0
        ? <button className="btn primary big wide" onClick={restart}><Icon n="repeat" />繼續複習剩下的 {due.length} 個</button>
        : next
          ? <a className="btn primary big wide" href={`#/lesson/${next.id}`}><Icon n="book" />繼續第 {next.no} 課</a>
          : <a className="btn primary big wide" href="#/"><Icon n="home" />回首頁</a>)} />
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
