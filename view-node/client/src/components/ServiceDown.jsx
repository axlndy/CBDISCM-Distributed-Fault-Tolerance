// Shown in place of a feature when its node is down or the request failed.
// The rest of the app (top bar, other pages) keeps working.
export default function ServiceDown({ error, onRetry }) {
  const title = error?.serviceDown ? "This feature is unavailable right now" : "Something went wrong";
  return (
    <div className="notice notice-error" role="alert">
      <h3>{title}</h3>
      <p>{error?.message}</p>
      {onRetry && (
        <button className="btn btn-small" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
