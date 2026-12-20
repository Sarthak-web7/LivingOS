// An on/off row for side panels: a label, an optional note, and a switch.
export function Toggle({ label, note, on, onChange }) {
  return (
    <label className="sheet-row">
      <span className="sheet-row-text">
        <span>{label}</span>
        {note && <span className="sheet-row-note">{note}</span>}
      </span>
      <button type="button" role="switch" aria-checked={on} className="switch" onClick={() => onChange(!on)}>
        <span />
      </button>
    </label>
  )
}
