// Title + one-line description at the top of every page.
// `action` is optional: something to show on the right (e.g. a filter).
export default function PageHeader({ title, description, action }) {
  return (
    <div className="page-header">
      <div className="row">
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
    </div>
  );
}
