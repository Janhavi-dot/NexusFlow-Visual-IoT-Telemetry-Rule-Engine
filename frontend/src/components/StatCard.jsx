// accent → CSS class applied to the icon span (matches .stat-card-icon.blue etc.)
function StatCard({ label, value, hint = "", icon = "", accent = "blue" }) {
  return (
    <article className="stat-card">
      <div className="stat-card-head">
        {icon ? (
          <span className={`stat-card-icon ${accent}`} aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <span className="stat-card-label">{label}</span>
      </div>
      <strong className="stat-card-value">{value}</strong>
      {hint ? <p className="stat-card-hint">{hint}</p> : null}
    </article>
  );
}

export default StatCard;
