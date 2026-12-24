import { useEffect, useState } from 'react'
import type { Word } from './data'
import { lessons, lessonById, wordById } from './data'
import { mark, useProgress } from './store'
import { Icon, Video, SpeedButton } from './ui'
import { quizPool, buildQuiz, retryQuestions, typedOk, type Question } from './quiz'

/** 一個詞的作答結果；note 是成績畫面上「你選成什麼」那一行 */
type Result = { id: string; ok: boolean; note: string }
type Answer = { ok: boolean; chosen?: string }
const RESULT_KEY = 'tsl-quiz-result', RETURN_KEY = 'tsl-quiz-return'

/** 階段複習在畫面上叫「小考」 */
export const quizTitle = (title: string) => title.replace('階段複習', '小考')

type Saved = { score: number; total: number; wrong: Result[] }
function loadResult(id: string): Saved | null {
  try {
    if (sessionStorage.getItem(RETURN_KEY) !== id) return null
    const v = JSON.parse(sessionStorage.getItem(RESULT_KEY) ?? 'null')
    return v && v.lesson === id && Array.isArray(v.wrong) ? v : null
  } catch { return null }
}
const g = (id: string) => wordById[id].gloss

/** 配對：4 支影片配 4 個中文，全部配完才對答案 */
function MatchQ({ q, onDone }: { q: Question; onDone: (ok: boolean, rs: Result[]) => void }) {
  const [pairs, setPairs] = useState<Record<string, string>>({})
  const [sel, setSel] = useState<string | null>(q.ids[0])
  const [sent, setSent] = useState(false)
  const [zoom, setZoom] = useState<Word | null>(null)
  const full = q.ids.every((v) => pairs[v])
  const used = new Set(Object.values(pairs))
  const choose = (o: string) => {
    if (!sel) return
    const p = Object.fromEntries(Object.entries(pairs).filter(([, x]) => x !== o))
    p[sel] = o
    setPairs(p); setSel(q.ids.find((v) => !p[v]) ?? null)
  }
  const send = () => {
    const rs = q.ids.map((v) => ({ id: v, ok: pairs[v] === v, note: pairs[v] === v ? '' : `配對時配成「${g(pairs[v])}」` }))
    setSent(true); setSel(null); onDone(rs.every((r) => r.ok), rs)
  }
  const right = q.ids.filter((v) => pairs[v] === v).length
  return (
    <>
      {sent
        ? <div className={'verdict ' + (right === 4 ? 'good' : 'bad')} role="status"><Icon n={right === 4 ? 'check' : 'x'} />{right === 4 ? '4 個都配對了' : `配對了 ${right} 個，錯 ${4 - right} 個`}</div>
        : <b>把影片和意思配起來</b>}
      <div className="matchgrid">
        {q.ids.map((v, n) => (
          <button key={v} type="button" className={'vcard' + (sent ? (pairs[v] === v ? ' ok' : ' no') : sel === v ? ' sel' : '')}
            aria-label={`影片 ${n + 1}`} onClick={() => (sent || sel === v ? setZoom(wordById[v]) : setSel(v))}>
            <Video w={wordById[v]} autoKey="m" rate={1} plain />
            {sent
              ? <span><b><Icon n={pairs[v] === v ? 'check' : 'x'} />{g(v)}</b>{pairs[v] !== v && <span className="note">你配成：{g(pairs[v])}</span>}</span>
              : <span>{n + 1}　{pairs[v] ? <b>{g(pairs[v])}</b> : sel === v ? '選取中' : ''}</span>}
          </button>
        ))}
      </div>
      {!sent && (
        <>
          <div className="note">{sel ? `影片 ${q.ids.indexOf(sel) + 1} 是哪一個？再點一次影片可以放大。` : '想改就點那支影片重選。'}</div>
          <div className="opts">
            {q.options.map((o) => (<button key={o} type="button" className={'btn opt' + (used.has(o) ? ' dim' : '')} disabled={!sel} onClick={() => choose(o)}>{g(o)}</button>))}
          </div>
          <div className="answerbar"><button className="btn primary big wide" disabled={!full} onClick={send}>{full ? '送出' : '4 個都配好才能送出'}</button></div>
        </>
      )}
      {zoom && (
        <div className="zoom" role="dialog" aria-label="放大影片" onClick={() => setZoom(null)}>
          <Video w={zoom} autoKey="z" rate={1} plain />
          <button type="button" className="btn">關閉</button>
        </div>
      )}
    </>
  )
}

/** 連考：連續播 3 支、每支一次，全部播完才照順序作答 */
function SeqQ({ q, onDone }: { q: Question; onDone: (ok: boolean, rs: Result[]) => void }) {
  const [stage, setStage] = useState<'ready' | 'play' | 'answer' | 'sent'>('ready')
  const [i, setI] = useState(0)
  const [loaded, setLoaded] = useState<string[]>([])
  const [waited, setWaited] = useState(false) // 等太久就不等了，照樣可以開始
  const [slots, setSlots] = useState<(string | null)[]>([null, null, null])
  const [peeked, setPeeked] = useState(false)
  const [view, setView] = useState<number | null>(null)
  useEffect(() => { const t = setTimeout(() => setWaited(true), 6000); return () => clearTimeout(t) }, [])
  const ready = waited || q.ids.every((v) => loaded.includes(v))
  const got = (v: string) => setLoaded((l) => (l.includes(v) ? l : [...l, v]))
  const advance = () => setTimeout(() => { if (i < 2) setI(i + 1); else setStage('answer') }, 600)
  const full = slots.every(Boolean)
  const fill = (o: string) => { const n = slots.indexOf(null); if (n >= 0) setSlots(slots.map((x, m) => (m === n ? o : x))) }
  const send = () => {
    const rs = q.ids.map((v, n) => ({ id: v, ok: slots[n] === v, note: slots[n] === v ? '' : `連考時填成「${g(slots[n]!)}」` }))
    const bad = rs.findIndex((r) => !r.ok)
    setView(bad >= 0 ? bad : null); setStage('sent'); onDone(!peeked && bad < 0, rs)
  }
  const right = q.ids.filter((v, n) => slots[n] === v).length
  return (
    <>
      {(stage === 'ready' || stage === 'play') && (
        <div className="preload" aria-hidden="true">
          {q.ids.map((v) => (<video key={v} src={wordById[v].videoUrl ?? undefined} preload="auto" muted playsInline onCanPlayThrough={() => got(v)} onError={() => got(v)} />))}
        </div>
      )}
      {stage === 'ready' && (
        <>
          <b>連續看 3 支影片，看完再回答</b>
          <div className="dots" aria-hidden="true">{[1, 2, 3].map((n) => <span key={n}>{n}</span>)}</div>
          {/* 跟接下來的影片同一個框，整塊就是播放鍵 */}
          <button type="button" className="video poster" disabled={!ready} onClick={() => { setI(0); setStage('play') }}>
            {ready ? <><span className="playmark"><Icon n="play" /></span><b>開始播放</b><span>每支只播一次</span></> : <span>影片載入中</span>}
          </button>
        </>
      )}
      {stage === 'play' && (
        <>
          <div className="dots" role="status" aria-label={`第 ${i + 1} 支，共 3 支`}>{[0, 1, 2].map((n) => <span key={n} className={n === i ? 'on' : ''}>{n + 1}</span>)}</div>
          <div className="video"><video key={i} src={wordById[q.ids[i]].videoUrl ?? undefined} autoPlay muted playsInline onEnded={advance} onError={advance} /></div>
          <div className="note center">播放中，每支只播一次</div>
        </>
      )}
      {(stage === 'answer' || stage === 'sent') && (
        <>
          {stage === 'sent'
            ? <div className={'verdict ' + (right === 3 ? 'good' : 'bad')} role="status"><Icon n={right === 3 ? 'check' : 'x'} />{right === 3 ? '3 個都對了' : `對 ${right} 個，錯 ${3 - right} 個`}{peeked && '（看了第二次，這題不算分）'}</div>
            : <b>剛剛 3 支，照順序是什麼？</b>}
          <div className="slots">
            {q.ids.map((v, n) => (
              <div key={n} className="slot">
                <b>{n + 1}</b>
                {stage === 'sent'
                  ? <button type="button" className={'btn opt ' + (slots[n] === v ? 'ok' : 'no')} onClick={() => setView(n)}><Icon n={slots[n] === v ? 'check' : 'x'} />{g(v)}{slots[n] !== v && <span className="note">你填：{g(slots[n]!)}</span>}</button>
                  : slots[n]
                    ? <button type="button" className="btn opt sel" aria-label={`第 ${n + 1} 格：${g(slots[n]!)}，點一下清掉`} onClick={() => setSlots(slots.map((x, m) => (m === n ? null : x)))}>{g(slots[n]!)}</button>
                    : <div className="btn opt empty">{n === slots.indexOf(null) ? '點下面的詞填進來' : ''}</div>}
              </div>
            ))}
          </div>
          {stage === 'answer' && (
            <>
              <div className="opts">
                {q.options.map((o) => (<button key={o} type="button" className={'btn opt' + (slots.includes(o) ? ' dim' : '')} disabled={slots.includes(o) || full} onClick={() => fill(o)}>{g(o)}</button>))}
              </div>
              <button className="linkbtn center" onClick={() => { setPeeked(true); setI(0); setStage('play') }}>再看一次（這題算答錯）</button>
              <div className="answerbar"><button className="btn primary big wide" disabled={!full} onClick={send}>{full ? '送出' : '3 格都填才能送出'}</button></div>
            </>
          )}
          {stage === 'sent' && (view === null
            ? <div className="note center">點上面任何一格，可以再看那一支</div>
            : <><Video w={wordById[q.ids[view]]} autoKey={`s${view}`} rate={1} plain /><div className="note center">第 {view + 1} 支「{g(q.ids[view])}」，點別格可以換一支看</div></>)}
        </>
      )}
    </>
  )
}

/** 每 5 課後的小考 */
export function QuizPage({ id }: { id: string }) {
  const l = lessonById[id]
  const st = useProgress()
  if (!l) return <p>找不到這堂小考。<a href="#/lessons">回課程列表</a></p>
  const pool = quizPool(lessons, id, wordById)
  const nxt = lessons[lessons.indexOf(l) + 1]
  return (
    <Quiz id={id} title={quizTitle(l.title)} pool={pool}
      make={() => buildQuiz(pool, wordById, new Set(Object.keys(st).filter((x) => st[x].status === 'practice')))}
      actions={(wrong, total, restart) => {
        const cls = 'btn big wide' + (wrong ? '' : ' primary')
        return (
          <>
            {wrong > 0 && <button className="btn primary big wide" onClick={restart}><Icon n="retry" />再考一次（重新抽 {total} 題）</button>}
            {nxt
              ? <a className={cls} href={`#/lesson/${nxt.id}`}>{nxt.kind === 'lesson' ? `繼續第 ${nxt.no} 課` : '下一課'}<Icon n="right" /></a>
              : <a className={cls} href="#/lessons">回課程列表</a>}
            {wrong === 0 && <button className="linkbtn" onClick={restart}>再考一次</button>}
          </>
        )
      }} />
  )
}

type QuizProps = {
  id: string; title: string; pool: string[]; make: () => Question[]
  /** 成績畫面下方的按鈕：答錯幾個詞、這一輪幾題、重新出一輪 */
  actions: (wrong: number, total: number, restart: () => void) => React.ReactNode
  /** 成績畫面上答錯清單下面的一句說明 */
  wrongNote?: string
  /** 整輪結束時呼叫，ids 是這一輪考到的詞 */
  onFinish?: (ids: string[]) => void
}
/** 一輪考題：作答、答錯再考一次、成績畫面。小考和每日複習共用 */
export function Quiz({ id, title, pool, make, actions, wrongNote, onFinish }: QuizProps) {
  // 從錯題的單詞頁按返回時，直接回到成績畫面，不重考
  const [saved] = useState(() => loadResult(id))
  const [phase, setPhase] = useState<'main' | 'retry' | 'done'>(saved ? 'done' : 'main')
  const [qs, setQs] = useState<Question[]>(() => (saved ? [] : make()))
  const [k, setK] = useState(0)
  const [results, setResults] = useState<Result[]>(saved?.wrong ?? []) // 一個詞一筆
  const [score, setScore] = useState(saved?.score ?? 0) // 一題一分
  const [full, setFull] = useState(saved?.total ?? qs.length)
  const [answered, setAnswered] = useState(false)
  const [ans, setAns] = useState<Answer | null>(null)
  const [shown, setShown] = useState(false) // 自己比比看：已經按「看答案」
  const [typing, setTyping] = useState(false)
  const [text, setText] = useState('')
  const [rate, setRate] = useState(1)
  useEffect(() => { sessionStorage.removeItem(RETURN_KEY) }, [])

  const restart = () => { const n = make(); setQs(n); setFull(n.length); setScore(0); setAnswered(false); setK(0); setResults([]); setAns(null); setShown(false); setText(''); setPhase('main'); window.scrollTo(0, 0) }

  if (phase === 'done') {
    const wrong = results.filter((r) => !r.ok)
    return (
      <>
        <h1 className="pagetitle">{title}</h1>
        <div className="quizcol">
        <div className="panel score"><div className="note">答對</div><div className="num">{score} / {full}</div></div>
        {wrong.length > 0 ? (
          <>
            <h2>答錯的 {wrong.length} 個詞（點一下看這個詞）</h2>
            <div className="list">
              {wrong.map((r) => (
                <a key={r.id} className="li wrongli" href={`#/word/${r.id}`} onClick={() => sessionStorage.setItem(RETURN_KEY, id)}>
                  <span className="g">{wordById[r.id].gloss}</span><span className="d">{r.note}</span><Icon n="right" />
                </a>
              ))}
            </div>
            {wrongNote && <p className="note">{wrongNote}</p>}
          </>
        ) : <p>全部答對。</p>}
        <div className="stack block">{actions(wrong.length, full, restart)}</div>
        </div>
      </>
    )
  }

  const q = qs[k]
  const w = wordById[q.id]
  const total = qs.length
  const finish = () => {
    sessionStorage.setItem(RESULT_KEY, JSON.stringify({ lesson: id, score, total: full, wrong: results.filter((r) => !r.ok) }))
    onFinish?.([...new Set(results.map((r) => r.id))])
    setPhase('done'); window.scrollTo(0, 0)
  }
  /** 一題作答完：ok 是這一題有沒有得分，rs 是這一題裡每個詞的對錯 */
  const record = (ok: boolean, rs: Result[]) => {
    setAnswered(true)
    if (phase !== 'main') return // 再考一次錯的那一輪不算分、不改進度
    for (const r of rs) mark(r.id, r.ok)
    setResults((all) => [...all, ...rs])
    if (ok) setScore((n) => n + 1)
  }
  const answer = (ok: boolean, note: string, chosen?: string) => { setAns({ ok, chosen }); record(ok, [{ id: q.id, ok, note }]) }
  const next = () => {
    setAns(null); setShown(false); setText(''); setAnswered(false)
    if (k + 1 < total) { setK(k + 1); window.scrollTo(0, 0); return }
    if (phase === 'main') {
      const missed = new Set(results.filter((r) => !r.ok).map((r) => r.id))
      if (missed.size) { setQs(retryQuestions(qs, missed, pool, wordById)); setK(0); setPhase('retry'); window.scrollTo(0, 0); return }
    }
    finish()
  }
  const verdict = ans && (
    <div className={'verdict ' + (ans.ok ? 'good' : 'bad')} role="status">
      <Icon n={ans.ok ? 'check' : 'x'} />{ans.ok ? '答對了' : '答錯了'}{q.type !== 'pick' && `${ans.ok ? '：' : '，正確是：'}${w.gloss}`}
      {q.type === 'pick' && !ans.ok && `，「${w.gloss}」是另一支`}
    </div>
  )
  const optClass = (oid: string) => !ans ? '' : oid === q.id ? ' ok' : oid === ans.chosen ? ' no' : ' dim'
  const mark2 = (oid: string) => ans && (oid === q.id ? <Icon n="check" /> : oid === ans.chosen ? <Icon n="x" /> : null)

  return (
    <>
      <h1 className="pagetitle">{title}</h1>
      <div className="quizcol">
      <div className="block prog always">
        <div className="short">{phase === 'retry' ? `再考一次錯的　${k + 1} / ${total}` : `第 ${k + 1} 題，共 ${total} 題`}</div>
        <div className="bar"><i style={{ width: `${phase === 'retry' ? 100 : ((k + (answered ? 1 : 0)) / total) * 100}%` }} /></div>
      </div>
      <div className="panel card quizcard">
        {q.type === 'meaning' && (
          <>
            <Video w={w} autoKey={`${phase}${k}`} rate={rate} />
            <div className="row between"><b>這是什麼意思？</b><SpeedButton rate={rate} onChange={setRate} /></div>
            {verdict}
            {ans && !ans.ok && w.description && <div className="note">{w.description}</div>}
            {typing && !ans ? (
              <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; const ok = typedOk(text, w, wordById); answer(ok, `你打了「${text.trim()}」`) }}>
                <input className="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="輸入中文" aria-label="輸入這個手語的意思" autoComplete="off" />
                <div className="opts">
                  <button className="btn primary" type="submit" disabled={!text.trim()}>送出</button>
                  <button className="btn" type="button" onClick={() => answer(false, '不知道，看了答案')}>不知道，看答案</button>
                </div>
              </form>
            ) : (!typing || ans?.chosen) ? (
              <div className="opts">
                {q.options.map((oid) => (
                  <button key={oid} className={'btn opt' + optClass(oid)} disabled={!!ans}
                    onClick={() => answer(oid === q.id, `你選了「${wordById[oid].gloss}」`, oid)}>{mark2(oid)}{wordById[oid].gloss}</button>
                ))}
              </div>
            ) : null}
            {!ans && <button className="linkbtn center" onClick={() => setTyping(!typing)}>{typing ? '改回選項' : '改用打字回答'}</button>}
          </>
        )}
        {q.type === 'pick' && (
          <>
            <div className="quizq"><span className="note">哪一支影片是</span><b>{w.gloss}</b></div>
            {verdict}
            <div className="picks">
              {q.options.map((oid, n) => (
                <div key={oid} className={'vopt' + optClass(oid)}>
                  <Video w={wordById[oid]} autoKey={`${phase}${k}`} rate={rate} plain />
                  {ans
                    ? <div><b>{mark2(oid)}{oid === ans.chosen && oid !== q.id ? '你選的：' : ''}{wordById[oid].gloss}</b>{wordById[oid].description && <div className="note">{wordById[oid].description}</div>}</div>
                    : <button className="btn" onClick={() => answer(oid === q.id, `你選了「${wordById[oid].gloss}」的影片`, oid)}>選 {'AB'[n]}</button>}
                </div>
              ))}
            </div>
          </>
        )}
        {q.type === 'sign' && (
          <>
            <div className="quizq"><span className="note">自己比比看</span><b>{w.gloss}</b></div>
            {shown ? (
              <>
                <Video w={w} autoKey={`${phase}${k}`} rate={rate} />
                <div className="row between"><span className="note">{w.description}</span><SpeedButton rate={rate} onChange={setRate} /></div>
                {ans ? verdict : <b className="center">你剛剛比的跟影片一樣嗎？</b>}
              </>
            ) : (
              // 影片先蓋住：跟之後出現的影片同一個框，整塊就是「看答案」
              <button type="button" className="video poster" onClick={() => setShown(true)}>
                <span>先不看影片，自己比出來</span><span className="playmark"><Icon n="eye" /></span><b>比好了，看答案</b>
              </button>
            )}
          </>
        )}
        {q.type === 'match' && <MatchQ key={`${phase}${k}`} q={q} onDone={record} />}
        {q.type === 'seq' && <SeqQ key={`${phase}${k}`} q={q} onDone={record} />}
        {(answered || (q.type === 'sign' && shown)) && <div className="answerbar">
          {answered ? <button className="btn primary big wide" onClick={next}>{k + 1 < total ? '下一題' : phase === 'main' && results.some((r) => !r.ok) ? '再考一次錯的' : '看成績'}<Icon n="right" /></button>
            : q.type === 'sign' ? (
              <div className="opts">
                <button className="btn primary big" onClick={() => answer(true, '')}><Icon n="check" />比對了</button>
                <button className="btn big" onClick={() => answer(false, '自己比比看：比錯了')}><Icon n="x" />比錯了</button>
              </div>
            ) : null}
        </div>}
      </div>
      </div>
    </>
  )
}
