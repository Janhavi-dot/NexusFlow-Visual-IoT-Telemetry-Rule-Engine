import express from "express";
import mongoose from "mongoose";
import SensorReading from "../models/SensorReading.js";
import AlertHistory from "../models/AlertHistory.js";
import Workflow from "../models/Workflow.js";
import ExecutionLog from "../models/ExecutionLog.js";

const router = express.Router();

const startOfDay = () => {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now;
};

router.get("/summary", async (_req, res) => {
  const [totalReadings, totalAlerts, totalWorkflows, totalExecutions, alertsToday, readingsToday] =
    await Promise.all([
      SensorReading.countDocuments({}),
      AlertHistory.countDocuments({}),
      Workflow.countDocuments({}),
      ExecutionLog.countDocuments({}),
      AlertHistory.countDocuments({ timestamp: { $gte: startOfDay() } }),
      SensorReading.countDocuments({ timestamp: { $gte: startOfDay() } }),
    ]);

  const latestReading = await SensorReading.findOne({}).sort({ timestamp: -1 }).lean();

  return res.json({
    success: true,
    data: {
      totalReadings,
      totalAlerts,
      totalWorkflows,
      totalExecutions,
      alertsToday,
      readingsToday,
      uptimeSeconds: Math.round(process.uptime()),
      lastReadingAt: latestReading ? latestReading.timestamp : null,
    },
  });
});

router.get("/sensor-stats", async (_req, res) => {
  const stats = await SensorReading.aggregate([
    {
      $group: {
        _id: "$metadata.sensorType",
        count: { $sum: 1 },
        avgValue: { $avg: "$value" },
        minValue: { $min: "$value" },
        maxValue: { $max: "$value" },
        lastReadingAt: { $max: "$timestamp" },
      },
    },
    {
      $project: {
        _id: 0,
        sensorType: { $ifNull: ["$_id", "generic"] },
        count: 1,
        avgValue: 1,
        minValue: 1,
        maxValue: 1,
        lastReadingAt: 1,
      },
    },
    { $sort: { sensorType: 1 } },
  ]);

  return res.json({ success: true, data: stats });
});

router.get("/readings-over-time", async (req, res) => {
  const hours = Math.max(1, Math.min(168, Number.parseInt(req.query.hours, 10) || 24));
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);

  const buckets = await SensorReading.aggregate([
    { $match: { timestamp: { $gte: since } } },
    {
      $group: {
        _id: {
          $dateToString: { format: "%Y-%m-%dT%H", date: "$timestamp" },
        },
        count: { $sum: 1 },
        avgValue: { $avg: "$value" },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const bucketMap = new Map(buckets.map((bucket) => [bucket._id, bucket]));

  const series = [];
  for (let index = hours - 1; index >= 0; index -= 1) {
    const slot = new Date(Date.now() - index * 60 * 60 * 1000);
    slot.setMinutes(0, 0, 0);
    const key = `${slot.toISOString().slice(0, 13)}`;
    const bucket = bucketMap.get(key);
    series.push({
      hour: slot.toISOString().slice(11, 16),
      hourLabel: slot.toISOString().slice(0, 16) + "Z",
      count: bucket ? bucket.count : 0,
      avgValue: bucket && Number.isFinite(bucket.avgValue) ? Number(bucket.avgValue.toFixed(2)) : null,
    });
  }

  return res.json({ success: true, data: { hours, series } });
});

export default router;
