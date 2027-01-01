import { useEffect, useMemo, useState } from "react";
import StatCard from "../components/StatCard";
import socket from "../socket/socket";
import { apiRequest } from "../hooks/useApi";

const SENSOR_TYPES = ["temperature", "humidity", "motion", "light", "generic"];
const PAGE_SIZE = 10;
const FETCH_LIMIT = 300;

function readingValue(reading) {
  const type = reading.metadata?.sensorType || reading.sensorType || "";
  if (reading.value !== undefined && reading.value !== null) return reading.value;
  if (type === "temperature") return reading.temperature;
  if (type === "humidity") return reading.humidity;
  return undefined;
}

function DataSourcesPage() {
  const [readings, setReadings] = useState([]);
  const [typeFilter, setTypeFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    sensorId: "sensor-001",
    sensorType: "temperature",
    location: "Lab 1",
    value: "25",
    unit: "C",
  });
  const [formMessage, setFormMessage] = useState("");

  const loadReadings = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest(`/api/sensors/recent?limit=${FETCH_LIMIT}`);
      setReadings(response.data || []);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReadings();
  }, []);

  // Keep the table current as new telemetry streams in.
  useEffect(() => {
    const handleSensorData = (reading) => {
      setReadings((prev) => [...prev.slice(-(FETCH_LIMIT - 1)), reading]);
    };
    socket.on("sensor-data", handleSensorData);
    return () => socket.off("sensor-data", handleSensorData);
  }, []);

  const filtered = useMemo(
    () => (typeFilter === "all" ? readings : readings.filter((reading) => reading.metadata?.sensorType === typeFilter)),
    [readings, typeFilter]
  );

  const newestFirst = useMemo(() => [...filtered].reverse(), [filtered]);
  const totalPages = Math.max(1, Math.ceil(newestFirst.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = newestFirst.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const statsByType = useMemo(() => {
    const map = new Map();
    readings.forEach((reading) => {
      const type = reading.metadata?.sensorType || "generic";
      const value = readingValue(reading);
      if (!Number.isFinite(value)) return;
      const entry = map.get(type) || { count: 0, sum: 0, min: value, max: value };
      entry.count += 1;
      entry.sum += value;
      entry.min = Math.min(entry.min, value);
      entry.max = Math.max(entry.max, value);
      map.set(type, entry);
    });
    return SENSOR_TYPES.map((type) => {
      const entry = map.get(type);
      return {
        sensorType: type,
        count: entry ? entry.count : 0,
        avg: entry ? Number((entry.sum / entry.count).toFixed(2)) : null,
        min: entry ? entry.min : null,
        max: entry ? entry.max : null,
      };
    });
  }, [readings]);

  const handleInject = async (event) => {
    event.preventDefault();
    setFormMessage("");
    const value = Number(form.value);
    if (!form.sensorId.trim()) {
      setFormMessage("sensorId is required.");
      return;
    }
    if (!Number.isFinite(value)) {
      setFormMessage("value must be a number.");
      return;
    }
    try {
      const payload = {
        sensorId: form.sensorId.trim(),
        sensorType: form.sensorType,
        location: form.location.trim() || undefined,
        value,
        unit: form.unit.trim() || undefined,
        status: "normal",
      };
      if (form.sensorType === "temperature") payload.temperature = value;
      if (form.sensorType === "humidity") payload.humidity = value;
      await apiRequest("/api/sensors/ingest", { method: "POST", body: payload });
      setFormMessage("Reading ingested and broadcast to live workflows.");
    } catch (injectError) {
      setFormMessage(`Injection failed: ${injectError.message}`);
    }
  };

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h1>Data Sources</h1>
          <p>Inspect ingested telemetry and push readings into the stream manually.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={loadReadings} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      {error ? <p className="form-error" role="alert">{error}</p> : null}

      <div className="stat-grid">
        {statsByType.slice(0, 4).map((stat) => (
          <StatCard
            key={stat.sensorType}
            label={`${stat.sensorType} readings`}
            value={stat.count.toLocaleString()}
            hint={stat.avg !== null ? `avg ${stat.avg} / min ${stat.min} / max ${stat.max} (recent window)` : "No readings in the recent window."}
            icon={stat.sensorType.slice(0, 4).toUpperCase()}
            accent={stat.sensorType === "temperature" ? "amber" : stat.sensorType === "humidity" ? "cyan" : stat.sensorType === "light" ? "green" : "violet"}
          />
        ))}
      </div>

      <div className="panel-grid">
        <section className="panel">
          <h2>Recent sensor readings</h2>
          <div className="table-toolbar">
            <label className="form-field inline">
              Sensor type
              <select value={typeFilter} onChange={(event) => { setTypeFilter(event.target.value); setPage(1); }}>
                <option value="all">All types</option>
                {SENSOR_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
            <span className="table-meta">{newestFirst.length} readings in window</span>
          </div>

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Sensor</th>
                  <th>Type</th>
                  <th>Location</th>
                  <th>Value</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr><td className="empty-state" colSpan={6}>{loading ? "Loading readings..." : "No readings match this filter yet."}</td></tr>
                ) : pageRows.map((reading) => (
                  <tr key={reading._id || `${reading.metadata?.sensorId}-${reading.timestamp}`}>
                    <td>{new Date(reading.timestamp).toLocaleString()}</td>
                    <td>{reading.metadata?.sensorId || "-"}</td>
                    <td><span className="badge badge-blue">{reading.metadata?.sensorType || "generic"}</span></td>
                    <td>{reading.metadata?.location || "Unknown"}</td>
                    <td>{readingValue(reading)} {reading.unit || ""}</td>
                    <td><span className={`badge badge-${reading.status === "critical" ? "red" : reading.status === "warning" ? "amber" : "green"}`}>{reading.status || "normal"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination">
            <button type="button" className="btn btn-secondary btn-small" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={currentPage <= 1}>
              Previous
            </button>
            <span>Page {currentPage} of {totalPages}</span>
            <button type="button" className="btn btn-secondary btn-small" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages}>
              Next
            </button>
          </div>
        </section>

        <section className="panel">
          <h2>Manual data injection</h2>
          <p className="panel-subtitle">POST /api/sensors/ingest - the reading is stored and broadcast over Socket.IO.</p>
          <form onSubmit={handleInject} noValidate>
            <label className="form-field">
              Sensor ID
              <input value={form.sensorId} onChange={(event) => setForm({ ...form, sensorId: event.target.value })} />
            </label>
            <label className="form-field">
              Sensor type
              <select value={form.sensorType} onChange={(event) => setForm({ ...form, sensorType: event.target.value })}>
                {SENSOR_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
            <label className="form-field">
              Location
              <input value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} />
            </label>
            <div className="form-row">
              <label className="form-field">
                Value
                <input type="number" step="any" value={form.value} onChange={(event) => setForm({ ...form, value: event.target.value })} />
              </label>
              <label className="form-field">
                Unit
                <input value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} />
              </label>
            </div>
            <button type="submit" className="btn btn-primary btn-block">Inject reading</button>
          </form>
          {formMessage ? <p className="workflow-message" role="status">{formMessage}</p> : null}
        </section>
      </div>
    </section>
  );
}

export default DataSourcesPage;
