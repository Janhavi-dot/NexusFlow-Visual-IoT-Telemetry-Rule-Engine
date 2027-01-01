import { NavLink } from "react-router-dom";

const NAV_SECTIONS = [
  {
    title: "Overview",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: "DASH" },
    ],
  },
  {
    title: "Build & Ingest",
    items: [
      { to: "/builder", label: "Workflow Builder", icon: "FLOW" },
      { to: "/data-sources", label: "Data Sources", icon: "SRC" },
    ],
  },
  {
    title: "Monitor & Act",
    items: [
      { to: "/monitor", label: "Live Monitor", icon: "LIVE" },
      { to: "/alerts", label: "Alerts", icon: "ALRT" },
    ],
  },
  {
    title: "Insights",
    items: [
      { to: "/analytics", label: "Analytics", icon: "STAT" },
      { to: "/settings", label: "Settings", icon: "CFG" },
    ],
  },
];

function Sidebar() {
  return (
    <aside className="app-sidebar">
      <div className="app-sidebar-brand">
        <div className="brand-icon">N</div>
        <div>
          <strong>NexusFlow</strong>
          <small>IoT Rule Engine</small>
        </div>
      </div>

      <nav className="app-sidebar-nav" aria-label="Application sections">
        {NAV_SECTIONS.map((section) => (
          <div className="app-sidebar-section" key={section.title}>
            <p className="app-sidebar-title">{section.title}</p>
            {section.items.map((item) => (
              <NavLink key={item.to} to={item.to} className={({ isActive }) => `app-sidebar-link${isActive ? " active" : ""}`}>
                <span className="sidebar-link-icon" aria-hidden="true">{item.icon}</span>
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="app-sidebar-footer">
        Compose sensor sources, logic nodes, and alert actions on one canvas.
      </div>
    </aside>
  );
}

export default Sidebar;
