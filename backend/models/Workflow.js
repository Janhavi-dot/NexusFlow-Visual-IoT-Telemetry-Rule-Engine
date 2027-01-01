import mongoose from "mongoose";

const workflowSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    nodes: { type: [mongoose.Schema.Types.Mixed], required: true, default: [] },
    edges: { type: [mongoose.Schema.Types.Mixed], required: true, default: [] },
  },
  { timestamps: true, versionKey: false }
);

export default mongoose.model("Workflow", workflowSchema, "workflows");
