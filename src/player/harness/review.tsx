/**
 * 動作疑似異常檢視頁（只在 vite 開發伺服器用，不會進 build）：
 *   http://localhost:5173/src/player/harness/review.html
 * 左邊是掃描挑出的詞和「哪裡怪」的說明，點一個就用真的播放器播放（對方視角＋我的視角），
 * 可暫停、拖動、調速、換慣用手。勾「要修」後按「複製勾選清單」貼回對話。
 */
import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { MineCamera, Sign } from '@/contracts/content';
import type { DominantHand, PlayerEvent, SignPlayer, Speed } from '@/contracts/player';
import { tokens } from '@/design/tokens';
import { SignPlayerView } from '../SignPlayer';
import dictPaths from './dict-video-paths.json';
import mainList from './review-list.json';
import penList from './review-list-pen.json';
import demoList from './review-list-demo.json';
import fixedList from './review-list-fixed.json';
import unfixedList from './review-list-unfixed.json';
import gapList from './review-list-gap.json';
import coreList from './review-list-core.json';
import phaseList from './review-list-phase.json';
import sampleList from './review-list-sample.json';

type Item = { id: string; name: string; cat: string; note: string; sev: string };
const files = import.meta.glob('/src/content/signs/*.json', { eager: true, import: 'default' }) as Record<string, Sign[]>;
const signs = new Map<string, { sign: Sign; unit: string }>();
for (const [f, arr] of Object.entries(files)) for (const s of arr) signs.set(s.id, { sign: s, unit: f.match(/unit-(\d+)/)?.[1] ?? '' });

// ?list=pen 看「檢查工具判定穿身體」的 32 個詞；預設是掃描挑出的 60 個
const WHICH = new URLSearchParams(location.search).get('list');
const list = WHICH === 'pen' ? penList : WHICH === 'demo' ? demoList : WHICH === 'fixed' ? fixedList : WHICH === 'unfixed' ? unfixedList : WHICH === 'gap' ? gapList : WHICH === 'core' ? coreList : WHICH === 'phase' ? phaseList : WHICH === 'sample' ? sampleList : mainList;
const KEY = WHICH ? `review-${WHICH}-v1` : 'review-picked-v1';
const load = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
};

/** 辭典真人影片（只在開發檢視頁拿來對照：直接連辭典網站播放，不下載、不存進專案）。進度跟 3D 同步。 */
const SPEED_RATE: Record<Speed, number> = { 'very-slow': 0.4, slow: 0.65, normal: 1, natural: 1 };
function DictVideo({ id, playing, speed, frac }: { id: string; playing: boolean; speed: Speed; frac: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  const path = (dictPaths as Record<string, string>)[id];
  const dur = useRef(0);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    const onMeta = () => { dur.current = v.duration; };
    v.addEventListener('loadedmetadata', onMeta);
    return () => v.removeEventListener('loadedmetadata', onMeta);
  }, [path]);
  useEffect(() => {
    const v = ref.current;
    if (!v || !v.duration) return;
    const want = frac * v.duration;
    // 跟 3D 差太多（拖進度、換輪）就直接跳過去，否則讓它自己跑
    if (Math.abs(v.currentTime - want) > v.duration * 0.12) v.currentTime = want;
  }, [frac]);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (playing) {
      v.playbackRate = Math.max(0.1, Math.min(4, (v.duration || 3) / 2.5 * SPEED_RATE[speed]));
      void v.play().catch(() => {});
    } else {
      v.pause();
      if (v.duration) v.currentTime = frac * v.duration;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, speed, path]);
  if (!path) return <div style={{ color: tokens.color.muted, fontSize: 14 }}>這個詞沒有辭典影片</div>;
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 13, color: tokens.color.muted, marginBottom: 4 }}>真人（台灣手語線上辭典影片，只供對照）</div>
      <video key={path} ref={ref} src={`https://twtsl.ccu.edu.tw${path}`} muted loop playsInline style={{ width: '100%', maxHeight: 240, borderRadius: 8, background: '#000' }} />
    </div>
  );
}

function App() {
  const items = list as Item[];
  const [cur, setCur] = useState(items[0]!.id);
  const [picked, setPicked] = useState<string[]>(() => {
    const first = (list as Item[])[0]!.id;
    const d = JSON.parse(localStorage.getItem(KEY + '-decided') ?? '[]') as string[];
    const l = load();
    return d.includes(first) || l.includes(first) ? l : [...l, first];
  });
  const [speed, setSpeed] = useState<Speed>('slow');
  const [hand, setHand] = useState<DominantHand>('right');
  const [cam, setCam] = useState<MineCamera>('top');
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState({ t: 0, d: 1 });
  const [copied, setCopied] = useState(false);
  const [auto, setAuto] = useState(false);
  const pl = useRef<SignPlayer | null>(null);
  const decided = useRef(new Set<string>(JSON.parse(localStorage.getItem(KEY + '-decided') ?? '[]') as string[]));
  const lastT = useRef(0);
  const loops = useRef(0);

  const entry = signs.get(cur);
  const meta = items.find((i) => i.id === cur)!;
  const item = useMemo(() => (entry ? { kind: 'sign' as const, sign: entry.sign } : null), [entry]);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(picked));
    } catch {
      /* 不能存就算了 */
    }
  }, [picked]);
  // 看過的詞預設就是要改的；自己勾過或取消過的，就照你的決定，不再自動改
  const select = (id: string) => {
    setCur(id);
    setPlaying(true);
    loops.current = 0;
    lastT.current = 0;
    if (!decided.current.has(id)) setPicked((p) => (p.includes(id) ? p : [...p, id]));
  };

  const toggle = (id: string) => {
    decided.current.add(id);
    try {
      localStorage.setItem(KEY + '-decided', JSON.stringify([...decided.current]));
    } catch {
      /* 不能存就算了 */
    }
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  const toggleAuto = () => {
    if (auto) setAuto(false);
    else {
      setAuto(true);
      select(items[0]!.id);
    }
  };
  const idx = items.findIndex((i) => i.id === cur);
  const go = (d: number) => select(items[(idx + d + items.length) % items.length]!.id);
  // 全部播放：每個詞播 2 輪就換下一個，播到最後一個停
  const onEvent = (e: PlayerEvent) => {
    if (e.type !== 'time') return;
    setTime({ t: e.time, d: e.duration });
    if (e.time < lastT.current - 0.3) {
      loops.current += 1;
      if (auto && loops.current >= 2) {
        if (idx < items.length - 1) select(items[idx + 1]!.id);
        else setAuto(false);
      }
    }
    lastT.current = e.time;
  };
  // 空白鍵：暫停／繼續；左右鍵：上一個／下一個
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur();
        setPlaying((p) => !p);
      } else if (e.code === 'ArrowRight') go(1);
      else if (e.code === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const copy = async () => {
    const text = '要修的詞：\n' + items.filter((i) => picked.includes(i.id)).map((i) => `${i.name}（${i.id}，單元${signs.get(i.id)?.unit ?? '?'}）`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt('複製下面的文字', text);
    }
  };

  const btn = (on = false): React.CSSProperties => ({
    height: 40,
    padding: '0 14px',
    borderRadius: 8,
    border: `1px solid ${on ? tokens.color.accent : tokens.color.line}`,
    background: on ? tokens.color.soft : tokens.color.panel,
    fontFamily: 'inherit',
    fontSize: 15,
    cursor: 'pointer',
  });
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '380px minmax(0,1fr)', gap: 20, padding: 20, alignItems: 'start' }}>
      <div style={{ maxHeight: 'calc(100vh - 40px)', overflowY: 'auto', paddingRight: 4 }}>
        <button
          type="button"
          onClick={toggleAuto}
          style={{ ...btn(auto), width: '100%', height: 52, fontSize: 18, fontWeight: 500, marginBottom: 10, background: auto ? tokens.color.soft : tokens.color.accent, color: auto ? tokens.color.ink : tokens.color.accentInk }}
        >
          {auto ? '停止全部播放' : '全部播放（一個接一個，自動換）'}
        </button>
        <h1 style={{ fontSize: 20, margin: '0 0 4px' }}>動作疑似異常（{items.length} 個）</h1>
        <p style={{ margin: '0 0 12px', fontSize: 14, color: tokens.color.muted }}>「全部播放」會一個接一個播；空白鍵暫停／繼續，左右鍵換詞。看過的詞預設就是要修的，沒問題的詞把勾取消。標「不確定」的是掃描時看不準。</p>
        {items.map((i, k) => {
          const head = i.cat !== items[k - 1]?.cat ? i.cat : null;
          return (
            <div key={i.id}>
              {head && <h2 style={{ fontSize: 15, margin: '16px 0 6px', color: tokens.color.muted }}>{head}</h2>}
              <div
                onClick={() => select(i.id)}
                style={{
                  display: 'flex',
                  gap: 10,
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: `1px solid ${i.id === cur ? tokens.color.accent : tokens.color.line}`,
                  background: i.id === cur ? tokens.color.soft : tokens.color.panel,
                  marginBottom: 6,
                  cursor: 'pointer',
                }}
              >
                <input type="checkbox" checked={picked.includes(i.id)} onClick={(e) => e.stopPropagation()} onChange={() => toggle(i.id)} aria-label={`${i.name} 要修`} style={{ width: 20, height: 20, marginTop: 4 }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 500 }}>
                    {i.name} <span style={{ fontSize: 12, color: tokens.color.muted }}>{i.id}・嚴重度 {i.sev}</span>
                  </div>
                  <div style={{ fontSize: 13, color: tokens.color.muted, lineHeight: 1.5 }}>{i.note}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ position: 'sticky', top: 20 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
          <h2 style={{ margin: 0, fontSize: 24 }}>{meta.name}</h2>
          <span style={{ color: tokens.color.muted, fontSize: 14 }}>{meta.id}・單元 {entry?.unit}</span>
        </div>
        <div style={{ background: tokens.color.panel, border: `1px solid ${tokens.color.line}`, borderRadius: 8, padding: '8px 12px', marginBottom: 10, fontSize: 15, lineHeight: 1.6 }}>
          <div><b>哪裡怪：</b>{meta.note}</div>
          {entry && <div style={{ color: tokens.color.muted, marginTop: 4 }}><b>文字說明：</b>手形 {entry.sign.elements.handshape}；位置 {entry.sign.elements.location}；動作 {entry.sign.elements.movement}；方向 {entry.sign.elements.orientation}</div>}
        </div>
        <DictVideo id={cur} playing={playing} speed={speed} frac={time.t / (time.d || 1)} />
        {item ? (
          <SignPlayerView item={item} playing={playing} speed={speed} dominantHand={hand} mineCamera={cam} onMineCameraChange={setCam} onEvent={onEvent} playerRef={(p) => (pl.current = p)} />
        ) : (
          <p>找不到這個詞（{cur}）</p>
        )}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}>
          <button type="button" style={{ ...btn(true), minWidth: 88 }} onClick={() => setPlaying((p) => !p)}>{playing ? '暫停' : '播放'}</button>
          <input type="range" min={0} max={1000} value={Math.round((time.t / (time.d || 1)) * 1000)} onChange={(e) => { setPlaying(false); pl.current?.seek((Number(e.target.value) / 1000) * time.d); }} aria-label="播放進度" style={{ flex: '1 1 200px' }} />
          {(['very-slow', 'slow', 'normal'] as Speed[]).map((s) => (
            <button key={s} type="button" style={btn(speed === s)} onClick={() => setSpeed(s)}>{s === 'very-slow' ? '很慢' : s === 'slow' ? '慢' : '正常速度'}</button>
          ))}
          <button type="button" style={btn(hand === 'right')} onClick={() => setHand((h) => (h === 'right' ? 'left' : 'right'))}>慣用手：{hand === 'right' ? '右手' : '左手'}</button>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" style={btn()} onClick={() => go(-1)}>上一個</button>
          <button type="button" style={btn()} onClick={() => go(1)}>下一個</button>
          <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: 15 }}>
            <input type="checkbox" checked={picked.includes(cur)} onChange={() => toggle(cur)} style={{ width: 20, height: 20 }} />
            這個要修
          </label>
          <span style={{ flex: 1 }} />
          <span style={{ fontSize: 14, color: tokens.color.muted }}>已勾 {picked.length} 個</span>
          <button type="button" style={{ ...btn(true), background: tokens.color.accent, color: tokens.color.accentInk }} onClick={copy}>{copied ? '已複製，貼回對話' : '複製勾選清單'}</button>
        </div>
      </div>
    </div>
  );
}

Object.assign(document.body.style, { margin: '0', background: tokens.color.bg, color: tokens.color.ink, fontFamily: tokens.font.family, fontSize: tokens.font.size.body });
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
