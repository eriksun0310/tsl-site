/** 頭部與表情的關鍵影格 */
import { FACE_EXPRESSIONS, FACE_EXPRESSION_LABELS } from '@/contracts';
import type { FaceExpression, SignMotion } from '@/contracts';
import { addFaceKey, addHeadKey, removeAt, roundT } from './model';
import { Slider } from './widgets';

type Change = (m: SignMotion, coalesce: string) => void;

export function HeadFace({ motion, onChange }: { motion: SignMotion; onChange: Change }) {
  const d = motion.timing.duration;
  const head = motion.head ?? [];
  const face = motion.face ?? [];
  const setHead = (i: number, patch: Partial<(typeof head)[number]>, tag: string) =>
    onChange({ ...motion, head: head.map((k, j) => (j === i ? { ...k, ...patch } : k)) }, `head${i}-${tag}`);
  const setFace = (i: number, patch: Partial<(typeof face)[number]>, tag: string) =>
    onChange({ ...motion, face: face.map((k, j) => (j === i ? { ...k, ...patch } : k)) }, `face${i}-${tag}`);

  return (
    <div>
      <div className="sub" style={{ borderTop: 0, marginTop: 0, paddingTop: 0 }}>
        <h3>頭部（不加 = 正前方）</h3>
        {head.map((k, i) => (
          <div key={i} className="sub">
            <div className="row">
              <strong>第 {i + 1} 格</strong>
              <button type="button" className="danger" onClick={() => onChange({ ...motion, head: removeAt(motion.head, i) }, 'head-del')}>刪除</button>
            </div>
            <Slider id={`head-${i}-t`} label="時間" unit="秒" value={k.t} min={0} max={d} step={0.01} onChange={(v) => setHead(i, { t: roundT(v) }, 't')} />
            <Slider id={`head-${i}-yaw`} label="轉頭" unit="弧度" value={k.yaw} min={-1.2} max={1.2} step={0.01} onChange={(v) => setHead(i, { yaw: v }, 'yaw')} />
            <Slider id={`head-${i}-pitch`} label="低頭" unit="弧度" value={k.pitch} min={-0.8} max={0.8} step={0.01} onChange={(v) => setHead(i, { pitch: v }, 'pitch')} />
            <Slider id={`head-${i}-roll`} label="歪頭" unit="弧度" value={k.roll} min={-0.6} max={0.6} step={0.01} onChange={(v) => setHead(i, { roll: v }, 'roll')} />
          </div>
        ))}
        <button type="button" onClick={() => onChange(addHeadKey(motion), 'head-add')}>加一格頭部</button>
        <div className="muted">轉頭負 = 轉向角色的右邊（慣用手那側）；低頭正 = 點頭方向。</div>
      </div>

      <div className="sub">
        <h3>表情（不加 = 自然）</h3>
        {face.map((k, i) => (
          <div key={i} className="sub">
            <div className="row">
              <strong>第 {i + 1} 格</strong>
              <select aria-label="表情" value={k.expression} onChange={(e) => setFace(i, { expression: e.target.value as FaceExpression }, 'expr')}>
                {FACE_EXPRESSIONS.map((x) => (
                  <option key={x} value={x}>{FACE_EXPRESSION_LABELS[x]}</option>
                ))}
              </select>
              <button type="button" className="danger" onClick={() => onChange({ ...motion, face: removeAt(motion.face, i) }, 'face-del')}>刪除</button>
            </div>
            <Slider id={`face-${i}-t`} label="時間" unit="秒" value={k.t} min={0} max={d} step={0.01} onChange={(v) => setFace(i, { t: roundT(v) }, 't')} />
            <Slider id={`face-${i}-w`} label="強度" value={k.weight} min={0} max={1} step={0.05} onChange={(v) => setFace(i, { weight: v }, 'w')} />
          </div>
        ))}
        <button type="button" onClick={() => onChange(addFaceKey(motion), 'face-add')}>加一格表情</button>
      </div>
    </div>
  );
}
