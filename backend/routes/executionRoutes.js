import express from "express";
import mongoose from "mongoose";
import ExecutionLog from "../models/ExecutionLog.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

function parsePagination(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.max(1, Math.min(100, Number.parseInt(query.limit, 10) || 10));
  return { page, limit, skip: (page - 1) * limit };
}

router.post("/", requireAuth, async (req, res) => {
  try {
    const { workflowId, workflowName, logs, status, startedAt, endedAt } = req.body || {};

    if (typeof workflowName !== "string" || !workflowName.trim() || workflowName.trim().length > 120) {
      return res.status(400).json({ success: false, message: "workflowName must be 1 to 120 characters." });
    }

    const allowedStatuses = ["running", "completed", "failed"];
    if (status !== undefined && !allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: `status must be one of: ${allowedStatuses.join(", ")}.` });
    }

    let normalizedLogs = [];
    if (logs !== undefined) {
      if (!Array.isArray(logs)) {
        return res.status(400).json({ success: false, message: "logs must be an array of strings." });
      }
      normalizedLogs = logs
        .filter((entry) => typeof entry === "string" && entry.trim())
        .slice(0, 200)
        .map((entry) => entry.trim().slice(0, 500));
    }

    const execution = await ExecutionLog.create({
      workflowId: typeof workflowId === "string" ? workflowId.slice(0, 120) : "",
      workflowName: workflowName.trim(),
      logs: normalizedLogs,
      status: status || "completed",
      startedAt: startedAt ? new Date(startedAt) : undefined,
      endedAt: endedAt ? new Date(endedAt) : undefined,
    });

    return res.status(201).json({
      success: true,
      message: "Execution log saved.",
      data: execution,
    });
  } catch (error) {
    console.error("Saving execution log failed:", error.message);
    const isValidationError = error.name === "ValidationError" || error.name === "CastError";
    return res.status(isValidationError ? 400 : 500).json({
      success: false,
      message: isValidationError ? "Execution log payload is invalid." : "Could not save the execution log.",
    });
  }
});

router.get("/", async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);

  const filter = {};
  if (req.query.status) {
    if (!["running", "completed", "failed"].includes(req.query.status)) {
      return res.status(400).json({ success: false, message: "Unsupported status filter." });
    }
    filter.status = req.query.status;
  }
  if (req.query.workflowId && mongoose.isValidObjectId(req.query.workflowId)) {
    filter.workflowId = req.query.workflowId;
  }

  const [executions, total] = await Promise.all([
    ExecutionLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ExecutionLog.countDocuments(filter),
  ]);

  return res.json({
    success: true,
    data: executions,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
});

export default router;
