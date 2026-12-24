// 句子、文章、學習資源的畫面
import { useState } from 'react'
import { lessons, lessonById, wordById, itemById, sentById, articleById, resources, type Sentence, type Link } from './data'
import { mark, useProgress } from './store'
import { Icon, Video, SpeedButton } from './ui'

/** 一句辭典例句：整句影片、中文、辭典寫的詞序（點一個詞看它的影片）、出處。hide：先蓋住影片和詞序（自己比比看） */
export function SentenceView({ s, hide, onShow }: { s: Sentence; hide?: boolean; onShow?: () => void }) {
  const [rate, setRate] = useState(1)
  const [sel, setSel] = useState<number | null>(null)
  const w = sel === null ? null : wordById[s.tokens[sel].w ?? '']
  return (
    <>
      {hide ? (
        <button type="button" className="video poster" onClick={onShow}>
          <span>先不看影片，自己把這一句比出來</span><span className="playmark"><Icon n="eye" /></span><b>比好了，看答案</b>
        </button>
      ) : <Video w={itemById[s.id]} rate={rate} />}
      <div className="row between"><b className="sent">{s.zh}</b>{!hide && <SpeedButton rate={rate} onChange={setRate} />}</div>
      {!hide && (
        <>
          <div className="note">手語的順序（點一個詞看它的影片）</div>
          <div className="chips">
            {s.tokens.map((k, n) => (k.w
              ? <button key={n} type="button" className={'chip btn-like' + (sel === n ? ' on' : '')} aria-pressed={sel === n} onClick={() => setSel(sel === n ? null : n)}>{k.t}{k.w.startsWith('x-') && <small>新詞</small>}</button>
              : <span key={n} className="chip btn-like plain">{k.t}</span>))}
          </div>
          {w && (
            <div className="tokpanel">
              <Video w={w} autoKey={`t${sel}`} rate={rate} plain />
              <div><b>{w.gloss}</b><div className="note">{w.description}</div><a className="textlink" href={`#/word/${w.id}`}>打開這個詞<Icon n="right" /></a></div>
            </div>
          )}
          {s.tokens.some((k) => !k.w) && <div className="note">沒有底色的詞，辭典查不到單獨的詞條，只能看整句。</div>}
          <div className="note">出處：<a href={s.dictUrl} target="_blank" rel="noreferrer">台灣手語線上辭典{s.entry ? `「${s.entry.replace(/_[A-Za-z0-9]+$/, '')}」` : ''}的例句</a>　<span className="chip warn">未審</span></div>
        </>
      )}
    </>
  )
}

/** 一課裡的句子階段：先逐句看（n < 句數），再逐句自己比比看。全部做完呼叫 onDone */
export function SentenceStage({ ids, start, onDone, onPos }: { ids: string[]; start: number; onDone: () => void; onPos: (label: string) => void }) {
  const [j, setJ] = useState(start)
  const [shown, setShown] = useState(false)
  const sign = j >= ids.length
  const s = sentById[ids[j % ids.length]]
  const label = (n: number) => (n >= ids.length ? `自己比比看 ${n - ids.length + 1} / ${ids.length}` : `句子 ${n + 1} / ${ids.length}`)
  const go = (n: number) => { if (n >= ids.length * 2) { onDone(); return } setJ(n); setShown(false); onPos(label(n)); window.scrollTo(0, 0) }
  return (
    <div className="panel card quizcard">
      <div className="note">{sign ? '看中文，自己比出整句，再對答案' : '看老師比整句，再對照下面的順序'}</div>
      <SentenceView key={j} s={s} hide={sign && !shown} onShow={() => setShown(true)} />
      <div className="answerbar">
        {!sign ? <button className="btn primary big wide" onClick={() => go(j + 1)}>{j + 1 < ids.length ? '下一句' : '換我比比看'}<Icon n="right" /></button>
          : shown ? (
            <div className="opts">
              <button className="btn primary big" onClick={() => { mark(s.id, true); go(j + 1) }}><Icon n="check" />比對了</button>
              <button className="btn big" onClick={() => { mark(s.id, false); go(j + 1) }}><Icon n="retry" />還不熟</button>
            </div>
          ) : null}
      </div>
      {j > 0 && <button className="linkbtn center" onClick={() => go(j - 1)}>回上一步</button>}
    </div>
  )
}

const READ_KEY = 'tsl-personal-learn-read'
export const readSet = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(READ_KEY) ?? '[]')) } catch { return new Set() } }
const setRead = (id: string) => localStorage.setItem(READ_KEY, JSON.stringify([...readSet().add(id)]))

/** 入門或文法文章 */
export function ReadPage({ id }: { id: string }) {
  const l = lessonById[id]
  const a = l?.article ? articleById[l.article] : undefined
  useProgress()
  if (!l || !a) return <p>找不到這篇文章。<a href="#/lessons">回課程列表</a></p>
  const nxt = lessons[lessons.indexOf(l) + 1]
  return (
    <>
      <p className="note crumb"><a href="#/lessons">課程</a> / {l.title.split('：')[0]}</p>
      <h1 className="pagetitle">{a.title}</h1>
      <div className="quizcol stack">
        <p className="note">{a.summary}　<span className="chip warn">未審</span></p>
        {a.sections.map((x) => (
          <div key={x.heading} className="panel card">
            <h2>{x.heading}</h2>
            {x.paragraphs.map((p) => <p key={p}>{p}</p>)}
            {x.examples.length > 0 && (
              <>
                <div className="note">辭典的例句（點了看整句影片）</div>
                <div className="list">{x.examples.map((sid) => (<a key={sid} className="li wrongli" href={`#/word/${sid}`}><span className="d">{sentById[sid].zh}</span><Icon n="right" /></a>))}</div>
              </>
            )}
            {x.sourceLabel && <div className="note">出處：{x.source[0] ? <a href={x.source[0]} target="_blank" rel="noreferrer">{x.sourceLabel}</a> : x.sourceLabel}</div>}
          </div>
        ))}
        <p className="note">這篇說明是依課綱和公開資料整理的，還沒有請懂手語的人看過。</p>
        <a className="btn primary big wide" href={nxt ? `#/lesson/${nxt.id}` : '#/lessons'} onClick={() => setRead(id)}>
          看完了，{nxt ? (nxt.kind === 'lesson' ? `去第 ${nxt.no} 課` : `下一步：${nxt.title}`) : '回課程列表'}<Icon n="right" />
        </a>
      </div>
    </>
  )
}

export const LinkList = ({ items }: { items: Link[] }) => (
  <div className="list">
    {items.map((x) => (<a key={x.url} className="li linkli" href={x.url} target="_blank" rel="noreferrer"><span className="g">{x.title}</span><span className="d">{x.note}</span><Icon n="ext" /></a>))}
  </div>
)

/** 考試資訊與站外學習資源（只放連結，點了開新分頁） */
export function Resources() {
  return (
    <>
      <h1 className="pagetitle">考試與學習資源</h1>
      <div className="quizcol stack">
        <div className="panel card">
          <h2>目標：臺灣手語語言能力認證 A 等</h2>
          <p>在家線上考。看手語影片選答案 35 題（70 分），錄影用手語回答 10 題（60 分），滿分 130。</p>
          <p>65 分以上拿 A1 基礎級；91 分以上而且表達題至少 24 分，拿 A2 初級。</p>
          <p className="note">這個站的 A1 是第 1 到 14 課、A2 是第 15 到 24 課。這是照能力指標的描述估的，官方沒有公布範圍。表達題站上只能自己對照，不能評分。</p>
        </div>
        <LinkList items={resources.general} />
        <p className="note">以上都是別人的網站，點了會開新分頁。內容沒有搬進這個站。</p>
      </div>
    </>
  )
}
