import { useCallback, useEffect, useState } from "react";
import StatCard from "../components/StatCard";
import { apiRequest } from "../hooks/useApi";

const ALERT_TYPES = ["sms", "email", "push"];
const SENSOR_TYPES = ["temperature", "humidity", "motion", "light", "generic"];
const PAGE_SIZE = 10;

function AlertsPage() {
  const [alerts, setAlerts] = useState([]);
  const [counts, setCounts] = useState({ sms: 0, email: 0, push: 0 });
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [typeFilter, setTypeFilter] = useState("all");
  const [sensorFilter, setSensorFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (typeFilter !== "all") params.set("type", typeFilter);
      const response = await apiRequest(`/api/alerts?${params.toString()}`);
      setAlerts(response.data || []);
      setCounts(response.counts || { sms: 0, email: 0, push: 0 });
      setPagination(response.pagination || { page: 1, pages: 1, total: (response.data || []).length });
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const applySensorFilter = (rows) =>
    sensorFilter === "all" ? rows : rows.filter((row) => row.sensorType === sensorFilter);

  const visibleAlerts = applySensorFilter(alerts);

  const deleteAlert = async (id) => {
    if (!window.confirm("Delete this alert from history?")) return;
    setActionMessage("");
    try {
      await apiRequest(`/api/alerts/${id}`, { method: "DELETE" });
      setActionMessage("Alert deleted.");
      await loadAlerts();
    } catch (deleteError) {
      setActionMessage(`Delete failed: ${deleteError.message}`);
    }
  };

  const sendTestAlert = async () => {
    setActionMessage("");
    try {
      const response = await apiRequest("/api/alerts/mock-sms", {
        method: "POST",
        body: {
          message: "NexusFlow test alert: this notification was triggered from the Alerts page.",
          sensorType: "temperature",
          value: 42,
          alertType: "sms",
        },
      });
      setActionMessage(response.message || "Test alert sent.");
      setPage(1);
      await loadAlerts();
    } catch (testError) {
      setActionMessage(`Test alert failed: ${testError.message}`);
    }
  };

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h1>Alerts</h1>
          <p>Persisted alert history for SMS, email, and push notifications.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={sendTestAlert}>
          Send test alert
        </button>
      </header>

      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {actionMessage ? <p className="workflow-message" role="status">{actionMessage}</p> : null}

      <div className="stat-grid">
        <StatCard label="SMS alerts" value={counts.sms.toLocaleString()} icon="SMS" accent="green" hint="Mock SMS deliveries recorded in MongoDB." />
        <StatCard label="Email alerts" value={counts.email.toLocaleString()} icon="MAIL" accent="amber" hint="Email alert deliveries recorded." />
        <StatCard label="Push alerts" value={counts.push.toLocaleString()} icon="PUSH" accent="violet" hint="Push notification deliveries recorded." />
        <StatCard label="Total alerts" value={pagination.total.toLocaleString()} icon="ALRT" accent="blue" hint="Across every alert type." />
      </div>

      <section className="panel">
        <h2>Alert history</h2>
        <div className="table-toolbar">
          <label className="form-field inline">
            Alert type
            <select value={typeFilter} onChange={(event) => { setTypeFilter(event.target.value); setPage(1); }}>
              <option value="all">All types</option>
              {ALERT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          </label>
          <label className="form-field inline">
            Sensor type
            <select value={sensorFilter} onChange={(event) => setSensorFilter(event.target.value)}>
              <option value="all">All sensors</option>
              {SENSOR_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          </label>
          <span className="table-meta">{loading ? "Loading..." : `${pagination.total} alerts recorded`}</span>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Type</th>
                <th>Sensor</th>
                <th>Value</th>
                <th>Message</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleAlerts.length === 0 ? (
                <tr><td className="empty-state" colSpan={7}>{loading ? "Loading alerts..." : "No alerts recorded yet."}</td></tr>
              ) : visibleAlerts.map((alert) => (
                <tr key={alert._id}>
                  <td>{new Date(alert.timestamp).toLocaleString()}</td>
                  <td><span className={`badge badge-${alert.alertType === "sms" ? "green" : alert.alertType === "email" ? "amber" : "violet"}`}>{alert.alertType}</span></td>
                  <td><span className="badge badge-blue">{alert.sensorType}</span></td>
                  <td>{alert.value}</td>
                  <td className="cell-wide">{alert.message}</td>
                  <td><span className={`badge badge-${alert.status === "failed" ? "red" : "green"}`}>{alert.status}</span></td>
                  <td>
                    <button type="button" className="btn btn-danger btn-small" onClick={() => deleteAlert(alert._id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={pagination.page <= 1}>
            Previous
          </button>
          <span>Page {pagination.page} of {pagination.pages}</span>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))} disabled={pagination.page >= pagination.pages}>
            Next
          </button>
        </div>
      </section>
    </section>
  );
}

export default AlertsPage;
