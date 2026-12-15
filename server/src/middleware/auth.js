import { SESSION_COOKIE_NAME, verifySessionToken } from "../lib/token.js";

export function requireAuth(req, res, next) {
  const token = req.cookies?.[SESSION_COOKIE_NAME];
  if (!token || !verifySessionToken(token)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}
