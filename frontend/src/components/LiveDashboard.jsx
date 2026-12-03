import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function LiveDashboard({ readings = [] }) {
  const chartData = readings.slice(-20).map((reading, index) => ({
    time: index + 1,
    temperature: reading.temperature ?? reading.value,
    humidity: reading.humidity,
  }));

  return (
    <div style={{ padding: "20px", width: "100%" }}>
      <h2>Live Sensor Dashboard</h2>

      <div
        style={{
          width: "100%",
          height: "300px",
          background: "#fff",
          borderRadius: "10px",
          padding: "15px",
        }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="time" />
            <YAxis />
            <Tooltip />
            <Line
              type="monotone"
              dataKey="temperature"
              stroke="#ff7300"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="humidity"
              stroke="#3874ff"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default LiveDashboard;