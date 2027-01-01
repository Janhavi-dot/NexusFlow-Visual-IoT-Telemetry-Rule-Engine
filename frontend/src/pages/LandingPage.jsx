import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE_URL } from "../config";
import { useAuth } from "../contexts/AuthContext";

const FEATURES = [
  {
    title: "Visual Builder",
    icon: "FLOW",
    bg: "var(--blue-soft)", border: "#bfdbfe", text: "#1d4ed8",
    description: "Drag sensors, math filters, conditions, and alert actions onto one canvas and wire them into pipelines.",
  },
  {
    title: "Real-time Streams",
    icon: "LIVE",
    bg: "var(--green-soft)", border: "#bbf7d0", text: "#15803d",
    description: "Live Socket.IO telemetry flows straight from ingest into your running workflows and charts.",
  },
  {
    title: "Smart Alerts",
    icon: "ALRT",
    bg: "var(--amber-soft)", border: "#fde68a", text: "#b45309",
    description: "Rule conditions evaluate every reading and trigger SMS, email, or push alerts that persist as history.",
  },
];

function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [stats, setStats] = useState(null);
  const [statsAvailable, setStatsAvailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE_URL}/api/analytics/summary`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("unavailable"))))
      .then((payload) => {
        if (!cancelled && payload?.data) {
          setStats(payload.data);
          setStatsAvailable(true);
        }
      })
      .catch(() => setStatsAvailable(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const statItems = [
    { label: "Sensor readings", value: statsAvailable ? stats.totalReadings.toLocaleString() : "-" },
    { label: "Alerts recorded", value: statsAvailable ? stats.totalAlerts.toLocaleString() : "-" },
    { label: "Workflows saved", value: statsAvailable ? stats.totalWorkflows.toLocaleString() : "-" },
    { label: "Executions logged", value: statsAvailable ? stats.totalExecutions.toLocaleString() : "-" },
  ];

  return (
    <div className="landing">
      <header className="landing-header">
        <div className="brand">
          <div className="brand-icon">N</div>
          <div>
            <h1>NexusFlow</h1>
            <p>Visual IoT Telemetry &amp; Rule Engine</p>
          </div>
        </div>
        <nav className="landing-nav">
          {isAuthenticated ? (
            <Link className="btn btn-primary" to="/dashboard">Open dashboard</Link>
          ) : (
            <>
              <Link className="btn btn-ghost" to="/login">Log in</Link>
              <Link className="btn btn-primary" to="/signup">Get started</Link>
            </>
          )}
        </nav>
      </header>

      <section className="hero">
        <p className="hero-kicker">MERN + ReactFlow + RxJS</p>
        <h2 className="hero-title">
          Design IoT automation pipelines the way you think: as a flow.
        </h2>
        <p className="hero-subtitle">
          NexusFlow ingests live sensor telemetry, streams it through visual rule graphs, and fires the alerts
          that matter, all backed by MongoDB persistence and JWT-secured access.
        </p>
        <div className="hero-actions">
          <Link className="btn btn-primary btn-large" to={isAuthenticated ? "/dashboard" : "/signup"}>
            {isAuthenticated ? "Go to dashboard" : "Get Started"}
          </Link>
          <Link className="btn btn-secondary btn-large" to={isAuthenticated ? "/monitor" : "/dashboard"}>
            View Dashboard
          </Link>
        </div>
      </section>

      <section className="landing-stats" aria-label="Platform statistics">
        {statItems.map((stat) => (
          <div className="landing-stat" key={stat.label}>
            <strong>{stat.value}</strong>
            <span>{stat.label}</span>
          </div>
        ))}
      </section>

      <section className="feature-grid" aria-label="Platform features">
        {FEATURES.map((feature) => (
          <article className="feature-card" key={feature.title}>
            <span
              className="stat-card-icon feature-icon"
              style={{ color: feature.text, borderColor: feature.border, background: feature.bg }}
              aria-hidden="true"
            >
              {feature.icon}
            </span>
            <h3>{feature.title}</h3>
            <p>{feature.description}</p>
          </article>
        ))}
      </section>

      <footer className="landing-footer">
        <span>NexusFlow</span>
        <p>Visual IoT Telemetry &amp; Rule Engine</p>
      </footer>
    </div>
  );
}

export default LandingPage;
