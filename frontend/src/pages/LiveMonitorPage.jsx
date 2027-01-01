import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import socket from "../socket/socket";
import { apiRequest } from "../hooks/useApi";

const SERIES = [
  { type: "temperature", color: "#f59e0b", label: "Temperature" },
  { type: "humidity", color: "#38bdf8", label: "Humidity" },
  { type: "motion", color: "#8b5cf6", label: "Motion" },
  { type: "light", color: "#16a34a", label: "Light" },
];

const CHART_WINDOW = 40;

function readingValue(reading) {
  const type = reading.metadata?.sensorType || reading.sensorType || "";
  if (reading.value !== undefined && reading.value !== null) return reading.value;
  if (type === "temperature") return reading.temperature;
  if (type === "humidity") return reading.humidity;
  return undefined;
}

function LiveMonitorPage() {
  const [readings, setReadings] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState(socket.connected ? "Connected" : "Connecting...");
  const [seedError, setSeedError] = useState("");

  useEffect(() => {
    apiRequest("/api/sensors/recent?limit=200")
      .then((response) => setReadings(response.data || []))
      .catch((error) => setSeedError(error.message));
  }, []);

  useEffect(() => {
    const handleSensorData = (reading) => {
      setReadings((prev) => [...prev.slice(-499), reading]);
    };
    const handleConnect = () => setConnectionStatus("Connected");
    const handleDisconnect = () => setConnectionStatus("Disconnected");

    socket.on("sensor-data", handleSensorData);
    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);

    return () => {
      socket.off("sensor-data", handleSensorData);
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
    };
  }, []);

  const charts = useMemo(
    () =>
      SERIES.map(({ type, color, label }) => {
        const data = readings
          .filter((reading) => (reading.metadata?.sensorType || reading.sensorType) === type)
          .slice(-CHART_WINDOW)
          .map((reading) => ({
            time: new Date(reading.timestamp).toLocaleTimeString(),
            value: readingValue(reading),
          }));
        return { type, color, label, data };
      }),
    [readings]
  );

  const latestReadings = useMemo(() => [...readings].reverse().slice(0, 20), [readings]);

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h1>Live Monitor</h1>
          <p>Real-time telemetry streamed over Socket.IO.</p>
        </div>
        <span className={`connection-pill ${connectionStatus === "Connected" ? "ok" : connectionStatus === "Disconnected" ? "bad" : ""}`}>
          <span className={`status-dot ${connectionStatus === "Connected" ? "" : connectionStatus === "Disconnected" ? "red" : "amber"}`} aria-hidden="true" />
          Socket: {connectionStatus}
        </span>
      </header>

      {seedError ? <p className="form-error" role="alert">Could not load recent history: {seedError}</p> : null}

      <div className="chart-grid">
        {charts.map((chart) => (
          <section className="panel chart-panel" key={chart.type}>
            <h2>{chart.label}</h2>
            {chart.data.length === 0 ? (
              <p className="empty-state">No {chart.type} readings yet. Charts fill as telemetry arrives.</p>
            ) : (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chart.data}>
                    <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" />
                    <XAxis dataKey="time" stroke="#9ca3af" tick={{ fontSize: 11 }} />
                    <YAxis stroke="#9ca3af" tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: "#ffffff", border: "1px solid #e5e7eb", color: "#111111", borderRadius: 8 }} />
                    <Line type="monotone" dataKey="value" stroke={chart.color} strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        ))}
      </div>

      <section className="panel">
        <h2>Latest readings</h2>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Sensor</th>
                <th>Type</th>
                <th>Value</th>
                <th>Unit</th>
              </tr>
            </thead>
            <tbody>
              {latestReadings.length === 0 ? (
                <tr><td className="empty-state" colSpan={5}>Waiting for live telemetry...</td></tr>
              ) : latestReadings.map((reading) => (
                <tr key={reading._id || `${reading.metadata?.sensorId}-${reading.timestamp}`}>
                  <td>{new Date(reading.timestamp).toLocaleTimeString()}</td>
                  <td>{reading.metadata?.sensorId || "-"}</td>
                  <td><span className="badge badge-blue">{reading.metadata?.sensorType || "generic"}</span></td>
                  <td>{readingValue(reading)}</td>
                  <td>{reading.unit || ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}

export default LiveMonitorPage;
