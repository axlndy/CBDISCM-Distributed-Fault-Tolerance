// Shown in place of a feature when its node is down.
// The rest of the app (navbar, other pages) keeps working.
export default function ServiceDown({ message, onRetry }) {
  return (
    <div className="service-down">
      <strong>⚠️ Feature temporarily unavailable</strong>
      <p>{message}</p>
      {onRetry && <button onClick={onRetry}>Try again</button>}
    </div>
  );
}
