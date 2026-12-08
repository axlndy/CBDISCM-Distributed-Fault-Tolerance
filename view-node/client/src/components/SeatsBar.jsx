// How full a section is: a bar plus "12 / 40".
// Green = room left, amber = almost full (90%+), red = full.
export default function SeatsBar({ taken, capacity }) {
  const ratio = capacity > 0 ? Math.min(taken / capacity, 1) : 0;
  const state = ratio >= 1 ? "full" : ratio >= 0.9 ? "almost" : "";
  return (
    <div className="seats" title={`${capacity - taken} seats left`}>
      <div className="seats-bar">
        <div className={`seats-fill ${state}`} style={{ width: `${ratio * 100}%` }} />
      </div>
      <span className="seats-text">
        {taken} / {capacity}
      </span>
    </div>
  );
}
