import express from "express";
import User from "../models/User.js";
import { requireAuth, signToken } from "../middleware/auth.js";

const router = express.Router();

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body || {};

    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80) {
      return res.status(400).json({ success: false, message: "name must be 2 to 80 characters." });
    }
    if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      return res.status(400).json({ success: false, message: "email must be a valid address." });
    }
    if (typeof password !== "string" || password.length < 8 || password.length > 128) {
      return res.status(400).json({ success: false, message: "password must be 8 to 128 characters." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      return res.status(409).json({ success: false, message: "An account with this email already exists." });
    }

    const user = await User.create({ name: name.trim(), email: normalizedEmail, password });
    const token = signToken(user);

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      data: { token, user: publicUser(user) },
    });
  } catch (error) {
    console.error("Registration failed:", error.message);
    const isValidationError = error.name === "ValidationError" || error.code === 11000;
    return res.status(isValidationError ? 400 : 500).json({
      success: false,
      message: isValidationError ? "Registration details are invalid." : "Could not create the account.",
    });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      return res.status(400).json({ success: false, message: "email must be a valid address." });
    }
    if (typeof password !== "string" || !password) {
      return res.status(400).json({ success: false, message: "password must be a non-empty string." });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    const token = signToken(user);
    return res.status(200).json({
      success: true,
      message: "Logged in successfully.",
      data: { token, user: publicUser(user) },
    });
  } catch (error) {
    console.error("Login failed:", error.message);
    return res.status(500).json({ success: false, message: "Could not sign you in." });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ success: false, message: "Account no longer exists." });
  return res.json({ success: true, data: { user: publicUser(user) } });
});

export default router;
