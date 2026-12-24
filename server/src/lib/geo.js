import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import geoip from "geoip-lite";
import { Reader } from "maxmind";
import { UAParser } from "ua-parser-js";
import { classifyUserAgent } from "./botDetect.js";

// --- Client IP ---------------------------------------------------------------
// CF-Connecting-IP -> X-Forwarded-For -> socket address. Only the first hop of
// a list is used, and every candidate must be a valid IP (a malformed header
// falls through to the next source instead of being stored as-is).
// One address token -> validated IP or null (strips [v6]:port / v4:port and
// unwraps ::ffff:a.b.c.d).
function cleanToken(token) {
  let ip = String(token ?? "").trim();
  if (ip.startsWith("[")) ip = ip.slice(1, ip.indexOf("]")); // [v6]:port
  else if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(ip)) ip = ip.split(":")[0]; // v4:port
  if (ip.toLowerCase().startsWith("::ffff:") && net.isIPv4(ip.slice(7))) ip = ip.slice(7); // v4-mapped
  return net.isIP(ip) ? ip : null;
}

const isLocalPeer = (ip) =>
  ip === "::1" || /^127\./.test(ip) || /^10\./.test(ip) || /^192\.168\./.test(ip) || /^172\.(1[6-9]|2\d|3[01])\./.test(ip) || /^f[cd]/i.test(ip);

// Real visitor IP. Headers are client-controlled unless a proxy we run sets
// them, so:
//  - CF-Connecting-IP is only honoured when TRUST_CLOUDFLARE=1 (set it once the
//    site really sits behind Cloudflare; anyone can send this header otherwise);
//  - X-Forwarded-For is only honoured when the TCP peer is a local/private
//    proxy (our Apache). That proxy APPENDS the address it saw, so the
//    rightmost valid entry is the trustworthy one - the leftmost can be forged
//    by the visitor;
//  - otherwise the socket address (REMOTE_ADDR) is used.
export function clientIp(req) {
  const peer = cleanToken(req.socket?.remoteAddress) || "127.0.0.1";
  if (process.env.TRUST_CLOUDFLARE === "1") {
    const cf = cleanToken(String(req.headers["cf-connecting-ip"] ?? "").split(",")[0]);
    if (cf) return cf;
  }
  if (isLocalPeer(peer)) {
    const hops = String(req.headers["x-forwarded-for"] ?? "").split(",").map(cleanToken).filter(Boolean);
    if (hops.length) return hops[hops.length - 1];
  }
  return peer;
}

// --- Country lookup ----------------------------------------------------------
// Local MaxMind-format database (server/data/ip-country.mmdb, no network
// calls); geoip-lite's bundled data is the fallback for IPs it does not cover.
const MMDB_PATH = process.env.GEOIP_MMDB || path.join(path.dirname(fileURLToPath(import.meta.url)), "../../data/ip-country.mmdb");
let mmdb = null;
try {
  mmdb = new Reader(fs.readFileSync(MMDB_PATH));
} catch (err) {
  console.warn(`GeoIP: ${MMDB_PATH} not loaded (${err.code || err.message}); using geoip-lite only`);
}

export function lookupCountry(ip) {
  if (!ip) return null;
  try {
    const code = mmdb?.get(ip)?.country?.iso_code;
    if (code) return code;
  } catch {
    // invalid address for the reader - fall through
  }
  return geoip.lookup(ip)?.country || null;
}

export function parseRequestMeta(ip, userAgent) {
  const parser = new UAParser(userAgent || "");
  const browser = parser.getBrowser().name || "Unknown";
  const os = parser.getOS().name || "Unknown";
  const deviceType = parser.getDevice().type || "desktop";
  const country = lookupCountry(ip) || "Unknown";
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
