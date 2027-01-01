import mongoose from "mongoose";

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "app",
      unique: true,
    },

    mockDelay: {
      type: Number,
      default: 3000,
      min: 100,
      max: 600000,
    },

    alertThreshold: {
      type: Number,
      default: 30,
      min: -1000,
      max: 1000,
    },

    temperatureUnit: {
      type: String,
      enum: ["C", "F"],
      default: "C",
    },

    alertTypes: {
      sms: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      push: { type: Boolean, default: false },
    },
  },
  { timestamps: true, versionKey: false }
);

settingsSchema.statics.getSingleton = async function getSingleton() {
  const existing = await this.findOne({ key: "app" });
  if (existing) return existing;
  return this.create({ key: "app" });
};

export default mongoose.model("Settings", settingsSchema, "app_settings");
