/** 共用小元件：拉桿＋數字框、分段選擇 */
import type { ReactNode } from 'react';

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
  /** 給 Playwright 和無障礙用 */
  id: string;
}

export function Slider({ label, value, min, max, step, unit, onChange, id }: SliderProps) {
  const shown = Math.round(value * 1000) / 1000;
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <input id={id} data-testid={id} type="range" min={min} max={max} step={step} value={Math.max(min, Math.min(max, value))} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="row" style={{ flexWrap: 'nowrap', gap: 4 }}>
        <input type="number" aria-label={`${label}（數字）`} step={step} value={shown} onChange={(e) => Number.isFinite(e.target.valueAsNumber) && onChange(e.target.valueAsNumber)} />
        {unit ? <span className="muted">{unit}</span> : null}
      </span>
    </div>
  );
}

export function Seg<T extends string>({ options, value, onChange, label }: { options: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="row" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" className={o.id === value ? 'on' : ''} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
