import express from "express";
import mongoose from "mongoose";
import Workflow from "../models/Workflow.js";

const router = express.Router();

function validateGraph(nodes, edges) {
  if (!Array.isArray(nodes) || !Array.isArray(edges)) return "nodes and edges must be arrays.";
  if (nodes.length > 500 || edges.length > 1000) return "A workflow can contain at most 500 nodes and 1000 connections.";
  const ids = new Set();
  for (const node of nodes) {
    if (!node || typeof node.id !== "string" || !node.id || ids.has(node.id) || !node.position || !node.data) {
      return "Each node needs a unique id, position, and data object.";
    }
    ids.add(node.id);
  }
  for (const edge of edges) {
    if (!edge || typeof edge.id !== "string" || !ids.has(edge.source) || !ids.has(edge.target)) {
      return "Each connection must have an id and refer to existing nodes.";
    }
  }
  return null;
}

router.get("/", async (_req, res) => {
  const workflows = await Workflow.find({}, "name nodes edges createdAt updatedAt")
    .sort({ updatedAt: -1 })
    .lean();
  res.json({ success: true, data: workflows });
});

router.get("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid workflow id." });
  const workflow = await Workflow.findById(req.params.id).lean();
  if (!workflow) return res.status(404).json({ success: false, message: "Workflow not found." });
  res.json({ success: true, data: workflow });
});

router.post("/", async (req, res) => {
  const { name, nodes, edges } = req.body || {};
  if (typeof name !== "string" || !name.trim() || name.trim().length > 80) {
    return res.status(400).json({ success: false, message: "Workflow name must be 1 to 80 characters." });
  }
  const graphError = validateGraph(nodes, edges);
  if (graphError) return res.status(400).json({ success: false, message: graphError });
  const workflow = await Workflow.create({ name: name.trim(), nodes, edges });
  return res.status(201).json({ success: true, data: workflow });
});

router.put("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid workflow id." });
  const { name, nodes, edges } = req.body || {};
  if (typeof name !== "string" || !name.trim() || name.trim().length > 80) {
    return res.status(400).json({ success: false, message: "Workflow name must be 1 to 80 characters." });
  }
  const graphError = validateGraph(nodes, edges);
  if (graphError) return res.status(400).json({ success: false, message: graphError });
  const workflow = await Workflow.findByIdAndUpdate(
    req.params.id,
    { name: name.trim(), nodes, edges },
    { new: true, runValidators: true }
  );
  if (!workflow) return res.status(404).json({ success: false, message: "Workflow not found." });
  return res.json({ success: true, data: workflow });
});

router.delete("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid workflow id." });
  const workflow = await Workflow.findByIdAndDelete(req.params.id);
  if (!workflow) return res.status(404).json({ success: false, message: "Workflow not found." });
  return res.json({ success: true, message: "Workflow deleted." });
});

export default router;
