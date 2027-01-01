import express from "express";
import SensorReading from "../models/SensorReading.js";

const router = express.Router();

router.get("/recent", async (req, res) => {
  const limit = Math.max(1, Math.min(500, Number.parseInt(req.query.limit, 10) || 100));
  const filter = {};
  if (req.query.type) {
    const allowedTypes = ["temperature", "humidity", "motion", "light", "generic"];
    if (!allowedTypes.includes(req.query.type)) return res.status(400).json({ success: false, message: "Unsupported sensor type." });
    filter["metadata.sensorType"] = req.query.type;
  }
  if (req.query.sensorId) filter["metadata.sensorId"] = String(req.query.sensorId).slice(0, 120);
  const readings = await SensorReading.find(filter).sort({ timestamp: -1 }).limit(limit).lean();
  return res.json({ success: true, data: readings.reverse() });
});

// POST: Receive and save sensor data
router.post("/ingest", async (req, res) => {
  try {
    const {
      sensorId,
      sensorType,
      location,
      temperature,
      humidity,
      value,
      unit,
      status,
    } = req.body || {};

    const allowedTypes = ["temperature", "humidity", "motion", "light", "generic"];
    if (typeof sensorId !== "string" || !sensorId.trim()) {
      return res.status(400).json({
        success: false,
        message: "sensorId must be a non-empty string.",
      });
    }

    if (!allowedTypes.includes(sensorType)) {
      return res.status(400).json({ success: false, message: `sensorType must be one of: ${allowedTypes.join(", ")}.` });
    }

    if (typeof value !== "number" || !Number.isFinite(value)) {
      return res.status(400).json({ success: false, message: "value must be a finite number." });
    }

    for (const [field, fieldValue] of Object.entries({ temperature, humidity })) {
      if (fieldValue !== undefined && (typeof fieldValue !== "number" || !Number.isFinite(fieldValue))) {
        return res.status(400).json({ success: false, message: `${field} must be a finite number when provided.` });
      }
    }

    // Save sensor reading
    const reading = await SensorReading.create({
      metadata: {
        sensorId: sensorId.trim(),
        sensorType,
        location,
      },
      temperature,
      humidity,
      value,
      unit,
      status,
      timestamp: new Date(),
    });

    // Broadcast live sensor reading
    const io = req.app.get("io");
    io.emit("sensor-data", reading);

    return res.status(201).json({
      success: true,
      message: "Sensor reading saved successfully",
      data: reading,
    });
  } catch (error) {
    console.error("Sensor ingest failed:", error.message);
    const isValidationError = error.name === "ValidationError" || error.name === "CastError";
    return res.status(isValidationError ? 400 : 500).json({
      success: false,
      message: isValidationError ? "Sensor reading did not match the expected format." : "Could not save sensor reading.",
    });
  }
});

export default router;
