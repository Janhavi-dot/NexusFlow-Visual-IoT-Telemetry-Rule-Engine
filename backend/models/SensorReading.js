

import mongoose from "mongoose";

const sensorReadingSchema = new mongoose.Schema(
  {
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },

    metadata: {
      sensorId: {
        type: String,
        required: true,
      },

      sensorType: {
        type: String,
        required: true,
        enum: ["temperature", "humidity", "motion", "light", "generic"],
      },

      location: {
        type: String,
        default: "Unknown",
      },
    },

    temperature: Number,

    humidity: Number,

    value: {
      type: Number,
      required: true,
    },

    unit: {
      type: String,
      default: "unit",
    },

    status: {
      type: String,
      enum: ["normal", "warning", "critical"],
      default: "normal",
    },
  },
  {
    versionKey: false,
  }
);

sensorReadingSchema.index({ timestamp: -1 });
sensorReadingSchema.index({ "metadata.sensorType": 1, timestamp: -1 });

const SensorReading = mongoose.model(
  "SensorReading",
  sensorReadingSchema,
  "sensor_readings"
);

export default SensorReading;
