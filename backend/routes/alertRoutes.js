import express from "express";
import { sendMockSMS } from "../services/mockAlertService.js";

const router = express.Router();

router.post("/mock-sms", (req, res) => {
  const { message, sensorType, value } = req.body;

  if (!message || !sensorType || value === undefined) {
    return res.status(400).json({
      success: false,
      message: "message, sensorType and value are required",
    });
  }

  const alert = sendMockSMS({ message, sensorType, value });

  return res.status(200).json({
    success: true,
    message: "Mock SMS alert triggered",
    data: alert,
  });
});

export default router;