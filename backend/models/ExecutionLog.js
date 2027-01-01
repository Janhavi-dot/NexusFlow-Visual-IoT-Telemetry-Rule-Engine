import mongoose from "mongoose";

const executionLogSchema = new mongoose.Schema(
  {
    workflowId: {
      type: String,
      default: "",
      maxlength: 120,
    },

    workflowName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120,
    },

    logs: {
      type: [String],
      default: [],
    },

    status: {
      type: String,
      enum: ["running", "completed", "failed"],
      default: "completed",
    },

    startedAt: {
      type: Date,
      default: Date.now,
    },

    endedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true, versionKey: false }
);

executionLogSchema.index({ createdAt: -1 });

export default mongoose.model("ExecutionLog", executionLogSchema, "execution_logs");
