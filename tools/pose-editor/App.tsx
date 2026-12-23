/**
 * 手語姿勢編輯器（S4，只在開發伺服器用）。
 * 開法見 README.md：npx vite → http://localhost:5173/tools/pose-editor/index.html
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionPreview } from '@/player';
import { SPEEDS, SPEED_LABELS, SignSchema } from '@/contracts';
import type { DominantHand, Sign, SignMotion, SignPlayer, Speed, PlayerEvent } from '@/contracts';
import { HandEditor } from './HandEditor';
import { HeadFace } from './HeadFace';
import { blankMotion, checkAll, exportMotion, exportSign, getTrack, loadMotion, setDuration, setNonDominantMode, setTrack } from './model';
import type { HandId } from './model';
import { Seg, Slider } from './widgets';

/** 內容只當資料讀（純文字），不 import 內容模組 */
const signFiles = import.meta.glob('/src/content/signs/*.json', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;

import dictPaths from '../../src/player/harness/dict-video-paths.json';

const DRAFT_KEY = 'tsl-pose-editor-draft-v1';

interface History {
  present: SignMotion;
  past: SignMotion[];
  future: SignMotion[];
}

function initialDraft(): { motion: SignMotion; title: string } {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) {
      const j = JSON.parse(raw) as { motion: unknown; title: string };
      const r = loadMotion(j.motion);
      if (r.ok) return { motion: r.motion, title: j.title };
    }
  } catch {
    /* 沒有草稿就用空白 */
  }
  return { motion: blankMotion(), title: '新詞（空白起點）' };
}

export function App() {
  const init = useState(() => initialDraft())[0];
  const [hist, setHist] = useState<History>({ present: init.motion, past: [], future: [] });
  const [title, setTitle] = useState(init.title);
  const [dictId, setDictId] = useState<string | null>(null); // 讀入的詞 id，用來放辭典真人影片對照
  const [loadedSign, setLoadedSign] = useState<Sign | null>(null);
  const [signs, setSigns] = useState<Sign[]>([]);
  const [hand, setHand] = useState<HandId>('dominant');
  const [sel, setSel] = useState<Record<HandId, number>>({ dominant: 0, nonDominant: 0 });
  const [previewMode, setPreviewMode] = useState<'hold' | 'loop'>('hold');
  const [speed, setSpeed] = useState<Speed>('normal');
  const [domHand, setDomHand] = useState<DominantHand>('right');
  const [importText, setImportText] = useState('');
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [view, setView] = useState<'edit' | 'head'>('edit');

  const motion = hist.present;
  const lastTag = useRef<{ tag: string; at: number }>({ tag: '', at: 0 });
  const player = useRef<SignPlayer | null>(null);
  const seekTo = useRef(0);

  /** 改一次草稿。同一個拉桿連續拖動（800ms 內同一個 tag）合成一步復原 */
  const commit = useCallback((next: SignMotion, tag: string) => {
    const now = Date.now();
    const merge = tag === lastTag.current.tag && now - lastTag.current.at < 800;
    lastTag.current = { tag, at: now };
    setHist((h) => (merge ? { ...h, present: next, future: [] } : { present: next, past: [...h.past.slice(-99), h.present], future: [] }));
  }, []);
  const replaceAll = useCallback((next: SignMotion) => {
    lastTag.current = { tag: '', at: 0 };
    setHist({ present: next, past: [], future: [] });
  }, []);
  const undo = () => setHist((h) => (h.past.length ? { present: h.past[h.past.length - 1]!, past: h.past.slice(0, -1), future: [h.present, ...h.future] } : h));
  const redo = () => setHist((h) => (h.future.length ? { present: h.future[0]!, past: [...h.past, h.present], future: h.future.slice(1) } : h));

  // 載入既有的詞清單
  useEffect(() => {
    let off = false;
    void (async () => {
      const all: Sign[] = [];
      for (const path of Object.keys(signFiles).sort()) {
        const text = await signFiles[path]!();
        const arr = JSON.parse(text) as unknown[];
        for (const item of arr) {
          const r = SignSchema.safeParse(item);
          if (r.success && r.data.motion) all.push(r.data);
        }
      }
      if (!off) setSigns(all);
    })();
    return () => {
      off = true;
    };
  }, []);

  // 自動存草稿
  useEffect(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ motion, title }));
  }, [motion, title]);

  // 預覽的動作：沒改就維持同一個參考，才不會一直重播
  const previewMotion = useMemo(() => motion, [motion]);
  const issues = useMemo(() => checkAll(motion), [motion]);
  const exported = useMemo(() => exportMotion(motion), [motion]);

  const track = getTrack(motion, hand);
  const activeHand: HandId = track ? hand : 'dominant';
  const activeTrack = getTrack(motion, activeHand)!;
  const selIdx = Math.min(sel[activeHand], activeTrack.keys.length - 1);
  const selTime = activeTrack.keys[selIdx]?.t ?? 0;

  // 草稿一變，預覽停在選取的那一格（hold 模式）
  useEffect(() => {
    seekTo.current = selTime;
    if (previewMode === 'hold') player.current?.seek(selTime);
  }, [motion, selTime, previewMode]);

  const onEvent = useCallback((e: PlayerEvent) => {
    if (e.type === 'ready') player.current?.seek(seekTo.current);
  }, []);
  const onPlayer = useCallback((p: SignPlayer | null) => {
    player.current = p;
  }, []);
  const seek = (t: number) => {
    setPreviewMode('hold');
    player.current?.pause();
    player.current?.seek(t);
  };

  const loadSign = (id: string) => {
    setDictId(id);
    const s = signs.find((x) => x.id === id);
    if (!s?.motion) return;
    const r = loadMotion(s.motion);
    if (!r.ok) return;
    replaceAll(r.motion);
    setLoadedSign(s);
    setPreviewMode('loop'); // 讀入既有的詞時先循環播放，才看得到整段動作
    setTitle(`${s.gloss}（${s.id}）`);
    setSel({ dominant: 0, nonDominant: 0 });
    setHand('dominant');
    setMessage({ kind: 'ok', text: `已讀入「${s.gloss}」，改完按下方「複製」就能貼回 signs/*.json。` });
  };

  const newBlank = () => {
    replaceAll(blankMotion());
    setLoadedSign(null);
    setTitle('新詞（空白起點）');
    setDictId(null);
    setSel({ dominant: 0, nonDominant: 0 });
    setHand('dominant');
    setMessage(null);
  };

  const doImport = () => {
    try {
      let j = JSON.parse(importText) as Record<string, unknown>;
      if (Array.isArray(j)) j = j[0] as Record<string, unknown>;
      const raw = j && 'motion' in j && j.motion ? j.motion : j;
      const r = loadMotion(raw);
      if (!r.ok) return setMessage({ kind: 'err', text: `讀入失敗：${r.errors.join('；')}` });
      replaceAll(r.motion);
      const s = SignSchema.safeParse(j);
      setLoadedSign(s.success ? s.data : null);
      setTitle(s.success ? `${s.data.gloss}（${s.data.id}）` : '貼上的動作');
      setSel({ dominant: 0, nonDominant: 0 });
      setMessage({ kind: 'ok', text: '已讀入。' });
    } catch (e) {
      setMessage({ kind: 'err', text: `不是 JSON：${(e as Error).message}` });
    }
  };

  const copy = async (text: string, what: string) => {
    await navigator.clipboard.writeText(text);
    setMessage({ kind: 'ok', text: `已複製${what}。` });
  };
  const download = () => {
    if (!exported.json) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exported.json], { type: 'application/json' }));
    a.download = `${loadedSign?.id ?? 'new-sign'}.motion.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const signExport = loadedSign && exported.motion ? exportSign(loadedSign, exported.motion) : null;

  const t = motion.timing;
  const nd = motion.nonDominant.mode;

  return (
    <div className="ed">
      <div className="col">
        <section className="panel">
          <h2>手語姿勢編輯器　<span className="muted">{title}</span></h2>
          <div className="row">
            <select aria-label="選一個既有的詞" data-testid="pick-sign" value="" onChange={(e) => loadSign(e.target.value)}>
              <option value="">讀入既有的詞…（{signs.length}）</option>
              {signs.map((s) => (
                <option key={s.id} value={s.id}>{s.gloss}　{s.id}</option>
              ))}
            </select>
            <button type="button" onClick={newBlank} data-testid="new-blank">新詞（空白起點）</button>
            <button type="button" onClick={undo} disabled={!hist.past.length} data-testid="undo">復原</button>
            <button type="button" onClick={redo} disabled={!hist.future.length}>重做</button>
          </div>
          <details>
            <summary className="muted">貼上 JSON 讀入（motion 或整個詞條）</summary>
            <textarea className="json" aria-label="貼上 JSON" value={importText} onChange={(e) => setImportText(e.target.value)} />
            <button type="button" onClick={doImport} disabled={!importText.trim()}>讀入</button>
          </details>
          {message ? <div className={message.kind === 'ok' ? 'ok' : 'errs'} style={{ marginTop: 8 }} role="status">{message.text}</div> : null}
        </section>

        <section className="panel">
          <h2>時間</h2>
          <Slider id="duration" label="總長" unit="秒" value={t.duration} min={0.5} max={6} step={0.05} onChange={(v) => commit(setDuration(motion, v), 'duration')} />
          <Slider id="coreStart" label="本體開始" unit="秒" value={t.coreStart} min={0} max={t.duration} step={0.05} onChange={(v) => commit({ ...motion, timing: { ...t, coreStart: v } }, 'coreStart')} />
          <Slider id="coreEnd" label="本體結束" unit="秒" value={t.coreEnd} min={0} max={t.duration} step={0.05} onChange={(v) => commit({ ...motion, timing: { ...t, coreEnd: v } }, 'coreEnd')} />
          <div className="muted">本體 = 詞真正要看清楚的區間；連成句子時前後詞在這裡接起來。</div>
        </section>

        <section className="panel">
          <div className="row">
            <Seg
              label="切換編輯區"
              value={view}
              onChange={setView}
              options={[
                { id: 'edit', label: '雙手姿勢' },
                { id: 'head', label: '頭部與表情' },
              ]}
            />
          </div>
          {view === 'head' ? (
            <HeadFace motion={motion} onChange={commit} />
          ) : (
            <>
              <div className="row" style={{ marginTop: 8 }}>
                <button type="button" className={activeHand === 'dominant' ? 'on' : ''} aria-pressed={activeHand === 'dominant'} onClick={() => setHand('dominant')} data-testid="tab-right">
                  <span className="tag-right">右手</span>（慣用手）
                </button>
                <button type="button" className={activeHand === 'nonDominant' ? 'on' : ''} aria-pressed={activeHand === 'nonDominant'} onClick={() => { if (nd !== 'track') commit(setNonDominantMode(motion, 'track'), 'nd-mode'); setHand('nonDominant'); }} data-testid="tab-left">
                  <span className="tag-left">左手</span>（輔助手）
                </button>
                <span className="muted">輔助手：</span>
                <Seg
                  label="輔助手模式"
                  value={nd}
                  onChange={(m) => { commit(setNonDominantMode(motion, m), 'nd-mode'); if (m !== 'track') setHand('dominant'); }}
                  options={[
                    { id: 'rest', label: '不動' },
                    { id: 'mirror', label: '跟右手對稱' },
                    { id: 'track', label: '自己調' },
                  ]}
                />
              </div>
              <div className={activeHand === 'dominant' ? 'hand-right' : 'hand-left'} style={{ paddingLeft: 12, marginTop: 8 }}>
                <HandEditor
                  key={activeHand}
                  hand={activeHand}
                  track={activeTrack}
                  duration={t.duration}
                  coreStart={t.coreStart}
                  coreEnd={t.coreEnd}
                  selected={selIdx}
                  onSelect={(i) => setSel((s) => ({ ...s, [activeHand]: i }))}
                  onChange={(tr, tag) => commit(setTrack(motion, activeHand, tr), tag)}
                  onSeek={seek}
                />
              </div>
            </>
          )}
        </section>
      </div>

      <div className="col sticky">
        <section className="panel">
          <h2>預覽（對方視角＋我的視角）</h2>
          <div className="row" style={{ marginBottom: 8 }}>
            <Seg
              label="預覽方式"
              value={previewMode}
              onChange={(m) => { setPreviewMode(m); if (m === 'hold') player.current?.pause(); }}
              options={[
                { id: 'hold', label: '停在選到的那一格' },
                { id: 'loop', label: '循環播放' },
              ]}
            />
            <select aria-label="速度" value={speed} onChange={(e) => setSpeed(e.target.value as Speed)}>
              {SPEEDS.map((s) => (
                <option key={s} value={s}>{SPEED_LABELS[s]}</option>
              ))}
            </select>
            <select aria-label="慣用手" value={domHand} onChange={(e) => setDomHand(e.target.value as DominantHand)}>
              <option value="right">右手慣用</option>
              <option value="left">左手慣用</option>
            </select>
          </div>
          {dictId && (dictPaths as Record<string, string>)[dictId] && (
            <div style={{ marginBottom: 8 }}>
              <div className="muted" style={{ fontSize: 13, marginBottom: 4 }}>真人（辭典影片，只供對照；照著它調右邊的拉桿）</div>
              <video key={dictId} src={`https://twtsl.ccu.edu.tw${(dictPaths as Record<string, string>)[dictId]}`} controls loop muted autoPlay playsInline style={{ width: '100%', maxHeight: 260, background: '#000', borderRadius: 8 }} />
            </div>
          )}
          <MotionPreview motion={previewMotion} label={title} playing={previewMode === 'loop'} speed={speed} dominantHand={domHand} onEvent={onEvent} playerRef={onPlayer} />
        </section>

        <section className="panel">
          <h2>匯出</h2>
          {issues.length ? (
            <ul className="errs" role="alert" data-testid="issues">
              {issues.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          ) : (
            <div className="ok" data-testid="valid">驗證通過（SignMotionSchema ＋ 時間檢查）</div>
          )}
          <div className="row" style={{ marginTop: 8 }}>
            <button type="button" className="primary" disabled={!exported.json} onClick={() => void copy(exported.json!, ' motion JSON')} data-testid="copy-motion">複製 motion JSON</button>
            <button type="button" disabled={!exported.json} onClick={download}>下載檔案</button>
            <button type="button" disabled={!signExport?.json} onClick={() => void copy(signExport!.json!, '整個詞條')}>複製整個詞條</button>
          </div>
          {loadedSign && signExport?.errors.length ? <div className="warn" style={{ marginTop: 8 }}>整個詞條驗證沒過：{signExport.errors.join('；')}</div> : null}
          <textarea className="json" readOnly aria-label="motion JSON" data-testid="motion-json" value={exported.json ?? ''} style={{ marginTop: 8 }} />
        </section>
      </div>
    </div>
  );
}
