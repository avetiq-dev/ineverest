import crypto from "crypto";

export const SESSION_COOKIE_NAME = "admin_session";

function getSecret() {
  return process.env.SESSION_SECRET || "insecure-dev-secret";
}

function sign(value) {
  return crypto.createHmac("sha256", getSecret()).update(value).digest("hex");
}

function base64urlEncode(text) {
  return Buffer.from(text, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64urlDecode(encoded) {
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "===".slice((base64.length + 3) % 4);
  return Buffer.from(padded, "base64").toString("utf8");
}

export function createSessionToken(username, tenant) {
  const payload = `${username}.${tenant}.${Date.now()}`;
  const signature = sign(payload);
  return base64urlEncode(`${payload}.${signature}`);
}

// Returns { username, tenant } on success, or false if the token is missing,
// malformed, or fails signature verification.
export function verifySessionToken(token) {
  try {
    const decoded = base64urlDecode(token);
    const parts = decoded.split(".");
    if (parts.length !== 4) return false;
    const [username, tenant, timestamp, signature] = parts;
    const expected = sign(`${username}.${tenant}.${timestamp}`);
    if (signature.length !== expected.length) return false;
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return false;
    return { username, tenant };
  } catch {
    return false;
  }
}

export function checkCredentials(username, password) {
  const validUser = process.env.ADMIN_USERNAME || "admin";
  const validPass = process.env.ADMIN_PASSWORD || "admin";
  return username === validUser && password === validPass;
}
