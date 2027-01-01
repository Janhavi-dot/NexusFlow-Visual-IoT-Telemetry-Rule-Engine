import express from "express";
import mongoose from "mongoose";
import AlertHistory from "../models/AlertHistory.js";
import { sendMockSMS } from "../services/mockAlertService.js";

const router = express.Router();

const ALERT_TYPES = ["sms", "email", "push"];
const SENSOR_TYPES = ["temperature", "humidity", "motion", "light", "generic"];

function parsePagination(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.max(1, Math.min(100, Number.parseInt(query.limit, 10) || 10));
  return { page, limit, skip: (page - 1) * limit };
}

router.post("/mock-sms", async (req, res) => {
  try {
    const { message, sensorType, value, alertType } = req.body || {};

    if (typeof message !== "string" || !message.trim() || message.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "message must be a non-empty string of at most 1000 characters.",
      });
    }

    if (typeof sensorType !== "string" || !sensorType.trim() || typeof value !== "number" || !Number.isFinite(value)) {
      return res.status(400).json({ success: false, message: "sensorType must be a non-empty string and value must be a finite number." });
    }

    const normalizedSensorType = SENSOR_TYPES.includes(sensorType.trim().toLowerCase())
      ? sensorType.trim().toLowerCase()
      : "generic";
    const normalizedAlertType = ALERT_TYPES.includes(alertType) ? alertType : "sms";

    const alert = sendMockSMS({ message: message.trim(), sensorType: normalizedSensorType, value });

    const saved = await AlertHistory.create({
      sensorType: normalizedSensorType,
      value,
      message: message.trim(),
      alertType: normalizedAlertType,
      status: "sent",
      timestamp: new Date(alert.sentAt),
    });

    return res.status(201).json({
      success: true,
      message: "Mock SMS alert triggered",
      data: saved,
    });
  } catch (error) {
    console.error("Saving alert history failed:", error.message);
    const isValidationError = error.name === "ValidationError" || error.name === "CastError";
    return res.status(isValidationError ? 400 : 500).json({
      success: false,
      message: isValidationError ? "Alert payload is invalid." : "Could not record the alert.",
    });
  }
});

router.get("/", async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);

  const filter = {};
  if (req.query.type) {
    if (!ALERT_TYPES.includes(req.query.type)) {
      return res.status(400).json({ success: false, message: "type must be sms, email, or push." });
    }
    filter.alertType = req.query.type;
  }
  if (req.query.sensorType) {
    if (!SENSOR_TYPES.includes(req.query.sensorType)) {
      return res.status(400).json({ success: false, message: "Unsupported sensor type filter." });
    }
    filter.sensorType = req.query.sensorType;
  }
  if (req.query.since) {
    const since = new Date(req.query.since);
    if (Number.isNaN(since.getTime())) {
      return res.status(400).json({ success: false, message: "since must be a valid date." });
    }
    filter.timestamp = { $gte: since };
  }

  const [alerts, total, counts] = await Promise.all([
    AlertHistory.find(filter).sort({ timestamp: -1 }).skip(skip).limit(limit).lean(),
    AlertHistory.countDocuments(filter),
    AlertHistory.aggregate([
      { $group: { _id: "$alertType", count: { $sum: 1 } } },
      { $project: { _id: 0, alertType: "$_id", count: 1 } },
    ]),
  ]);

  const countMap = { sms: 0, email: 0, push: 0 };
  counts.forEach((entry) => {
    countMap[entry.alertType] = entry.count;
  });

  return res.json({
    success: true,
    data: alerts,
    counts: countMap,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
});

router.delete("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid alert id." });
  }
  const alert = await AlertHistory.findByIdAndDelete(req.params.id);
  if (!alert) return res.status(404).json({ success: false, message: "Alert not found." });
  return res.json({ success: true, message: "Alert deleted." });
});

export default router;
