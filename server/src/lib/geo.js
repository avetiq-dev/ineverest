import geoip from "geoip-lite";
import { UAParser } from "ua-parser-js";

export function extractIp(forwardedFor, realIp, remoteAddr) {
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  if (realIp) return realIp.trim();
  return remoteAddr || "127.0.0.1";
}

export function parseRequestMeta(ip, userAgent) {
  const parser = new UAParser(userAgent || "");
  const browser = parser.getBrowser().name || "Unknown";
  const os = parser.getOS().name || "Unknown";
  const deviceType = parser.getDevice().type || "desktop";
  const geo = geoip.lookup(ip);
  const country = geo?.country || "Unknown";
  return { browser, os, deviceType, country };
}

// Setting.blacklistedIps is one IP per line (entered via the admin UI).
export function parseBlacklistedIps(raw) {
  return (raw || "")
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function isBlacklistedIp(db, ip) {
  const [rows] = await db.query("SELECT blacklistedIps FROM Setting WHERE id = 'singleton' LIMIT 1");
  return parseBlacklistedIps(rows[0]?.blacklistedIps).includes(ip);
}
