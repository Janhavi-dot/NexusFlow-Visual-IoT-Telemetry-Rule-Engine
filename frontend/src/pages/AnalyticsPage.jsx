import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import StatCard from "../components/StatCard";
import { apiRequest } from "../hooks/useApi";

const PAGE_SIZE = 5;

function formatUptime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "-";
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function AnalyticsPage() {
  const [summary, setSummary] = useState(null);
  const [sensorStats, setSensorStats] = useState([]);
  const [series, setSeries] = useState([]);
  const [executions, setExecutions] = useState([]);
  const [executionPagination, setExecutionPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [executionPage, setExecutionPage] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [summaryResponse, statsResponse, seriesResponse] = await Promise.all([
        apiRequest("/api/analytics/summary"),
        apiRequest("/api/analytics/sensor-stats"),
        apiRequest("/api/analytics/readings-over-time?hours=24"),
      ]);
      setSummary(summaryResponse.data);
      setSensorStats(statsResponse.data || []);
      setSeries(seriesResponse.data?.series || []);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadExecutions = useCallback(async () => {
    try {
      const response = await apiRequest(`/api/executions?page=${executionPage}&limit=${PAGE_SIZE}`);
      setExecutions(response.data || []);
      setExecutionPagination(response.pagination || { page: 1, pages: 1, total: 0 });
    } catch {
      setExecutions([]);
    }
  }, [executionPage]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    loadExecutions();
  }, [loadExecutions]);

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h1>Analytics</h1>
          <p>Aggregated telemetry, alert, workflow, and execution metrics.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={loadAnalytics} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      {error ? <p className="form-error" role="alert">{error}</p> : null}

      <div className="stat-grid">
        <StatCard label="Total Readings" value={summary ? summary.totalReadings.toLocaleString() : "-"} icon="STAT" accent="blue" hint="All sensor readings stored in MongoDB." />
        <StatCard label="Total Alerts" value={summary ? summary.totalAlerts.toLocaleString() : "-"} icon="ALRT" accent="amber" hint={summary ? `${summary.alertsToday} fired today.` : ""} />
        <StatCard label="Workflows" value={summary ? summary.totalWorkflows.toLocaleString() : "-"} icon="FLOW" accent="violet" hint="Saved workflow graphs." />
        <StatCard label="Server Uptime" value={summary ? formatUptime(summary.uptimeSeconds) : "-"} icon="TIME" accent="green" hint={summary?.lastReadingAt ? `Last reading ${new Date(summary.lastReadingAt).toLocaleString()}.` : ""} />
      </div>

      <div className="panel-grid">
        <section className="panel chart-panel">
          <h2>Readings over the last 24 hours</h2>
          {series.length === 0 ? (
            <p className="empty-state">No readings yet; the hourly histogram fills in as telemetry arrives.</p>
          ) : (
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series}>
                  <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" />
                  <XAxis dataKey="hour" stroke="#9ca3af" tick={{ fontSize: 11 }} interval={3} />
                  <YAxis stroke="#9ca3af" tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip contentStyle={{ background: "#ffffff", border: "1px solid #e5e7eb", color: "#111111", borderRadius: 8 }} />
                  <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="panel">
          <h2>Sensor statistics</h2>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Sensor type</th>
                  <th>Readings</th>
                  <th>Average</th>
                  <th>Min</th>
                  <th>Max</th>
                </tr>
              </thead>
              <tbody>
                {sensorStats.length === 0 ? (
                  <tr><td className="empty-state" colSpan={5}>{loading ? "Loading stats..." : "No sensor readings recorded yet."}</td></tr>
                ) : sensorStats.map((stat) => (
                  <tr key={stat.sensorType}>
                    <td><span className="badge badge-blue">{stat.sensorType}</span></td>
                    <td>{stat.count.toLocaleString()}</td>
                    <td>{Number.isFinite(stat.avgValue) ? Number(stat.avgValue).toFixed(2) : "-"}</td>
                    <td>{Number.isFinite(stat.minValue) ? Number(stat.minValue).toFixed(2) : "-"}</td>
                    <td>{Number.isFinite(stat.maxValue) ? Number(stat.maxValue).toFixed(2) : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="panel">
        <h2>Execution history</h2>
        <p className="panel-subtitle">Workflow runs saved from the builder via POST /api/executions.</p>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Saved</th>
                <th>Workflow</th>
                <th>Status</th>
                <th>Started</th>
                <th>Ended</th>
                <th>Log entries</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {executions.length === 0 ? (
                <tr><td className="empty-state" colSpan={7}>No executions saved yet. Use Save Execution in the workflow builder.</td></tr>
              ) : executions.map((execution) => (
                <tr key={execution._id}>
                  <td>{new Date(execution.createdAt).toLocaleString()}</td>
                  <td>{execution.workflowName}</td>
                  <td>
                    <span className={`badge badge-${execution.status === "failed" ? "red" : execution.status === "running" ? "amber" : "green"}`}>
                      {execution.status}
                    </span>
                  </td>
                  <td>{new Date(execution.startedAt).toLocaleTimeString()}</td>
                  <td>{new Date(execution.endedAt).toLocaleTimeString()}</td>
                  <td>{(execution.logs || []).length}</td>
                  <td className="cell-wide">{(execution.logs || []).slice(-3).join(" | ") || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setExecutionPage((p) => Math.max(1, p - 1))} disabled={executionPagination.page <= 1}>
            Previous
          </button>
          <span>Page {executionPagination.page} of {executionPagination.pages}</span>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setExecutionPage((p) => Math.min(executionPagination.pages, p + 1))} disabled={executionPagination.page >= executionPagination.pages}>
            Next
          </button>
        </div>
      </section>
    </section>
  );
}

export default AnalyticsPage;
