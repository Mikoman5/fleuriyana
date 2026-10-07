type Option<T> = { value: T; label: string };

type Props<T extends string> = {
  legend: string;
  name: string;
  options: readonly Option<T | null>[];
  value: T | null;
  onChange: (value: T | null) => void;
  /** "segmented": equal-width bar. "pills": wrapping chips, for longer labels. */
  variant: 'segmented' | 'pills';
  /** Keep the legend for screen readers only, when the screen already makes the choice obvious. */
  hideLegend?: boolean;
};

/** A single-choice radio group that looks like a segmented control or pills. */
export function Choice<T extends string>({ legend, name, options, value, onChange, variant, hideLegend }: Props<T>) {
  return (
    <fieldset className="field choice">
      <legend className={hideLegend ? 'visually-hidden' : 'field-label'}>{legend}</legend>
      <div className={variant === 'segmented' ? 'segmented' : 'pills'}>
        {options.map((option) => (
          <label key={option.value ?? '__none'}>
            <input
              type="radio"
              name={name}
              value={option.value ?? ''}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
