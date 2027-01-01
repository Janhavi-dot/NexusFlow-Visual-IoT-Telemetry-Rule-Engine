import express from "express";
import Settings from "../models/Settings.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

router.get("/", async (_req, res) => {
  const settings = await Settings.getSingleton();
  return res.json({ success: true, data: settings });
});

router.put("/", requireAuth, async (req, res) => {
  const { mockDelay, alertThreshold, temperatureUnit, alertTypes } = req.body || {};

  const update = {};

  if (mockDelay !== undefined) {
    const delay = Number(mockDelay);
    if (!Number.isFinite(delay) || delay < 100 || delay > 600000) {
      return res.status(400).json({ success: false, message: "mockDelay must be a number between 100 and 600000 ms." });
    }
    update.mockDelay = Math.round(delay);
  }

  if (alertThreshold !== undefined) {
    const threshold = Number(alertThreshold);
    if (!Number.isFinite(threshold) || threshold < -1000 || threshold > 1000) {
      return res.status(400).json({ success: false, message: "alertThreshold must be a number between -1000 and 1000." });
    }
    update.alertThreshold = threshold;
  }

  if (temperatureUnit !== undefined) {
    if (!["C", "F"].includes(temperatureUnit)) {
      return res.status(400).json({ success: false, message: "temperatureUnit must be C or F." });
    }
    update.temperatureUnit = temperatureUnit;
  }

  if (alertTypes !== undefined) {
    if (typeof alertTypes !== "object" || alertTypes === null || Array.isArray(alertTypes)) {
      return res.status(400).json({ success: false, message: "alertTypes must be an object." });
    }
    update.alertTypes = {};
    for (const type of ["sms", "email", "push"]) {
      if (alertTypes[type] !== undefined && typeof alertTypes[type] !== "boolean") {
        return res.status(400).json({ success: false, message: `alertTypes.${type} must be a boolean.` });
      }
      update.alertTypes[type] = Boolean(alertTypes[type]);
    }
  }

  if (!Object.keys(update).length) {
    return res.status(400).json({ success: false, message: "Provide at least one setting to update." });
  }

  const settings = await Settings.findOneAndUpdate(
    { key: "app" },
    { $set: update },
    { new: true, runValidators: true, upsert: true, setDefaultsOnInsert: true }
  );

  return res.json({ success: true, message: "Settings updated.", data: settings });
});

export default router;
