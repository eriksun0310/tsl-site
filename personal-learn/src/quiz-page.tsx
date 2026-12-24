import { useEffect, useState } from 'react'
import { lessons, lessonById, wordById } from './data'
import { mark, useProgress } from './store'
import { Icon, Video, SpeedButton } from './ui'
import { quizPool, buildQuiz, reshuffle, typedOk, type Question } from './quiz'

/** 一題的作答結果；note 是成績畫面上「你選成什麼」那一行 */
type Result = { id: string; ok: boolean; note: string }
type Answer = { ok: boolean; chosen?: string }
const RESULT_KEY = 'tsl-quiz-result', RETURN_KEY = 'tsl-quiz-return'

/** 階段複習在畫面上叫「小考」 */
export const quizTitle = (title: string) => title.replace('階段複習', '小考')

function loadResult(id: string): Result[] | null {
  try {
    if (sessionStorage.getItem(RETURN_KEY) !== id) return null
    const v = JSON.parse(sessionStorage.getItem(RESULT_KEY) ?? 'null')
    return v && v.lesson === id && Array.isArray(v.results) ? v.results : null
  } catch { return null }
}

export function QuizPage({ id }: { id: string }) {
  const l = lessonById[id]
  const st = useProgress()
  const make = () => buildQuiz(quizPool(lessons, id, wordById), wordById, new Set(Object.keys(st).filter((x) => st[x].status === 'practice')))
  // 從錯題的單詞頁按返回時，直接回到成績畫面，不重考
  const [saved] = useState(() => loadResult(id))
  const [phase, setPhase] = useState<'main' | 'retry' | 'done'>(saved ? 'done' : 'main')
  const [qs, setQs] = useState<Question[]>(() => (saved ? [] : make()))
  const [k, setK] = useState(0)
  const [results, setResults] = useState<Result[]>(saved ?? [])
  const [ans, setAns] = useState<Answer | null>(null)
  const [shown, setShown] = useState(false) // 自己比比看：已經按「看答案」
  const [typing, setTyping] = useState(false)
  const [text, setText] = useState('')
  const [rate, setRate] = useState(1)
  useEffect(() => { sessionStorage.removeItem(RETURN_KEY) }, [])
  if (!l) return <p>找不到這堂小考。<a href="#/lessons">回課程列表</a></p>

  const restart = () => { setQs(make()); setK(0); setResults([]); setAns(null); setShown(false); setText(''); setPhase('main'); window.scrollTo(0, 0) }
  const nxt = lessons[lessons.indexOf(l) + 1]

  if (phase === 'done') {
    const wrong = results.filter((r) => !r.ok)
    const go = nxt
      ? <a className={'btn big wide' + (wrong.length ? '' : ' primary')} href={`#/lesson/${nxt.id}`}>{nxt.kind === 'lesson' ? `繼續第 ${nxt.no} 課` : '下一課'}<Icon n="right" /></a>
      : <a className={'btn big wide' + (wrong.length ? '' : ' primary')} href="#/lessons">回課程列表</a>
    return (
      <>
        <h1 className="pagetitle">{quizTitle(l.title)}</h1>
        <div className="panel score"><div className="note">答對</div><div className="num">{results.length - wrong.length} / {results.length}</div></div>
        {wrong.length > 0 ? (
          <>
            <h2>答錯的 {wrong.length} 題（點一下看這個詞）</h2>
            <div className="list">
              {wrong.map((r) => (
                <a key={r.id} className="li wrongli" href={`#/word/${r.id}`} onClick={() => sessionStorage.setItem(RETURN_KEY, id)}>
                  <span className="g">{wordById[r.id].gloss}</span><span className="d">{r.note}</span><Icon n="right" />
                </a>
              ))}
            </div>
          </>
        ) : <p>全部答對。</p>}
        <div className="stack block">
          {wrong.length > 0 && <button className="btn primary big wide" onClick={restart}><Icon n="retry" />再考一次（重新抽 {results.length} 題）</button>}
          {go}
          {wrong.length === 0 && <button className="linkbtn" onClick={restart}>再考一次</button>}
        </div>
      </>
    )
  }

  const q = qs[k]
  const w = wordById[q.id]
  const total = qs.length
  const finish = (all: Result[]) => {
    sessionStorage.setItem(RESULT_KEY, JSON.stringify({ lesson: id, results: all }))
    setPhase('done'); window.scrollTo(0, 0)
  }
  const answer = (ok: boolean, note: string, chosen?: string) => {
    setAns({ ok, chosen })
    if (phase !== 'main') return // 再考一次錯的那一輪不算分、不改進度
    mark(q.id, ok)
    setResults((r) => [...r, { id: q.id, ok, note }])
  }
  const next = () => {
    setAns(null); setShown(false); setText('')
    if (k + 1 < total) { setK(k + 1); window.scrollTo(0, 0); return }
    if (phase === 'main') {
      const missed = new Set(results.filter((r) => !r.ok).map((r) => r.id))
      if (missed.size) { setQs(reshuffle(qs.filter((x) => missed.has(x.id)))); setK(0); setPhase('retry'); window.scrollTo(0, 0); return }
    }
    finish(results)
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
      <h1 className="pagetitle">{quizTitle(l.title)}</h1>
      <div className="block prog always">
        <div className="short">{phase === 'retry' ? `再考一次錯的　${k + 1} / ${total}` : `第 ${k + 1} 題，共 ${total} 題`}</div>
        <div className="bar"><i style={{ width: `${phase === 'retry' ? 100 : ((k + (ans ? 1 : 0)) / total) * 100}%` }} /></div>
      </div>
      <div className="panel card quizcard">
        {q.type === 'meaning' && (
          <>
            <Video w={w} autoKey={`${phase}${k}`} rate={rate} />
            <div className="row between"><b>這是什麼意思？</b><SpeedButton rate={rate} onChange={setRate} /></div>
            {verdict}
            {ans && !ans.ok && w.description && <div className="note">{w.description}</div>}
            {typing && !ans ? (
              <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; const ok = typedOk(text, w, wordById); answer(ok, `你打的：${text.trim()}`) }}>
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
                    onClick={() => answer(oid === q.id, `你選成：${wordById[oid].gloss}`, oid)}>{mark2(oid)}{wordById[oid].gloss}</button>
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
                    : <button className="btn" onClick={() => answer(oid === q.id, `你選成：${wordById[oid].gloss} 的影片`, oid)}>選 {'AB'[n]}</button>}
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
            ) : <div className="hole">先不看影片，自己把「{w.gloss}」比出來，比完再按下面的按鈕。</div>}
          </>
        )}
        <div className="answerbar">
          {ans ? <button className="btn primary big wide" onClick={next}>{k + 1 < total ? '下一題' : phase === 'main' && results.some((r) => !r.ok) ? '再考一次錯的' : '看成績'}<Icon n="right" /></button>
            : q.type === 'sign' && !shown ? <button className="btn primary big wide" onClick={() => setShown(true)}><Icon n="eye" />比好了，看答案</button>
            : q.type === 'sign' ? (
              <div className="opts">
                <button className="btn primary big" onClick={() => answer(true, '')}><Icon n="check" />比對了</button>
                <button className="btn big" onClick={() => answer(false, '自己比比看：比錯了')}><Icon n="x" />比錯了</button>
              </div>
            ) : null}
        </div>
      </div>
    </>
  )
}
