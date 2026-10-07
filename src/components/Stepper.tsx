import { useId } from 'react';

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  display: string;
  decreaseLabel: string;
  increaseLabel: string;
  onChange: (value: number) => void;
};

/** − value + control for a whole number, clamped to [min, max]. */
export function Stepper({ label, value, min, max, display, decreaseLabel, increaseLabel, onChange }: Props) {
  const labelId = useId();
  return (
    <div className="field">
      <span className="field-label" id={labelId}>{label}</span>
      <div className="stepper" role="group" aria-labelledby={labelId}>
        <button
          type="button"
          className="icon-btn"
          aria-label={decreaseLabel}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
        >
          −
        </button>
        <output className="stepper-value" aria-live="polite">
          {display}
        </output>
        <button
          type="button"
          className="icon-btn"
          aria-label={increaseLabel}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
        >
          +
        </button>
      </div>
    </div>
  );
}
