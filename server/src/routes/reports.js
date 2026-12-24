import { Router } from "express";
import { BOT_CATEGORIES } from "../lib/botDetect.js";
import { yerevanDateDaysAgoSql } from "../lib/time.js";

// Admin analytics. Mounted under /api/admin/reports (after requireAuth).
// All dates are Asia/Yerevan wall-clock (see lib/time.js).
export const reportsRouter = Router();

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const HUMAN = "(visitorType IS NULL OR visitorType = 'human')";
const BOT = "visitorType = 'bot'";

function typeClause(type) {
  if (type === "bots") return BOT;
  if (type === "all") return "1=1";
  return HUMAN;
}

function parseDay(s) {
  return new Date(`${s}T00:00:00Z`);
}
function fmtDay(d) {
  return d.toISOString().slice(0, 10);
}
function addDays(s, n) {
  return fmtDay(new Date(parseDay(s).getTime() + n * DAY_MS));
}

// Resolves ?from=&to= (inclusive days) into SQL bounds + the equally long
// period right before it, used for "vs previous period" deltas.
export function resolveRange(query) {
  const today = yerevanDateDaysAgoSql(0);
  let to = DATE_RE.test(query.to || "") ? query.to : today;
  let from = DATE_RE.test(query.from || "") ? query.from : addDays(to, -6);
  if (from > to) [from, to] = [to, from];
  let days = Math.round((parseDay(to) - parseDay(from)) / DAY_MS) + 1;
  if (days > 366) {
    from = addDays(to, -365);
    days = 366;
  }
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(prevTo, -(days - 1));
  return {
    from,
    to,
    days,
    start: `${from} 00:00:00`,
    end: `${addDays(to, 1)} 00:00:00`,
    prevStart: `${prevFrom} 00:00:00`,
    prevEnd: `${from} 00:00:00`,
    hourly: days <= 2,
  };
}

function bucketKeys(range) {
  const keys = [];
  if (range.hourly) {
    for (let d = 0; d < range.days; d++) {
      const day = addDays(range.from, d);
      for (let h = 0; h < 24; h++) keys.push(`${day} ${String(h).padStart(2, "0")}:00`);
    }
  } else {
    for (let d = 0; d < range.days; d++) keys.push(addDays(range.from, d));
  }
  return keys;
}

const bucketExpr = (range) => (range.hourly ? "DATE_FORMAT(createdAt, '%Y-%m-%d %H:00')" : "DATE_FORMAT(createdAt, '%Y-%m-%d')");

export function pct(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;
}

// --- Referrer classification ------------------------------------------------

const SOURCE_RULES = [
  [/(^|\.)(l|m|lm|web|mbasic)?\.?facebook\.com$|(^|\.)fb\.com$|(^|\.)fb\.me$|^l\.facebook\.com$/, "Facebook"],
  [/(^|\.)instagram\.com$|^l\.instagram\.com$/, "Instagram"],
  [/(^|\.)google\.[a-z.]+$|(^|\.)googleusercontent\.com$|^com\.google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)yandex\.[a-z.]+$|(^|\.)ya\.ru$/, "Yandex"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)yahoo\.com$/, "Yahoo"],
  [/(^|\.)t\.me$|(^|\.)telegram\.org$|(^|\.)web\.telegram\.org$/, "Telegram"],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, "X / Twitter"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
  [/(^|\.)(vk\.com|away\.vk\.com)$/, "VK"],
  [/(^|\.)(ok\.ru)$/, "OK.ru"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)reddit\.com$/, "Reddit"],
  [/(^|\.)(pinterest\.[a-z.]+)$/, "Pinterest"],
  [/(^|\.)linkedin\.com$/, "LinkedIn"],
];

export function classifyReferrer(referrer, ownHost) {
  if (!referrer) return "Direct / none";
  let host;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return "Direct / none";
  }
  if (ownHost && (host === ownHost || host.endsWith(`.${ownHost}`) || host === `www.${ownHost}`)) return "Internal";
  if (host === "localhost" || host.startsWith("127.")) return "Internal";
  for (const [re, name] of SOURCE_RULES) if (re.test(host)) return name;
  return host.replace(/^www\./, "");
}

export function ownHostOf(req) {
  const h = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].split(":")[0].toLowerCase();
  return h.replace(/^www\./, "");
}

// --- Overview (humans focus) -------------------------------------------------

reportsRouter.get("/overview", async (req, res) => {
  const range = resolveRange(req.query);
  const type = ["humans", "bots", "all"].includes(req.query.type) ? req.query.type : "humans";
  const tc = typeClause(type);
  const db = req.db;
  const win = [range.start, range.end];

  // Totals for the period and the previous period, split by visitor type.
  const totalsFor = async (s, e) => {
    const [v] = await db.query(
      `SELECT COALESCE(visitorType,'human') AS t, COUNT(*) AS c, COUNT(DISTINCT visitorId) AS u
       FROM Visit WHERE createdAt >= ? AND createdAt < ? GROUP BY t`,
      [s, e]
    );
    const [c] = await db.query(
      `SELECT COALESCE(visitorType,'human') AS t, COUNT(*) AS c, COUNT(DISTINCT visitorId) AS u,
              SUM(escapeOutcome = 'opened') AS opened, SUM(escapeOutcome = 'declined') AS declined
       FROM AdClick WHERE createdAt >= ? AND createdAt < ? GROUP BY t`,
      [s, e]
    );
    const pick = (rows, t) => rows.find((r) => r.t === t) || { c: 0, u: 0, opened: 0, declined: 0 };
    const sel = (rows) => {
      const parts = type === "all" ? ["human", "bot"] : [type === "bots" ? "bot" : "human"];
      return parts.reduce(
        (a, t) => {
          const r = pick(rows, t);
          return { c: a.c + Number(r.c), u: a.u + Number(r.u), opened: a.opened + Number(r.opened || 0), declined: a.declined + Number(r.declined || 0) };
        },
        { c: 0, u: 0, opened: 0, declined: 0 }
      );
    };
    const visits = sel(v);
    const clicks = sel(c);
    return {
      visits: visits.c,
      uniqueVisitors: visits.u,
      clicks: clicks.c,
      uniqueClickers: clicks.u,
      escapeOpened: clicks.opened,
      escapeDeclined: clicks.declined,
      humanVisits: Number(pick(v, "human").c),
      botVisits: Number(pick(v, "bot").c),
      humanClicks: Number(pick(c, "human").c),
      botClicks: Number(pick(c, "bot").c),
    };
  };
  const [cur, prev] = await Promise.all([totalsFor(...win), totalsFor(range.prevStart, range.prevEnd)]);

  // Time series, bucketed by day (or hour for 1–2 day ranges).
  const bx = bucketExpr(range);
  const [[vRows], [cRows]] = await Promise.all([
    db.query(
      `SELECT ${bx} AS b, COALESCE(visitorType,'human') AS t, COUNT(*) AS c, COUNT(DISTINCT visitorId) AS u
       FROM Visit WHERE createdAt >= ? AND createdAt < ? GROUP BY b, t`,
      win
    ),
    db.query(
      `SELECT ${bx} AS b, COALESCE(visitorType,'human') AS t, COUNT(*) AS c
       FROM AdClick WHERE createdAt >= ? AND createdAt < ? GROUP BY b, t`,
      win
    ),
  ]);
  const series = new Map(
    bucketKeys(range).map((k) => [k, { date: k, humans: 0, humansUnique: 0, bots: 0, clicks: 0, botClicks: 0 }])
  );
  for (const r of vRows) {
    const s = series.get(r.b);
    if (!s) continue;
    if (r.t === "bot") s.bots += Number(r.c);
    else {
      s.humans += Number(r.c);
      s.humansUnique += Number(r.u);
    }
  }
  for (const r of cRows) {
    const s = series.get(r.b);
    if (!s) continue;
    if (r.t === "bot") s.botClicks += Number(r.c);
    else s.clicks += Number(r.c);
  }

  const dim = async (col, limit = 12) => {
    const [rows] = await db.query(
      `SELECT COALESCE(NULLIF(${col}, ''), 'Unknown') AS name, COUNT(*) AS count, COUNT(DISTINCT visitorId) AS unique_
       FROM Visit WHERE createdAt >= ? AND createdAt < ? AND ${tc} GROUP BY name ORDER BY count DESC LIMIT ${limit}`,
      win
    );
    return rows.map((r) => ({ name: r.name, count: Number(r.count), unique: Number(r.unique_) }));
  };
  const [byBrowser, byOs, byDevice, byLocale] = await Promise.all([dim("browser"), dim("os"), dim("deviceType"), dim("locale", 26)]);

  // Countries: visits + ad clicks + CTR.
  const [visitCountries] = await db.query(
    `SELECT COALESCE(NULLIF(country,''),'??') AS code, COUNT(*) AS visits, COUNT(DISTINCT visitorId) AS uniq
     FROM Visit WHERE createdAt >= ? AND createdAt < ? AND ${tc} GROUP BY code ORDER BY visits DESC`,
    win
  );
  const [clickCountries] = await db.query(
    `SELECT COALESCE(NULLIF(country,''),'??') AS code, COUNT(*) AS clicks, COUNT(DISTINCT visitorId) AS uclicks
     FROM AdClick WHERE createdAt >= ? AND createdAt < ? AND ${tc} GROUP BY code`,
    win
  );
  const clicksByCountry = new Map(clickCountries.map((r) => [r.code, Number(r.clicks)]));
  const clickersByCountry = new Map(clickCountries.map((r) => [r.code, Number(r.uclicks)]));
  const byCountry = visitCountries.slice(0, 30).map((r) => {
    const clicks = clicksByCountry.get(r.code) || 0;
    const clickers = clickersByCountry.get(r.code) || 0;
    return { code: r.code, visits: Number(r.visits), unique: Number(r.uniq), clicks, ctr: pct(clicks, Number(r.visits)), uniqueClickers: clickers, uniqueCtr: pct(clickers, Number(r.uniq)) };
  });

  // Top pages (with article titles resolved from slugs).
  const [pageRows] = await db.query(
    `SELECT path, COUNT(*) AS count, COUNT(DISTINCT visitorId) AS uniq
     FROM Visit WHERE createdAt >= ? AND createdAt < ? AND ${tc} GROUP BY path ORDER BY count DESC LIMIT 15`,
    win
  );
  const slugs = pageRows.map((r) => /^\/article\/([^/]+)$/.exec(r.path || "")?.[1]).filter(Boolean);
  const titles = new Map();
  if (slugs.length) {
    const [arts] = await db.query(
      `SELECT slug, JSON_UNQUOTE(JSON_EXTRACT(content, '$.en.title')) AS title FROM Article WHERE slug IN (?)`,
      [slugs]
    );
    for (const a of arts) titles.set(a.slug, a.title);
  }
  const topPages = pageRows.map((r) => {
    const slug = /^\/article\/([^/]+)$/.exec(r.path || "")?.[1];
    return { path: r.path, title: slug ? titles.get(slug) || null : null, count: Number(r.count), unique: Number(r.uniq) };
  });

  // Traffic sources from the Referer header.
  const [refRows] = await db.query(
    `SELECT referrer, COUNT(*) AS c FROM Visit
     WHERE createdAt >= ? AND createdAt < ? AND ${tc} GROUP BY referrer ORDER BY c DESC LIMIT 3000`,
    win
  );
  const ownHost = ownHostOf(req);
  const srcMap = new Map();
  for (const r of refRows) {
    const name = classifyReferrer(r.referrer, ownHost);
    srcMap.set(name, (srcMap.get(name) || 0) + Number(r.c));
  }
  const bySource = [...srcMap.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 12);

  // Ads performance (clicks only - impressions are not tracked).
  const [adRows] = await db.query(
    `SELECT ac.adId, a.imageUrl, a.placement AS adPlacement, COUNT(*) AS clicks, COUNT(DISTINCT ac.visitorId) AS uniq,
            SUM(ac.escapeOutcome = 'opened') AS opened, SUM(ac.escapeOutcome = 'declined') AS declined
     FROM AdClick ac LEFT JOIN Ad a ON a.id = ac.adId
     WHERE ac.createdAt >= ? AND ac.createdAt < ? AND ${tc.replace(/visitorType/g, "ac.visitorType")}
     GROUP BY ac.adId, a.imageUrl, a.placement ORDER BY clicks DESC LIMIT 10`,
    win
  );
  const byAd = adRows.map((r) => ({
    adId: r.adId,
    imageUrl: r.imageUrl,
    placement: r.adPlacement,
    clicks: Number(r.clicks),
    unique: Number(r.uniq),
    opened: Number(r.opened || 0),
    declined: Number(r.declined || 0),
  }));
  const [placementRows] = await db.query(
    `SELECT COALESCE(NULLIF(placement,''),'unknown') AS name, COUNT(*) AS count
     FROM AdClick WHERE createdAt >= ? AND createdAt < ? AND ${tc} GROUP BY name ORDER BY count DESC`,
    win
  );

  // Hour-of-day distribution (Yerevan time).
  const [hourRows] = await db.query(
    `SELECT HOUR(createdAt) AS h, COUNT(*) AS c FROM Visit
     WHERE createdAt >= ? AND createdAt < ? AND ${tc} GROUP BY h`,
    win
  );
  const byHour = Array.from({ length: 24 }, (_, h) => ({ hour: h, count: Number(hourRows.find((r) => r.h === h)?.c || 0) }));

  const [recent] = await db.query(
    `SELECT id, path, locale, country, ip, browser, os, deviceType, referrer, visitorType, botName, botAgent,
            DATE_FORMAT(createdAt, '%Y-%m-%d %H:%i:%s') AS createdAt
     FROM Visit WHERE createdAt >= ? AND createdAt < ? AND ${tc} ORDER BY createdAt DESC LIMIT 20`,
    win
  );

  const [[{ classifiedSince }]] = await db.query(
    "SELECT DATE_FORMAT(MIN(createdAt), '%Y-%m-%d %H:%i') AS classifiedSince FROM Visit WHERE visitorType IS NOT NULL"
  );

  res.json({
    range: { from: range.from, to: range.to, days: range.days, hourly: range.hourly },
    type,
    totals: { current: cur, previous: prev },
    humanShare: pct(cur.humanVisits, cur.humanVisits + cur.botVisits),
    series: [...series.values()],
    byCountry,
    byBrowser,
    byOs,
    byDevice,
    byLocale,
    topPages,
    bySource,
    byAd,
    byPlacement: placementRows.map((r) => ({ name: r.name, count: Number(r.count) })),
    byHour,
    recent,
    classifiedSince,
  });
});

// --- Bots & crawlers -----------------------------------------------------------

reportsRouter.get("/bots", async (req, res) => {
  const range = resolveRange(req.query);
  const db = req.db;
  const win = [range.start, range.end];

  const totalsFor = async (s, e) => {
    const [[v]] = await db.query(
      `SELECT COUNT(*) AS hits, COUNT(DISTINCT botName) AS platforms, COUNT(DISTINCT botAgent) AS agents, COUNT(DISTINCT path) AS pages
       FROM Visit WHERE createdAt >= ? AND createdAt < ? AND ${BOT}`,
      [s, e]
    );
    const [[h]] = await db.query(
      `SELECT COUNT(*) AS hits FROM Visit WHERE createdAt >= ? AND createdAt < ? AND ${HUMAN}`,
      [s, e]
    );
    const [[c]] = await db.query(
      `SELECT COUNT(*) AS hits FROM AdClick WHERE createdAt >= ? AND createdAt < ? AND ${BOT}`,
      [s, e]
    );
    return {
      botHits: Number(v.hits),
      platforms: Number(v.platforms),
      agents: Number(v.agents),
      pagesCrawled: Number(v.pages),
      humanHits: Number(h.hits),
      botAdClicks: Number(c.hits),
    };
  };
  const [cur, prev] = await Promise.all([totalsFor(...win), totalsFor(range.prevStart, range.prevEnd)]);

  const [platformRows] = await db.query(
    `SELECT botName AS name, MAX(botCategory) AS category, COUNT(*) AS hits, COUNT(DISTINCT botAgent) AS agents,
            COUNT(DISTINCT path) AS pages, COUNT(DISTINCT ip) AS ips,
            DATE_FORMAT(MAX(createdAt), '%Y-%m-%d %H:%i') AS lastSeen
     FROM Visit WHERE createdAt >= ? AND createdAt < ? AND ${BOT}
     GROUP BY botName ORDER BY hits DESC LIMIT 50`,
    win
  );
  const [clickPlatformRows] = await db.query(
    `SELECT botName AS name, COUNT(*) AS clicks FROM AdClick
     WHERE createdAt >= ? AND createdAt < ? AND ${BOT} GROUP BY botName`,
    win
  );
  const botClicksBy = new Map(clickPlatformRows.map((r) => [r.name, Number(r.clicks)]));
  const byPlatform = platformRows.map((r) => ({
    name: r.name,
    category: r.category,
    hits: Number(r.hits),
    agents: Number(r.agents),
    pages: Number(r.pages),
    ips: Number(r.ips),
    adClicks: botClicksBy.get(r.name) || 0,
    lastSeen: r.lastSeen,
  }));

  const [agentRows] = await db.query(
    `SELECT botName AS name, botAgent AS agent, MAX(botCategory) AS category, COUNT(*) AS hits,
            DATE_FORMAT(MAX(createdAt), '%Y-%m-%d %H:%i') AS lastSeen
     FROM Visit WHERE createdAt >= ? AND createdAt < ? AND ${BOT}
     GROUP BY botName, botAgent ORDER BY hits DESC LIMIT 50`,
    win
  );

  const [categoryRows] = await db.query(
    `SELECT COALESCE(botCategory,'other') AS key_, COUNT(*) AS hits FROM Visit
     WHERE createdAt >= ? AND createdAt < ? AND ${BOT} GROUP BY key_ ORDER BY hits DESC`,
    win
  );
  const byCategory = categoryRows.map((r) => ({ key: r.key_, name: BOT_CATEGORIES[r.key_] || r.key_, hits: Number(r.hits) }));

  // Daily/hourly series of bot hits split by category.
  const bx = bucketExpr(range);
  const [serRows] = await db.query(
    `SELECT ${bx} AS b, COALESCE(botCategory,'other') AS cat, COUNT(*) AS c
     FROM Visit WHERE createdAt >= ? AND createdAt < ? AND ${BOT} GROUP BY b, cat`,
    win
  );
  const series = new Map(bucketKeys(range).map((k) => [k, { date: k, total: 0 }]));
  for (const r of serRows) {
    const s = series.get(r.b);
    if (!s) continue;
    s[r.cat] = (s[r.cat] || 0) + Number(r.c);
    s.total += Number(r.c);
  }

  const [pageRows] = await db.query(
    `SELECT path, COUNT(*) AS hits, COUNT(DISTINCT botName) AS bots FROM Visit
     WHERE createdAt >= ? AND createdAt < ? AND ${BOT} GROUP BY path ORDER BY hits DESC LIMIT 15`,
    win
  );

  const [recent] = await db.query(
    `SELECT id, path, ip, country, botName, botAgent, botCategory, userAgent, referrer,
            DATE_FORMAT(createdAt, '%Y-%m-%d %H:%i:%s') AS createdAt
     FROM Visit WHERE createdAt >= ? AND createdAt < ? AND ${BOT} ORDER BY createdAt DESC LIMIT 40`,
    win
  );

  const [[{ classifiedSince }]] = await db.query(
    "SELECT DATE_FORMAT(MIN(createdAt), '%Y-%m-%d %H:%i') AS classifiedSince FROM Visit WHERE visitorType IS NOT NULL"
  );

  res.json({
    range: { from: range.from, to: range.to, days: range.days, hourly: range.hourly },
    totals: { current: cur, previous: prev },
    botShare: pct(cur.botHits, cur.botHits + cur.humanHits),
    byPlatform,
    byAgent: agentRows.map((r) => ({ name: r.name, agent: r.agent, category: r.category, hits: Number(r.hits), lastSeen: r.lastSeen })),
    byCategory,
    categories: Object.entries(BOT_CATEGORIES).map(([key, name]) => ({ key, name })),
    series: [...series.values()],
    topPages: pageRows.map((r) => ({ path: r.path, hits: Number(r.hits), bots: Number(r.bots) })),
    recent,
    classifiedSince,
  });
});
