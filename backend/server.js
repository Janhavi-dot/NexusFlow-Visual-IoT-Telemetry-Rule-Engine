import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import sensorRoutes from "./routes/sensorRoutes.js";
import alertRoutes from "./routes/alertRoutes.js";
import workflowRoutes from "./routes/workflowRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import executionRoutes from "./routes/executionRoutes.js";
import settingsRoutes from "./routes/settingsRoutes.js";
import { authenticate } from "./middleware/auth.js";
import { createServer } from "http";
import { Server } from "socket.io";
import mongoose from "mongoose";

dotenv.config();

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 5000;
const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173,http://localhost:4173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

if (!process.env.JWT_SECRET) {
  console.warn("JWT_SECRET is missing from the environment; auth routes will fail to sign tokens.");
}

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
  },
});

app.set("io", io);

// Middleware
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "1mb" }));
app.use(authenticate);
app.use("/api/auth", authRoutes);
app.use("/api/sensors", sensorRoutes);
app.use("/api/alerts", alertRoutes);
app.use("/api/workflows", workflowRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/executions", executionRoutes);
app.use("/api/settings", settingsRoutes);

// Default route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to NexusFlow API!",
    project: "Visual IoT Telemetry & Rule Engine",
    status: "Backend is running",
  });
});

// Health check route
app.get("/health", (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;
  res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    message: databaseConnected ? "NexusFlow server and database are healthy." : "NexusFlow server is running, but the database is unavailable.",
    services: { database: databaseConnected ? "connected" : "disconnected" },
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Request body must contain valid JSON." });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "Request body exceeds the 1 MB limit." });
  }
  console.error("Unhandled API error:", error.message);
  return res.status(500).json({ success: false, message: "Unexpected server error." });
});

// Socket.IO connection
io.on("connection", (socket) => {
  console.log("Socket client connected:", socket.id);

  socket.on("disconnect", () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

// Start server
const startServer = async () => {
  try {
    await connectDB();
    server.listen(PORT, () => console.log(`NexusFlow backend running on port ${PORT}`));
  } catch {
    process.exitCode = 1;
  }
};

startServer();
