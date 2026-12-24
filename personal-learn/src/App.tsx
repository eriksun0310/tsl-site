import { useEffect, useState } from 'react'
import { Icon } from './ui'
import { lessonById } from './data'
import { QuizPage, MockPage, quizTitle } from './quiz-page'
import { ReadPage, MorePage, ExpressPage, Resources } from './learn'
import { Home, LessonList, LessonPage, WordPage, Browse, Review, Settings } from './pages'

function useHash() {
  const [h, setH] = useState(location.hash || '#/')
  useEffect(() => { const f = () => { setH(location.hash || '#/'); window.scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return h
}

export default function App() {
  const h = useHash()
  const [path, qs] = h.slice(1).split('?')
  const p = new URLSearchParams(qs ?? '')
  const seg = path.split('/').filter(Boolean)
  const nav: [string, string, string][] = [['#/', '首頁', 'home'], ['#/lessons', '課程', 'book'], ['#/browse', '搜尋', 'search'], ['#/review', '複習', 'repeat']]
  const cur = '#/' + (seg[0] === 'lesson' ? 'lessons' : seg[0] === 'word' ? 'browse' : seg[0] ?? '')
  let page
  switch (seg[0]) {
    case 'lessons': page = <LessonList />; break
    case 'lesson': {
      const kind = lessonById[seg[1]]?.kind
      page = kind === 'review' ? <QuizPage key={seg[1]} id={seg[1]} /> : kind === 'mock' ? <MockPage key={seg[1]} id={seg[1]} />
        : kind === 'read' ? <ReadPage key={seg[1]} id={seg[1]} /> : <LessonPage key={seg[1]} id={seg[1]} />
      break
    }
    case 'resources': page = <Resources />; break
    case 'more': page = <MorePage key={seg[1]} id={seg[1]} />; break
    case 'express': page = <ExpressPage key={seg[1]} level={seg[1]} />; break
    case 'word': page = <WordPage id={decodeURIComponent(seg[1])} />; break
    case 'browse': page = <Browse key={p.get('q') ?? ''} q={p.get('q') ?? ''} topic={p.get('topic') ? Number(p.get('topic')) : null} />; break
    case 'review': page = <Review />; break
    case 'settings': page = <Settings />; break
    default: page = <Home />
  }
  // 手機：上方只放這一頁的名稱，四個分頁在畫面最下面；進到課程、單詞、備份頁時改成「返回」
  const sub = seg[0] === 'lesson' || seg[0] === 'word' || seg[0] === 'settings' || seg[0] === 'resources' || seg[0] === 'more' || seg[0] === 'express'
  const l = seg[0] === 'lesson' ? lessonById[seg[1]] : undefined
  const title = seg[0] === 'lesson' ? (l ? (l.kind === 'review' ? quizTitle(l.title) : l.kind === 'lesson' ? `第 ${l.no} 課　${l.title}` : l.title) : '課程')
    : seg[0] === 'word' ? (seg[1]?.startsWith('sen-') ? '句子' : '單詞') : seg[0] === 'settings' ? '備份與重設' : seg[0] === 'resources' ? '考試與學習資源' : seg[0] === 'more' ? '延伸閱讀' : seg[0] === 'express' ? '表達題練習'
    : seg[0] === 'lessons' ? '課程' : seg[0] === 'browse' ? '搜尋' : seg[0] === 'review' ? '今日複習' : '手語個人練習'
  const back = () => {
    if (seg[0] === 'lesson') location.hash = '#/lessons'
    else if (history.length > 1) history.back()
    else location.hash = seg[0] === 'word' ? '#/browse' : '#/'
  }
  return (
    <>
      <header className="top">
        <div className="top-in desk">
          <a className="brand" href="#/">手語個人練習</a>
          <nav className="nav" aria-label="主選單">
            {nav.map(([to, t, ic]) => (<a key={to} href={to} aria-current={cur === to ? 'page' : undefined}><Icon n={ic} />{t}</a>))}
          </nav>
        </div>
        <div className="appbar mob">
          {sub ? <button className="iconbtn" onClick={back} aria-label="返回"><Icon n="left" /></button> : <span />}
          <div className="ttl">{title}</div>
          {sub ? <span /> : <a className="iconbtn" href="#/settings" aria-label="備份與重設"><Icon n="sliders" /></a>}
        </div>
      </header>
      <main className={(sub ? 'is-sub' : 'has-tabs') + (seg[0] === 'settings' ? ' is-settings' : '')}>{page}<p className="note foot">僅供學習用途。手語影片與詞條來自<a href="https://twtsl.ccu.edu.tw" target="_blank" rel="noreferrer">中正大學《台灣手語線上辭典》</a>。<a className="desk" href="#/settings">備份與重設</a></p></main>
      {!sub && (
        <nav className="tabbar mob" aria-label="主選單">
          {nav.map(([to, t, ic]) => (<a key={to} href={to} aria-current={cur === to ? 'page' : undefined}><Icon n={ic} /><span>{t}</span></a>))}
        </nav>
      )}
    </>
  )
}
