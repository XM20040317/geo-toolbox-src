import type { ReactNode } from 'react';
import './workbench-tools.css';

export function ControlButton({ children, pressed, onClick, disabled }: {
  children: ReactNode; pressed?: boolean; onClick: () => void; disabled?: boolean;
}) {
  return <button type="button" className="geo-tool-button" aria-pressed={pressed} disabled={disabled} onClick={onClick}>{children}</button>;
}

export function ControlRange({ label, value, text, min, max, step = 1, onChange }: {
  label: string; value: number; text: string; min: number; max: number; step?: number; onChange: (value: number) => void;
}) {
  return (
    <label className="geo-tool-range">
      <span>{label} <output>{text}</output></span>
      <input type="range" aria-label={label} aria-valuetext={text} min={min} max={max} step={step} value={value}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)} />
    </label>
  );
}
