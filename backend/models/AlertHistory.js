import mongoose from "mongoose";

const alertHistorySchema = new mongoose.Schema(
  {
    sensorType: {
      type: String,
      required: true,
      enum: ["temperature", "humidity", "motion", "light", "generic"],
    },

    value: {
      type: Number,
      required: true,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    alertType: {
      type: String,
      enum: ["sms", "email", "push"],
      default: "sms",
    },

    status: {
      type: String,
      enum: ["sent", "failed", "pending"],
      default: "sent",
    },

    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { versionKey: false }
);

alertHistorySchema.index({ timestamp: -1 });
alertHistorySchema.index({ alertType: 1, timestamp: -1 });

export default mongoose.model("AlertHistory", alertHistorySchema, "alert_history");
