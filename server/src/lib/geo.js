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
