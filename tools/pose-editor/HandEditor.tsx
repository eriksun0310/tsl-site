/** 一隻手的編輯區：時間軸（關鍵影格）＋選到的那格的姿勢拉桿 */
import type { FingerCurl, HandKeyframe, HandPose, HandTrack, Vec3 } from '@/contracts';
import {
  DEFAULT_ELBOW_POLE,
  FINGERS,
  FINGER_LABELS,
  REST_POSE,
  SHAPE_PRESETS,
  clone,
  curlToJoints,
  deleteKey,
  describeDir,
  dirToAngles,
  insertKeyAfter,
  jointsToCurl,
  moveKeyTime,
  palmToRoll,
  setKeyAt,
  shapePreset,
  withFingerAngles,
  withPalmRoll,
} from './model';
import type { FingerName, HandId } from './model';
import { Slider } from './widgets';

export type TrackChange = (track: HandTrack, coalesce: string) => void;

export interface HandEditorProps {
  hand: HandId;
  track: HandTrack;
  duration: number;
  coreStart: number;
  coreEnd: number;
  selected: number;
  onSelect: (i: number) => void;
  onChange: TrackChange;
  /** 預覽跳到這個時間 */
  onSeek: (t: number) => void;
}

const POS_RANGE: { axis: 0 | 1 | 2; label: string; min: number; max: number }[] = [
  { axis: 0, label: '左右', min: -0.6, max: 0.6 },
  { axis: 1, label: '高低', min: -0.7, max: 0.5 },
  { axis: 2, label: '前後', min: -0.1, max: 0.7 },
];

const pct = (t: number, d: number) => `${Math.max(0, Math.min(100, (t / d) * 100))}%`;

export function HandEditor(p: HandEditorProps) {
  const { hand, track, selected } = p;
  const keys = track.keys;
  const key = keys[selected] ?? keys[0];
  const prefix = hand === 'dominant' ? 'r' : 'l';
  const lastIdx = keys.length - 1;
  if (!key) return null;
  const isRest = key.pose === 'rest';
  const pose: HandPose = key.pose === 'rest' ? REST_POSE : key.pose;

  const setKey = (k: HandKeyframe, coalesce: string) => p.onChange(setKeyAt(track, selected, k), `${prefix}${selected}-${coalesce}`);
  const setPose = (np: HandPose, coalesce: string) => setKey({ ...key, pose: np }, coalesce);

  const setPos = (axis: 0 | 1 | 2, v: number) => {
    const pos = [...pose.position] as Vec3;
    pos[axis] = v;
    setPose({ ...pose, position: pos }, `pos${axis}`);
  };
  const ang = dirToAngles(pose.fingerDir);
  const roll = palmToRoll(pose.fingerDir, pose.palmNormal);

  const setCurl = (f: FingerName, c: FingerCurl) => setPose({ ...pose, shape: { ...pose.shape, [f]: c } }, `curl-${f}`);
  const pole = track.elbowPole ?? DEFAULT_ELBOW_POLE;

  return (
    <div>
      {/* ---------- 時間軸 ---------- */}
      <div className="tl" role="group" aria-label={hand === 'dominant' ? '右手時間軸' : '左手時間軸'}>
        <div className="core" style={{ left: pct(p.coreStart, p.duration), width: pct(p.coreEnd - p.coreStart, p.duration) }} title="詞的本體（核心區間）" />
        {keys.map((k, i) => (
          <button
            key={i}
            type="button"
            className={`key${k.via ? ' via' : ''}${i === selected ? ' sel' : ''}`}
            style={{ left: pct(k.t, p.duration) }}
            aria-label={`第 ${i + 1} 格，${k.t} 秒${k.via ? '，經過點' : ''}${k.pose === 'rest' ? '，放鬆' : ''}`}
            aria-pressed={i === selected}
            data-testid={`${prefix}-key-${i}`}
            onClick={() => {
              p.onSelect(i);
              p.onSeek(k.t);
            }}
          />
        ))}
      </div>
      <div className="muted" style={{ margin: '0 12px' }}>圓點 = 到位格，菱形 = 經過點，灰底 = 詞的本體（核心區間）。點一格就能編輯它。</div>

      <div className="row">
        <strong>第 {selected + 1} / {keys.length} 格</strong>
        <button type="button" onClick={() => { const r = insertKeyAfter(track, selected); p.onChange(r.track, `${prefix}-ins`); p.onSelect(r.index); }} data-testid={`${prefix}-add-key`}>在後面加一格</button>
        <button type="button" className="danger" disabled={selected === 0 || selected === lastIdx} onClick={() => { p.onChange(deleteKey(track, selected), `${prefix}-del`); p.onSelect(Math.max(0, selected - 1)); }}>刪除這格</button>
        <button type="button" onClick={() => p.onSeek(key.t)}>預覽這一格</button>
      </div>

      <Slider id={`${prefix}-t`} label="時間" unit="秒" value={key.t} min={0} max={p.duration} step={0.01} onChange={(v) => p.onChange(moveKeyTime(track, selected, v), `${prefix}${selected}-t`)} />
      <div className="row">
        <label>
          <input type="checkbox" checked={!!key.via} disabled={selected === 0 || selected === lastIdx} onChange={(e) => setKey({ ...key, via: e.target.checked || undefined }, 'via')} /> 經過點（手不停在這裡，只讓路線變成弧線）
        </label>
      </div>
      <div className="row">
        <label>
          <input type="checkbox" checked={isRest} onChange={(e) => setKey({ ...key, pose: e.target.checked ? 'rest' : clone(REST_POSE) }, 'rest')} /> 放鬆（垂在身側）
        </label>
        {isRest ? <span className="muted">取消勾選就能自己調這一格的姿勢</span> : null}
      </div>

      {isRest ? null : (
        <>
          <div className="sub">
            <h3>位置（手腕，身體座標；單位約公尺）</h3>
            {POS_RANGE.map((r) => (
              <Slider key={r.axis} id={`${prefix}-pos-${r.axis}`} label={r.label} value={pose.position[r.axis]} min={r.min} max={r.max} step={0.005} onChange={(v) => setPos(r.axis, v)} />
            ))}
            <div className="muted">左右：負 = 角色的右邊，正 = 角色的左邊。高低：0 = 肩線。前後：越大越往對方。</div>
          </div>

          <div className="sub">
            <h3>手指方向：{describeDir(pose.fingerDir)}</h3>
            <Slider id={`${prefix}-az`} label="左右轉" unit="°" value={ang.azimuth} min={-180} max={180} step={1} onChange={(v) => setPose(withFingerAngles(pose, v, ang.elevation), 'az')} />
            <Slider id={`${prefix}-el`} label="上下抬" unit="°" value={ang.elevation} min={-90} max={90} step={1} onChange={(v) => setPose(withFingerAngles(pose, ang.azimuth, v), 'el')} />
            <div className="muted">0° = 指向正前方；左右轉正 = 往角色的左邊。</div>
          </div>

          <div className="sub">
            <h3>手掌朝向：{describeDir(pose.palmNormal)}</h3>
            <Slider id={`${prefix}-roll`} label="翻轉" unit="°" value={roll} min={-180} max={180} step={1} onChange={(v) => setPose(withPalmRoll(pose, v), 'roll')} />
            <div className="muted">繞著手指轉：0° = 手心朝上，90° = 朝角色的左邊，180° = 朝下，-90° = 朝角色的右邊。</div>
          </div>

          <div className="sub">
            <h3>手形</h3>
            <div className="row">
              {SHAPE_PRESETS.map((s) => (
                <button key={s.id} type="button" onClick={() => setPose({ ...pose, shape: shapePreset(s.id) }, 'preset')}>{s.label}</button>
              ))}
            </div>
            <Slider id={`${prefix}-thumb`} label="拇指" value={pose.shape.thumb} min={0} max={1} step={0.01} onChange={(v) => setPose({ ...pose, shape: { ...pose.shape, thumb: v } }, 'thumb')} />
            {FINGERS.map((f) => (
              <FingerRow key={f} prefix={prefix} finger={f} curl={pose.shape[f]} onChange={(c) => setCurl(f, c)} />
            ))}
            <Slider id={`${prefix}-spread`} label="手指張開" value={pose.shape.spread ?? 1} min={0} max={3} step={0.05} onChange={(v) => setPose({ ...pose, shape: { ...pose.shape, spread: v } }, 'spread')} />
            <div className="muted">0 = 伸直（拇指 0 = 張開），1 = 握緊。要精細控制就按「分節」。</div>
          </div>
        </>
      )}

      <div className="sub">
        <h3>手肘方向（整條軌共用）</h3>
        {([0, 1, 2] as const).map((a) => (
          <Slider key={a} id={`${prefix}-elbow-${a}`} label={['左右', '高低', '前後'][a] ?? ''} value={pole[a]} min={-1} max={1} step={0.05} onChange={(v) => { const np = [...pole] as Vec3; np[a] = v; p.onChange({ ...track, elbowPole: np }, `${prefix}-elbow${a}`); }} />
        ))}
        <button type="button" disabled={!track.elbowPole} onClick={() => { const { elbowPole: _e, ...rest } = track; p.onChange(rest, `${prefix}-elbow-reset`); }}>恢復預設手肘</button>
      </div>
    </div>
  );
}

function FingerRow({ prefix, finger, curl, onChange }: { prefix: string; finger: FingerName; curl: FingerCurl; onChange: (c: FingerCurl) => void }) {
  const detailed = typeof curl !== 'number';
  const j = curlToJoints(curl);
  const names = ['指根', '中節', '末節'];
  return (
    <div className="row" style={{ flexWrap: 'nowrap' }}>
      <div className="grow">
        {detailed ? (
          names.map((n, i) => (
            <Slider key={n} id={`${prefix}-${finger}-${i}`} label={`${FINGER_LABELS[finger]}${n}`} unit="弧度" value={j[i] ?? 0} min={-0.5} max={2} step={0.01} onChange={(v) => { const nj = [...j] as Vec3; nj[i] = v; onChange(nj); }} />
          ))
        ) : (
          <Slider id={`${prefix}-${finger}`} label={FINGER_LABELS[finger]} value={curl} min={0} max={1} step={0.01} onChange={onChange} />
        )}
      </div>
      <button type="button" onClick={() => onChange(detailed ? jointsToCurl(curl) : curlToJoints(curl))} aria-pressed={detailed}>{detailed ? '整根' : '分節'}</button>
    </div>
  );
}
