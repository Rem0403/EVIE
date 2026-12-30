// className "even": the chips fill the row, all as wide as each other.
export default function ChipGroup({ options, value, onChange, multi = false, className = '' }) {
  const isOn = (key) => (multi ? value.includes(key) : value === key);
  const toggle = (key) => {
    if (!multi) return onChange(key);
    onChange(value.includes(key) ? value.filter((v) => v !== key) : [...value, key]);
  };
  return (
    <div className={`chips ${className}`.trim()}>
      {options.map(([key, label]) => (
        <button
          type="button"
          key={key}
          data-key={key}
          className={`chip${isOn(key) ? ' on' : ''}`}
          aria-pressed={isOn(key)}
          onClick={() => toggle(key)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
