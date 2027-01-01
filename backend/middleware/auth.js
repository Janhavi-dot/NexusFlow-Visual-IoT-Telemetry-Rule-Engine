import jwt from "jsonwebtoken";

function readToken(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token || null;
}

// Attaches req.user when a valid token is present, but never blocks the request.
export function authenticate(req, _res, next) {
  const token = readToken(req);
  if (!token) return next();

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.id };
  } catch {
    // Invalid or expired tokens are ignored so public endpoints keep working.
  }
  return next();
}

// Blocks the request when no valid token is present.
export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  return next();
}

export function signToken(user) {
  return jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, { expiresIn: "7d" });
}
