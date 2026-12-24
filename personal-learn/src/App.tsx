import { useEffect, useState } from 'react'
import { Icon } from './ui'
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
    case 'lesson': page = <LessonPage key={seg[1]} id={seg[1]} />; break
    case 'word': page = <WordPage id={decodeURIComponent(seg[1])} />; break
    case 'browse': page = <Browse key={p.get('q') ?? ''} q={p.get('q') ?? ''} topic={p.get('topic') ? Number(p.get('topic')) : null} />; break
    case 'review': page = <Review />; break
    case 'settings': page = <Settings />; break
    default: page = <Home />
  }
  return (
    <>
      <header className="top"><div className="top-in">
        <a className="brand" href="#/">手語個人練習</a>
        <nav className="nav" aria-label="主選單">
          {nav.map(([to, t, ic]) => (<a key={to} href={to} aria-current={cur === to ? 'page' : undefined}><Icon n={ic} />{t}</a>))}
        </nav>
      </div></header>
      <main>{page}<p className="note" style={{ marginTop: 48 }}>僅供個人學習，不公開、不散布辭典影片。<a href="#/settings">備份與重設</a></p></main>
    </>
  )
}
