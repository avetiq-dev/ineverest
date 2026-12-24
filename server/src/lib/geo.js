import geoip from "geoip-lite";
import { UAParser } from "ua-parser-js";
import { classifyUserAgent } from "./botDetect.js";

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
  const bot = classifyUserAgent(userAgent);
  return {
    browser,
    os,
    deviceType,
    country,
    visitorType: bot.type,
    botName: bot.name,
    botAgent: bot.agent,
    botCategory: bot.category,
    userAgent: String(userAgent || "").slice(0, 512) || null,
  };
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

// Setting.adCountries is a comma-separated list of ISO country codes the ads
// are restricted to (entered via the admin UI). Empty = no restriction.
export function parseAdCountries(raw) {
  return (raw || "")
    .split(/[\n,\s]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
}

// Ads (and their placeholders) are shown only to visitors whose geo-IP
// country is whitelisted. An unresolvable country ("Unknown") is not
// whitelisted, so it gets no ads whenever a whitelist is configured.
export function isAdCountryAllowed(rawAdCountries, country) {
  const list = parseAdCountries(rawAdCountries);
  if (list.length === 0) return true;
  return list.includes(country);
}
