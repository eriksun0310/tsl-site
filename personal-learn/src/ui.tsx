import { useEffect, useRef, useState } from 'react'
import { wordById, difficultyLabel, lessonOfWord, type Word } from './data'
import { mark, clearMark, useProgress, dueLabel } from './store'

const P: Record<string, string> = {
  home: 'M4 11l8-7 8 7M6 10v10h12V10',
  book: 'M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3V4zM5 17a3 3 0 013-3h11',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  repeat: 'M4 12a8 8 0 0113.5-5.8L20 8M20 4v4h-4M20 12a8 8 0 01-13.5 5.8L4 16M4 20v-4h4',
  check: 'M5 12.5l4.5 4.5L19 7',
  retry: 'M4 12a8 8 0 108-8M4 4v5h5',
  ext: 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  play: 'M8 5l11 7-11 7z',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
}
export const Icon = ({ n }: { n: string }) => (<svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>)

const SPEEDS = [1, 0.75, 0.5]

/** 嵌入辭典原本的影片網址（不下載、不轉存）。失敗就顯示前往辭典。 */
export function Video({ w, autoKey }: { w: Word; autoKey?: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [failKey, setFailKey] = useState('')
  const vk = w.id + (autoKey ?? '')
  const fail = failKey === vk
  const [rate, setRate] = useState(1)
  const [loop, setLoop] = useState(true)
  const nextRate = SPEEDS[(SPEEDS.indexOf(rate) + 1) % SPEEDS.length]
  useEffect(() => { if (ref.current) ref.current.playbackRate = rate }, [rate, w.id, fail])
  if (!w.videoUrl || fail) {
    return (<div className="video"><div className="fail">{w.videoUrl ? '影片載入失敗（可能被辭典站擋下或沒有網路）。' : '這個詞沒有查到影片網址。'}<br /><a href={w.dictUrl} target="_blank" rel="noreferrer">前往辭典看這個詞</a></div></div>)
  }
  return (
    <div>
      <div className="video">
        <video key={w.id + (autoKey ?? '')} ref={ref} src={w.videoUrl} controls loop={loop} autoPlay muted playsInline preload="auto"
          onError={() => setFailKey(vk)}
          onLoadedMetadata={(e) => { e.currentTarget.playbackRate = rate }} />
      </div>
      <div className="row controls" role="group" aria-label="播放設定">
        <button className="btn small" onClick={() => setRate(nextRate)}>速度：{rate === 1 ? '正常' : `${rate}×`}</button>
        <button className={'btn small' + (loop ? ' on' : '')} onClick={() => setLoop(!loop)}><Icon n="repeat" />重複<span className="desk">播放</span>{loop ? '：開' : '：關'}</button>
        <a className="textlink" href={w.dictUrl} target="_blank" rel="noreferrer"><Icon n="ext" /><span className="desk">前往</span>辭典</a>
      </div>
    </div>
  )
}

const Dash = ({ t = '辭典未提供' }: { t?: string }) => <span className="miss">{t}</span>

export function Details({ w }: { w: Word }) {
  const sim = [...w.similar.sameEntry, ...w.similar.sameCodes]
  return (
    <div>
      <dl className="meta">
        <dt>說明</dt><dd>{w.description ?? <Dash />}</dd>
        <dt>手形</dt><dd>{w.handshapes.length ? w.handshapes.join('、') : <Dash t="缺" />}（{w.hands === 'two' ? '雙手' : '單手'}）</dd>
        <dt>位置</dt><dd>{w.locations.length ? w.locations.join(' → ') : <Dash t="缺" />}</dd>
        {sim.length > 0 && (
          <>
            <dt>同形／相近</dt>
            <dd><span className="chips">{sim.map((id) => (<a key={id} className="chip" href={`#/word/${id}`}>{wordById[id].gloss}</a>))}</span>
              <div className="note">同一辭典詞條，或位置與手形碼完全相同；要看影片比較差在哪。</div></dd>
          </>
        )}
      </dl>
      <details key={w.id} className="more">
        <summary>更多資料</summary>
        <dl className="meta">
          <dt>辭典詞條</dt><dd>{w.dictName ?? <Dash t="未抓到" />}（編號 {w.dictId}）</dd>
          <dt>主題</dt><dd>{w.topic ?? <Dash />}</dd>
          <dt>詞類</dt><dd>{w.pos ?? <Dash />}</dd>
          <dt>難度</dt><dd>{difficultyLabel(w.difficulty.score)}（{w.difficulty.score}）</dd>
        </dl>
        <p className="note">未審：僅對照辭典影片</p>
      </details>
    </div>
  )
}

/** 「已會／再練」兩顆大按鈕，各自下方一行說明按了會怎樣 */
/** 上一個／下一個：沒有前後詞時傳 undefined，按鈕會變成不能按 */
export type Step = { prev?: () => void; next?: () => void }

export function AnswerButtons({ onAnswer, practiceNote, step }: { onAnswer: (ok: boolean) => void; practiceNote: string; step?: Step }) {
  return (
    <div className="answerbar">
      <div className="block">看完影片選一個：</div>
      <div className={'answers' + (step ? ' has-step' : '')}>
        {step && <button className="stepbtn" disabled={!step.prev} onClick={step.prev}><Icon n="left" />上一個</button>}
        <div>
          <button className="btn primary big" onClick={() => onAnswer(true)}><Icon n="check" />已會</button>
          <span className="note">過幾天再考你</span>
        </div>
        <div>
          <button className="btn big" onClick={() => onAnswer(false)}><Icon n="retry" />再練</button>
          <span className="note">{practiceNote}</span>
        </div>
        {step && <button className="stepbtn" disabled={!step.next} onClick={step.next}><Icon n="right" />下一個</button>}
      </div>
    </div>
  )
}

export function MarkButtons({ id, onDone, step }: { id: string; onDone?: (ok: boolean) => void; step?: Step }) {
  const st = useProgress()[id]
  return (
    <div className="marks">
      <AnswerButtons onAnswer={(ok) => { mark(id, ok); onDone?.(ok) }} practiceNote="今天再考一次" step={step} />
      {st && (
        <div className="row">
          <span className="note">{st.status === 'known' ? '已會' : '再練'}・{dueLabel(st.due)}</span>
          <button className="linkbtn" onClick={() => clearMark(id)}>清除標記</button>
        </div>
      )}
    </div>
  )
}

export function WordCard({ w, onMarked, showLesson, step }: { w: Word; onMarked?: () => void; showLesson?: boolean; step?: Step }) {
  const lid = lessonOfWord[w.id]
  return (
    <div className="card panel split">
      <div className="head">
        <div className="gloss">{w.gloss}</div>
        {showLesson && lid && <div className="chips"><a className="chip" href={`#/lesson/${lid}`}>第 {Number(lid.slice(1))} 課</a></div>}
      </div>
      <div className="media"><Video w={w} /></div>
      <div className="side">
        <MarkButtons id={w.id} onDone={onMarked} step={step} />
        <Details w={w} />
      </div>
    </div>
  )
}
