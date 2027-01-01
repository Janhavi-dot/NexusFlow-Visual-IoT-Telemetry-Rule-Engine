import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import StatCard from "../components/StatCard";
import { apiRequest, useApi } from "../hooks/useApi";
import socket from "../socket/socket";

const SENSOR_TYPES = ["temperature", "humidity", "motion", "light"];

const QUICK_ACTIONS = [
  { to: "/builder", label: "Open the workflow builder", icon: "FLOW" },
  { to: "/data-sources", label: "Inject a sensor reading", icon: "SRC" },
  { to: "/monitor", label: "Watch live telemetry", icon: "LIVE" },
  { to: "/alerts", label: "Review alert history", icon: "ALRT" },
];

function formatUptime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "-";
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function formatWhen(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString();
}

function readingValue(reading) {
  const type = reading.metadata?.sensorType || reading.sensorType || "";
  if (reading.value !== undefined && reading.value !== null) return reading.value;
  if (type === "temperature") return reading.temperature;
  if (type === "humidity") return reading.humidity;
  return undefined;
}

function DashboardPage() {
  const summary = useApi("/api/analytics/summary");
  const alerts = useApi("/api/alerts?limit=5");
  const workflows = useApi("/api/workflows");
  const [recentReadings, setRecentReadings] = useState([]);

  useEffect(() => {
    apiRequest("/api/sensors/recent?limit=50")
      .then((response) => setRecentReadings(response.data || []))
      .catch(() => setRecentReadings([]));
  }, []);

  useEffect(() => {
    const handleSensorData = (reading) => {
      setRecentReadings((prev) => [...prev.slice(-499), reading]);
    };
    socket.on("sensor-data", handleSensorData);
    return () => socket.off("sensor-data", handleSensorData);
  }, []);

  const oneHourAgo = Date.now() - 60 * 60 * 1000;

  const chartData = useMemo(
    () =>
      recentReadings
        .filter((reading) => new Date(reading.timestamp).getTime() >= oneHourAgo)
        .slice(-40)
        .map((reading, index) => {
          const type = reading.metadata?.sensorType || reading.sensorType || "generic";
          const value = readingValue(reading);
          return {
            time: new Date(reading.timestamp).toLocaleTimeString(),
            index,
            [type]: value,
          };
        }),
    [recentReadings, oneHourAgo]
  );

  const activity = useMemo(() => {
    const alertEvents = (alerts.data?.data || []).map((alert) => ({
      key: `alert-${alert._id}`,
      kind: "Alert",
      text: `${alert.alertType?.toUpperCase() || "SMS"} alert: ${alert.message}`,
      when: alert.timestamp,
      tone: "red",
    }));
    const readingEvents = [...recentReadings]
      .slice(-6)
      .reverse()
      .map((reading) => ({
        key: `reading-${reading._id || reading.timestamp}`,
        kind: "Reading",
        text: `${reading.metadata?.sensorType || "generic"} sensor ${reading.metadata?.sensorId || ""} reported ${readingValue(reading)} ${reading.unit || ""}`.trim(),
        when: reading.timestamp,
        tone: "green",
      }));
    return [...alertEvents, ...readingEvents]
      .sort((a, b) => new Date(b.when) - new Date(a.when))
      .slice(0, 12);
  }, [alerts.data, recentReadings]);

  const stats = summary.data?.data;
  const activeWorkflows = workflows.data?.data?.length ?? 0;

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Platform overview across sensors, workflows, and alerts.</p>
        </div>
      </header>

      {summary.error ? <p className="form-error" role="alert">{summary.error}</p> : null}

      <div className="stat-grid">
        <StatCard
          label="Total Sensors"
          value={SENSOR_TYPES.length}
          hint="Ingest-capable sensor types: temperature, humidity, motion, light."
          icon="SRC"
          accent="blue"
        />
        <StatCard
          label="Active Workflows"
          value={stats ? activeWorkflows : "-"}
          hint="Saved workflow graphs available in the builder."
          icon="FLOW"
          accent="violet"
        />
        <StatCard
          label="Alerts Today"
          value={stats ? stats.alertsToday.toLocaleString() : "-"}
          hint={stats ? `${stats.totalAlerts.toLocaleString()} recorded in total.` : "Waiting for analytics."}
          icon="ALRT"
          accent="amber"
        />
        <StatCard
          label="Total Readings"
          value={stats ? stats.totalReadings.toLocaleString() : "-"}
          hint={stats ? `${stats.readingsToday.toLocaleString()} ingested today. Server uptime ${formatUptime(stats.uptimeSeconds)}.` : "Waiting for analytics."}
          icon="STAT"
          accent="green"
        />
      </div>

      <div className="panel-grid">
        <section className="panel chart-panel">
          <h2>Readings in the last hour</h2>
          {chartData.length === 0 ? (
            <p className="empty-state">No readings arrived in the last hour. Live telemetry appears here as it streams in.</p>
          ) : (
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" />
                  <XAxis dataKey="time" stroke="#9ca3af" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#9ca3af" tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: "#ffffff", border: "1px solid #e5e7eb", color: "#111111", borderRadius: 8 }} />
                  <Line type="monotone" dataKey="temperature" stroke="#f59e0b" strokeWidth={2} dot={false} connectNulls />
                  <Line type="monotone" dataKey="humidity" stroke="#38bdf8" strokeWidth={2} dot={false} connectNulls />
                  <Line type="monotone" dataKey="motion" stroke="#8b5cf6" strokeWidth={2} dot={false} connectNulls />
                  <Line type="monotone" dataKey="light" stroke="#16a34a" strokeWidth={2} dot={false} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="panel">
          <h2>Recent activity</h2>
          {activity.length === 0 ? (
            <p className="empty-state">Activity from alerts and sensor ingest will show up here.</p>
          ) : (
            <ul className="activity-list">
              {activity.map((event) => (
                <li key={event.key}>
                  <span className={`badge badge-${event.tone}`}>{event.kind}</span>
                  <span className="activity-text">{event.text}</span>
                  <small>{formatWhen(event.when)}</small>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="panel">
        <h2>Quick actions</h2>
        <div className="quick-action-grid">
          {QUICK_ACTIONS.map((action) => (
            <Link className="quick-action" to={action.to} key={action.to}>
              <span className="stat-card-icon" aria-hidden="true">{action.icon}</span>
              {action.label}
            </Link>
          ))}
        </div>
      </section>
    </section>
  );
}

export default DashboardPage;
