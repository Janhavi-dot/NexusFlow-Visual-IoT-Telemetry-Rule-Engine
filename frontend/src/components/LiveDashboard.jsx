import {
  LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

const TOOLTIP_STYLE = {
  background: "#ffffff",
  border: "1px solid #e5e7eb",
  color: "#111111",
  borderRadius: 8,
  fontSize: 12,
};

function LiveDashboard({ readings = [] }) {
  const chartData = readings
    .filter((r) => {
      const t = (r.metadata?.sensorType || r.sensorType || "").toLowerCase();
      return t === "temperature" || t === "humidity";
    })
    .slice(-20)
    .map((r, i) => {
      const t = (r.metadata?.sensorType || r.sensorType || "").toLowerCase();
      const v = r.value ?? (t === "temperature" ? r.temperature : r.humidity);
      return {
        time: r.timestamp ? new Date(r.timestamp).toLocaleTimeString() : i + 1,
        temperature: t === "temperature" ? v : null,
        humidity:    t === "humidity"    ? v : null,
      };
    });

  return (
    <div style={{ padding: "20px", width: "100%" }}>
      <h2 style={{ color: "var(--text)" }}>Live Sensor Dashboard</h2>

      {chartData.length === 0 ? (
        <p className="empty-state">
          Temperature and humidity readings will appear here when telemetry arrives.
        </p>
      ) : (
        <div style={{ width: "100%", height: 300, marginTop: 14 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" />
              <XAxis dataKey="time" stroke="#6b7280" tick={{ fontSize: 11 }} />
              <YAxis stroke="#6b7280" tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Line type="monotone" dataKey="temperature" stroke="#d97706" strokeWidth={2} dot={false} connectNulls />
              <Line type="monotone" dataKey="humidity"    stroke="#3b82f6" strokeWidth={2} dot={false} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export default LiveDashboard;
