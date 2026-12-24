import { Router } from "express";
import { resolveRange, classifyReferrer, ownHostOf } from "./reports.js";

// "Is my traffic good?" - sessions, engagement, scoring, per-article and
// per-visitor quality, and suspicious-traffic detection. Humans only (bots
// are covered by /reports/bots). Mounted under /api/admin/reports.
export const qualityRouter = Router();

const SESSION_GAP_MS = 30 * 60 * 1000;
const MAX_ROWS = 250000;
const ENGAGED_MS = 15000; // visible time that counts as "really read"
const ENGAGED_SCROLL = 50; // % scrolled that counts as engaged
const READ_SCROLL = 75; // % scrolled that counts as "read to the end"
const MIN_READ_MS = 3000; // ignore sub-3s blips when averaging read time
const MIN_SAMPLE = 20; // sessions needed before a segment gets a verdict

const HUMAN = "(visitorType IS NULL OR visitorType = 'human')";

// Score components: value is scaled linearly between `poor` (0 pts) and
// `good` (full pts). Weights re-normalise when a component has no data yet.
const COMPONENTS = [
  { key: "engagement", label: "Engaged sessions", poor: 0.15, good: 0.55, weight: 35, fmt: "pct", hint: "Share of sessions where the visitor read (15s+ or scrolled 50%+), viewed 2+ pages or clicked an ad." },
  { key: "clickRate", label: "Ad click rate", poor: 0.005, good: 0.04, weight: 25, fmt: "pct", hint: "Share of sessions that clicked an ad." },
  { key: "pagesPerSession", label: "Pages per session", poor: 1, good: 2, weight: 15, fmt: "num", hint: "Average pages viewed in one visit." },
  { key: "humanShare", label: "Human traffic", poor: 0.7, good: 0.98, weight: 15, fmt: "pct", hint: "Share of page views that come from real people, not bots." },
  { key: "returning", label: "Returning visitors", poor: 0.02, good: 0.2, weight: 10, fmt: "pct", hint: "Share of visitors who came before or on more than one day." },
];

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const round = (x, d = 1) => (x === null || x === undefined ? null : Math.round(x * 10 ** d) / 10 ** d);
const ts = (s) => Date.parse(`${s.replace(" ", "T")}Z`);

export function verdictOf(score) {
  if (score === null || score === undefined) return { key: "nodata", label: "Not enough data", tone: "slate" };
  if (score >= 75) return { key: "excellent", label: "Excellent", tone: "emerald" };
  if (score >= 55) return { key: "good", label: "Good", tone: "sky" };
  if (score >= 35) return { key: "fair", label: "Fair", tone: "amber" };
  return { key: "poor", label: "Poor", tone: "rose" };
}

function scoreFrom(values) {
  let pts = 0;
  let weight = 0;
  const components = COMPONENTS.map((c) => {
    const v = values[c.key];
    if (v === null || v === undefined) return { ...c, value: null, points: null, verdict: verdictOf(null) };
    const frac = clamp01((v - c.poor) / (c.good - c.poor));
    pts += frac * c.weight;
    weight += c.weight;
    return { ...c, value: v, points: round(frac * c.weight, 1), verdict: verdictOf(frac * 100) };
  });
  const value = weight >= 40 ? Math.round((pts / weight) * 100) : null;
  return { value, ...verdictOf(value), components, weightUsed: weight, partial: values.engagement === null || values.engagement === undefined };
}

// Lightweight score for one slice (a source, country, article ...).
function miniScore({ engagementRate, clickRate, pagesPerSession }) {
  const parts = [
    [engagementRate, 0.15, 0.55, 50],
    [clickRate, 0.005, 0.04, 30],
    [pagesPerSession, 1, 2, 20],
  ].filter((p) => p[0] !== null && p[0] !== undefined);
  const w = parts.reduce((a, p) => a + p[3], 0);
  if (w < 50) return null;
  return Math.round((parts.reduce((a, [v, lo, hi, wt]) => a + clamp01((v - lo) / (hi - lo)) * wt, 0) / w) * 100);
}

async function analyze(db, start, end, engagementSince) {
  const [[visits], [clicks], [[{ bots }]], [priorRows]] = await Promise.all([
    db.query(
      `SELECT visitorId, path, country, deviceType, locale, referrer, ip, engagedMs, maxScroll,
              DATE_FORMAT(createdAt, '%Y-%m-%d %H:%i:%s') AS createdAt
       FROM Visit WHERE createdAt >= ? AND createdAt < ? AND ${HUMAN}
       ORDER BY createdAt LIMIT ${MAX_ROWS}`,
      [start, end]
    ),
    db.query(
      `SELECT visitorId, ip, country, DATE_FORMAT(createdAt, '%Y-%m-%d %H:%i:%s') AS createdAt
       FROM AdClick WHERE createdAt >= ? AND createdAt < ? AND ${HUMAN} ORDER BY createdAt LIMIT ${MAX_ROWS}`,
      [start, end]
    ),
    db.query("SELECT COUNT(*) AS bots FROM Visit WHERE createdAt >= ? AND createdAt < ? AND visitorType = 'bot'", [start, end]),
    // Visitors who also visited before this period => returning.
    db.query(
      `SELECT DISTINCT visitorId FROM Visit
       WHERE createdAt < ? AND visitorId IN (SELECT visitorId FROM Visit WHERE createdAt >= ? AND createdAt < ? AND ${HUMAN})`,
      [start, start, end]
    ),
  ]);
  const prior = new Set(priorRows.map((r) => r.visitorId));

  for (const v of visits) v.t = ts(v.createdAt);
  for (const c of clicks) c.t = ts(c.createdAt);

  // Sessionise: a gap of 30+ minutes starts a new session.
  const sessions = [];
  const byVisitor = new Map();
  for (const v of visits) {
    let list = byVisitor.get(v.visitorId);
    if (!list) byVisitor.set(v.visitorId, (list = []));
    const last = list[list.length - 1];
    if (last && v.t - last.visits[last.visits.length - 1].t <= SESSION_GAP_MS) {
      last.visits.push(v);
    } else {
      const s = { visitorId: v.visitorId, visits: [v], clicks: 0 };
      list.push(s);
      sessions.push(s);
    }
    v.clicks = 0;
  }
  // Attribute each click to the latest visit before it (within the session).
  const clicksByVisitor = new Map();
  for (const c of clicks) {
    const list = byVisitor.get(c.visitorId);
    let target = null;
    if (list) {
      for (const s of list) {
        const first = s.visits[0].t;
        const last = s.visits[s.visits.length - 1].t;
        if (c.t >= first && c.t <= last + SESSION_GAP_MS) {
          target = s;
          let lv = null;
          for (const v of s.visits) if (v.t <= c.t) lv = v;
          (lv || s.visits[0]).clicks++;
          break;
        }
      }
    }
    if (target) target.clicks++;
    clicksByVisitor.set(c.visitorId, (clicksByVisitor.get(c.visitorId) || 0) + 1);
  }

  const since = engagementSince;
  for (const s of sessions) {
    const f = s.visits[0];
    s.start = f.createdAt;
    s.country = f.country || "??";
    s.device = f.deviceType || "unknown";
    s.locale = f.locale || "??";
    s.entry = f.path;
    s.referrer = f.referrer;
    // Measured = the page reported reading data (engage.js ran). Robust while
    // old pages / other servers still serve visits without the beacon.
    s.tracked = s.visits.some((v) => v.engagedMs !== null && v.engagedMs !== undefined);
    s.engaged =
      s.tracked &&
      (s.clicks > 0 ||
        s.visits.length >= 2 ||
        s.visits.some((v) => (v.engagedMs || 0) >= ENGAGED_MS || (v.maxScroll || 0) >= ENGAGED_SCROLL));
    s.activeMs = s.visits.reduce((a, v) => a + (v.engagedMs || 0), 0);
  }

  return { visits, clicks, sessions, bots, prior, byVisitor, clicksByVisitor };
}

// Aggregates sessions into the headline numbers.
function summarize(a) {
  const { sessions, visits, bots, prior, byVisitor } = a;
  const trackedSessions = sessions.filter((s) => s.tracked);
  const engaged = trackedSessions.filter((s) => s.engaged).length;
  const readVisits = visits.filter((v) => (v.engagedMs || 0) >= MIN_READ_MS);
  const clickSessions = sessions.filter((s) => s.clicks > 0).length;
  let returning = 0;
  for (const [vid, list] of byVisitor) {
    const days = new Set(list.flatMap((s) => s.visits.map((v) => v.createdAt.slice(0, 10))));
    if (prior.has(vid) || days.size >= 2) returning++;
  }
  const visitors = byVisitor.size;
  return {
    visits: visits.length,
    visitors,
    sessions: sessions.length,
    trackedSessions: trackedSessions.length,
    measuredShare: sessions.length ? round(trackedSessions.length / sessions.length, 4) : null,
    pagesPerSession: sessions.length ? round(visits.length / sessions.length, 2) : null,
    engagementRate: trackedSessions.length >= 10 ? round(engaged / trackedSessions.length, 4) : null,
    bounceRate: trackedSessions.length >= 10 ? round(1 - engaged / trackedSessions.length, 4) : null,
    avgReadSec: readVisits.length ? round(readVisits.reduce((s, v) => s + v.engagedMs, 0) / readVisits.length / 1000, 0) : null,
    clickRate: sessions.length ? round(clickSessions / sessions.length, 4) : null,
    clicks: a.clicks.length,
    returningRate: visitors ? round(returning / visitors, 4) : null,
    humanShare: visits.length + bots ? round(visits.length / (visits.length + bots), 4) : null,
    bots,
  };
}

function scoreOf(k) {
  return scoreFrom({
    engagement: k.engagementRate,
    clickRate: k.clickRate,
    pagesPerSession: k.pagesPerSession,
    humanShare: k.humanShare,
    returning: k.returningRate,
  });
}

// Groups sessions by a key into comparable rows with a verdict.
function segment(sessions, keyFn, { limit = 12, extra } = {}) {
  const groups = new Map();
  for (const s of sessions) {
    const k = keyFn(s);
    let g = groups.get(k);
    if (!g) groups.set(k, (g = { name: k, sessions: 0, visitors: new Set(), pages: 0, tracked: 0, engaged: 0, clicks: 0, read: [] }));
    g.sessions++;
    g.visitors.add(s.visitorId);
    g.pages += s.visits.length;
    if (s.clicks > 0) g.clicks++;
    if (s.tracked) {
      g.tracked++;
      if (s.engaged) g.engaged++;
    }
    for (const v of s.visits) if ((v.engagedMs || 0) >= MIN_READ_MS) g.read.push(v.engagedMs);
  }
  const total = sessions.length || 1;
  return [...groups.values()]
    .sort((a, b) => b.sessions - a.sessions)
    .slice(0, limit)
    .map((g) => {
      const engagementRate = g.tracked >= 10 ? g.engaged / g.tracked : null;
      const clickRate = g.clicks / g.sessions;
      const pagesPerSession = g.pages / g.sessions;
      const score = g.sessions >= MIN_SAMPLE ? miniScore({ engagementRate, clickRate, pagesPerSession }) : null;
      return {
        name: g.name,
        sessions: g.sessions,
        share: round(g.sessions / total, 4),
        visitors: g.visitors.size,
        pagesPerSession: round(pagesPerSession, 2),
        engagementRate: round(engagementRate, 4),
        avgReadSec: g.read.length ? round(g.read.reduce((x, y) => x + y, 0) / g.read.length / 1000, 0) : null,
        clickRate: round(clickRate, 4),
        score,
        verdict: verdictOf(score),
        ...(extra ? extra(g) : {}),
      };
    });
}

const ARTICLE_RE = /^\/article\/([^/]+)$/;

function articleRows(a, prevVisits, titles, engagementSince) {
  const map = new Map();
  for (const v of a.visits) {
    const m = ARTICLE_RE.exec(v.path || "");
    if (!m) continue;
    let g = map.get(m[1]);
    if (!g) map.set(m[1], (g = { slug: m[1], views: 0, readers: new Set(), tracked: 0, engaged: 0, read: 0, readMs: [], clicks: 0, sources: new Map(), countries: new Map(), locales: new Map() }));
    g.views++;
    g.readers.add(v.visitorId);
    g.clicks += v.clicks;
    if (v.engagedMs !== null && v.engagedMs !== undefined) {
      g.tracked++;
      if ((v.engagedMs || 0) >= ENGAGED_MS || (v.maxScroll || 0) >= ENGAGED_SCROLL) g.engaged++;
      if ((v.maxScroll || 0) >= READ_SCROLL) g.read++;
    }
    if ((v.engagedMs || 0) >= MIN_READ_MS) g.readMs.push(v.engagedMs);
    const src = classifyReferrer(v.referrer, a.ownHost);
    g.sources.set(src, (g.sources.get(src) || 0) + 1);
    g.countries.set(v.country || "??", (g.countries.get(v.country || "??") || 0) + 1);
  }
  const top = (m) => [...m.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
  return [...map.values()]
    .sort((x, y) => y.views - x.views)
    .slice(0, 60)
    .map((g) => {
      const engagementRate = g.tracked >= 10 ? g.engaged / g.tracked : null;
      const readThrough = g.tracked >= 10 ? g.read / g.tracked : null;
      const clickRate = g.clicks / g.views;
      const verdict = articleVerdict(g.views, engagementRate, clickRate);
      return {
        slug: g.slug,
        title: titles.get(g.slug)?.title || g.slug,
        category: titles.get(g.slug)?.category || null,
        views: g.views,
        prevViews: prevVisits.get(g.slug) || 0,
        readers: g.readers.size,
        engagementRate: round(engagementRate, 4),
        readThrough: round(readThrough, 4),
        avgReadSec: g.readMs.length ? round(g.readMs.reduce((x, y) => x + y, 0) / g.readMs.length / 1000, 0) : null,
        clicks: g.clicks,
        clickRate: round(clickRate, 4),
        topSource: top(g.sources),
        topCountry: top(g.countries),
        verdict,
      };
    });
}

function articleVerdict(views, engagement, clickRate) {
  const v = (key, label, tone, hint) => ({ key, label, tone, hint });
  if (views < MIN_SAMPLE) return v("nodata", "Low data", "slate", "Fewer than 20 views in this period.");
  if (engagement !== null && engagement >= 0.5 && clickRate >= 0.03)
    return v("star", "Top performer", "emerald", "Readers stay and click ads. Promote this article and write more like it.");
  if (engagement !== null && engagement < 0.25)
    return v("weak", "Readers leave fast", "rose", "Most visitors don't read. Check that the title/intro matches the audience and traffic source.");
  if (engagement !== null && engagement >= 0.5 && clickRate < 0.01)
    return v("noclick", "Good read, weak ads", "amber", "People read it but rarely click. Try ad position or an ad that fits the topic.");
  if (clickRate >= 0.03) return v("clicks", "Good for clicks", "sky", "Converts well to ad clicks.");
  if (engagement === null && clickRate < 0.005) return v("weakclick", "Few clicks", "amber", "Very few ad clicks so far (engagement data is still being collected).");
  return v("avg", "Average", "slate", "Performing about as expected.");
}

function buildInsights({ score, kpis, prevKpis, sources, countries, articles, suspicious, adCountries, meta }) {
  const out = [];
  const add = (tone, title, text) => out.push({ tone, title, text });
  const pct = (x) => `${Math.round((x ?? 0) * 100)}%`;

  if (score.value !== null) {
    const tone = score.value >= 55 ? "good" : score.value >= 35 ? "warn" : "bad";
    add(tone, `Traffic quality is ${score.label.toLowerCase()} (${score.value}/100)`, "Based on engagement, ad clicks, pages per session, share of real humans and returning visitors.");
  } else {
    add("info", "Collecting engagement data", "Reading time and scroll depth are being recorded now. The full score appears once enough visitors have been measured.");
  }
  if (meta.capped) add("info", "Large period", "Only the first 250,000 page views were analysed. Choose a shorter period for exact numbers.");

  const ranked = sources.filter((s) => s.score !== null && s.sessions >= MIN_SAMPLE && s.name !== "Internal");
  if (ranked.length >= 2) {
    const best = [...ranked].sort((a, b) => b.score - a.score)[0];
    const worst = [...ranked].sort((a, b) => a.score - b.score)[0];
    if (best.name !== worst.name) {
      add("good", `${best.name} is your best source`, `${pct(best.share)} of sessions · ${best.engagementRate !== null ? pct(best.engagementRate) + " engaged · " : ""}${pct(best.clickRate)} click an ad.`);
      if (worst.score < 45)
        add("bad", `${worst.name} brings low-quality traffic`, `${pct(worst.share)} of sessions but ${worst.engagementRate !== null ? pct(worst.engagementRate) + " engaged and " : ""}only ${pct(worst.clickRate)} click an ad.`);
    }
  }
  for (const c of countries.slice(0, 4)) {
    if (c.sessions >= 50 && c.share >= 0.1 && c.clickRate < 0.005) {
      const blocked = adCountries && adCountries.length && !adCountries.includes(c.name);
      add("warn", `${c.name} is ${pct(c.share)} of traffic but almost no clicks`, blocked ? "Ads are not shown in this country (it is not in the ad countries list), so this traffic earns nothing." : "Ads are shown here but nobody clicks. Check the ad for this country.");
    }
  }
  const weak = articles.filter((a) => a.verdict.key === "weak");
  if (weak[0]) add("warn", `"${weak[0].title}" loses readers`, weak[0].verdict.hint);
  const star = articles.find((a) => a.verdict.key === "star");
  if (star) add("good", `"${star.title}" is a top performer`, star.verdict.hint);
  if (kpis.humanShare !== null && kpis.humanShare < 0.9) add("warn", `${pct(1 - kpis.humanShare)} of page views are bots`, "Bots do not read or click. See Bots & crawlers for who they are.");
  if (suspicious.ips.some((i) => i.severity === "high")) add("bad", "Suspicious traffic detected", "Some IP addresses send many visits with no engagement. See the Alerts tab.");
  if (prevKpis && prevKpis.sessions >= MIN_SAMPLE && kpis.clickRate !== null && prevKpis.clickRate) {
    const d = (kpis.clickRate - prevKpis.clickRate) / prevKpis.clickRate;
    if (d <= -0.25) add("warn", "Ad click rate dropped", `Down ${Math.abs(Math.round(d * 100))}% versus the previous period.`);
    if (d >= 0.25) add("good", "Ad click rate improved", `Up ${Math.round(d * 100)}% versus the previous period.`);
  }
  return out;
}

qualityRouter.get("/quality", async (req, res) => {
  const range = resolveRange(req.query);
  const db = req.db;
  const ownHost = String(req.tenant?.hostnames?.[0] || ownHostOf(req)).replace(/^www\./, "");

  const [[{ since }]] = await db.query(
    "SELECT DATE_FORMAT(MIN(createdAt), '%Y-%m-%d %H:%i:%s') AS since FROM Visit WHERE engagedMs IS NOT NULL"
  );
  const [settingRows] = await db.query("SELECT adCountries FROM Setting WHERE id = 'singleton' LIMIT 1");
  const settingRow = settingRows[0] || {};
  const adCountries = String(settingRow.adCountries || "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  const [cur, prev] = await Promise.all([
    analyze(db, range.start, range.end, since),
    analyze(db, range.prevStart, range.prevEnd, since),
  ]);
  cur.ownHost = ownHost;
  prev.ownHost = ownHost;

  const kpis = summarize(cur);
  const prevKpis = summarize(prev);
  const score = scoreOf(kpis);
  const prevScore = prevKpis.sessions >= MIN_SAMPLE ? scoreOf(prevKpis).value : null;

  const sources = segment(cur.sessions, (s) => classifyReferrer(s.referrer, ownHost));
  const countries = segment(cur.sessions, (s) => s.country, { limit: 15 });
  const devices = segment(cur.sessions, (s) => s.device, { limit: 6 });
  const languages = segment(cur.sessions, (s) => s.locale, { limit: 10 });
  const entryPages = segment(cur.sessions, (s) => s.entry, { limit: 10 });

  // Titles for articles.
  const slugs = [...new Set(cur.visits.map((v) => ARTICLE_RE.exec(v.path || "")?.[1]).filter(Boolean))];
  const titles = new Map();
  if (slugs.length) {
    const [arts] = await db.query(
      `SELECT a.slug, JSON_UNQUOTE(JSON_EXTRACT(a.content, '$.en.title')) AS title, c.slug AS category
       FROM Article a LEFT JOIN Category c ON c.id = a.categoryId WHERE a.slug IN (?)`,
      [slugs]
    );
    for (const r of arts) titles.set(r.slug, { title: r.title, category: r.category });
  }
  const prevViews = new Map();
  for (const v of prev.visits) {
    const m = ARTICLE_RE.exec(v.path || "");
    if (m) prevViews.set(m[1], (prevViews.get(m[1]) || 0) + 1);
  }
  const articles = articleRows(cur, prevViews, titles, since);

  // Categories = sum of their articles.
  const catMap = new Map();
  for (const a of articles) {
    const k = a.category || "uncategorised";
    const g = catMap.get(k) || { name: k, articles: 0, views: 0, clicks: 0, eng: 0, engW: 0 };
    g.articles++;
    g.views += a.views;
    g.clicks += a.clicks;
    if (a.engagementRate !== null) {
      g.eng += a.engagementRate * a.views;
      g.engW += a.views;
    }
    catMap.set(k, g);
  }
  const categories = [...catMap.values()]
    .sort((x, y) => y.views - x.views)
    .map((g) => ({ name: g.name, articles: g.articles, views: g.views, clicks: g.clicks, clickRate: round(g.clicks / g.views, 4), engagementRate: g.engW ? round(g.eng / g.engW, 4) : null }));

  // Visitors / "users".
  const visitorStats = [];
  for (const [vid, list] of cur.byVisitor) {
    const days = new Set(list.flatMap((s) => s.visits.map((v) => v.createdAt.slice(0, 10))));
    const clicksN = cur.clicksByVisitor.get(vid) || 0;
    const tracked = list.some((s) => s.tracked);
    const engaged = list.some((s) => s.engaged);
    const pages = list.reduce((a, s) => a + s.visits.length, 0);
    const returning = cur.prior.has(vid) || days.size >= 2 || list.length >= 2;
    visitorStats.push({ vid, clicks: clicksN, tracked, engaged, pages, returning, country: list[0].country, device: list[0].device, ip: list[0].visits[0].ip });
  }
  const seg = { clickers: 0, loyal: 0, engaged: 0, bounced: 0, unmeasured: 0 };
  for (const v of visitorStats) {
    if (v.clicks > 0) seg.clickers++;
    else if (v.returning) seg.loyal++;
    else if (!v.tracked) seg.unmeasured++;
    else if (v.engaged) seg.engaged++;
    else seg.bounced++;
  }
  const nV = visitorStats.length || 1;
  const segments = [
    { key: "clickers", label: "Ad clickers", hint: "Clicked at least one ad — your most valuable visitors.", tone: "emerald", count: seg.clickers },
    { key: "loyal", label: "Returning readers", hint: "Came back (another day or session) but did not click.", tone: "sky", count: seg.loyal },
    { key: "engaged", label: "Engaged first-timers", hint: "Read or browsed, no click yet.", tone: "indigo", count: seg.engaged },
    { key: "bounced", label: "Bounced", hint: "Left quickly without reading.", tone: "rose", count: seg.bounced },
    { key: "unmeasured", label: "Not yet measured", hint: "Visited before engagement tracking started.", tone: "slate", count: seg.unmeasured },
  ].map((s) => ({ ...s, share: round(s.count / nV, 4) }));
  const freqBuckets = [["1 visit", 1, 1], ["2 visits", 2, 2], ["3–5 visits", 3, 5], ["6–10 visits", 6, 10], ["11+ visits", 11, Infinity]];
  const frequency = freqBuckets.map(([name, lo, hi]) => ({ name, count: visitorStats.filter((v) => v.pages >= lo && v.pages <= hi).length }));
  const clickerCountries = new Map();
  for (const v of visitorStats) if (v.clicks > 0) clickerCountries.set(v.country, (clickerCountries.get(v.country) || 0) + 1);
  const clickersByCountry = [...clickerCountries.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 8);
  const newCount = visitorStats.filter((v) => !cur.prior.has(v.vid)).length;

  // Suspicious traffic.
  const ipMap = new Map();
  for (const s of cur.sessions) {
    for (const v of s.visits) {
      let g = ipMap.get(v.ip);
      if (!g) ipMap.set(v.ip, (g = { ip: v.ip, country: v.country, visits: 0, visitors: new Set(), tracked: 0, silent: 0, clicks: 0 }));
      g.visits++;
      g.visitors.add(v.visitorId);
      g.clicks += v.clicks;
      if (since && v.createdAt >= since) {
        g.tracked++;
        if (!v.engagedMs && !v.maxScroll) g.silent++;
      }
    }
  }
  const days = Math.max(1, range.days);
  const IGNORE_IP = /^(66\.249\.|::1$|127\.|10\.|192\.168\.)/; // Googlebot (legacy rows), local/private
  const ips = [...ipMap.values()]
    .filter((g) => !IGNORE_IP.test(g.ip || ""))
    .map((g) => {
      const reasons = [];
      let severity = null;
      if (g.visits >= 40 || g.visits / days >= 25) {
        reasons.push(`${g.visits} visits from one IP`);
        severity = "medium";
      }
      if (g.tracked >= 8 && g.silent / g.tracked >= 0.95 && g.visits >= 10) {
        reasons.push("no reading activity at all");
        severity = severity === "medium" ? "high" : "medium";
      }
      if (g.clicks >= 5) {
        reasons.push(`${g.clicks} ad clicks from one IP`);
        severity = "high";
      }
      if (g.visitors.size >= 8 && g.visits >= 15) {
        reasons.push(`${g.visitors.size} different visitors (shared/proxy IP)`);
        severity = severity || "medium";
      }
      return { ip: g.ip, country: g.country, visits: g.visits, visitors: g.visitors.size, clicks: g.clicks, silentShare: g.tracked ? round(g.silent / g.tracked, 3) : null, reasons, severity };
    })
    .filter((x) => x.severity)
    .sort((a, b) => (a.severity === b.severity ? b.visits - a.visits : a.severity === "high" ? -1 : 1))
    .slice(0, 20);
  const clickers = visitorStats
    .filter((v) => v.clicks >= 4)
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 15)
    .map((v) => ({ visitor: v.vid.slice(0, 10), clicks: v.clicks, country: v.country, ip: v.ip, device: v.device }));
  const suspicious = { ips, clickers };

  // Trend: sessions / engaged / clicks per day (or hour for 1-2 day ranges).
  const bucketOf = (s) => (range.hourly ? `${s.start.slice(0, 13)}:00` : s.start.slice(0, 10));
  const trendMap = new Map();
  for (const s of cur.sessions) {
    const k = bucketOf(s);
    const g = trendMap.get(k) || { date: k, sessions: 0, tracked: 0, engaged: 0, clicks: 0 };
    g.sessions++;
    if (s.tracked) {
      g.tracked++;
      if (s.engaged) g.engaged++;
    }
    if (s.clicks > 0) g.clicks++;
    trendMap.set(k, g);
  }
  const trend = [...trendMap.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((g) => ({ date: g.date, sessions: g.sessions, engagementRate: g.tracked >= 5 ? round(g.engaged / g.tracked, 4) : null, clickRate: round(g.clicks / g.sessions, 4) }));

  const meta = { ownHost, engagementSince: since ? since.slice(0, 16) : null, capped: cur.visits.length >= MAX_ROWS, adCountries };
  const insights = buildInsights({ score, kpis, prevKpis, sources, countries, articles, suspicious, adCountries, meta });

  res.json({
    range: { from: range.from, to: range.to, days: range.days, hourly: range.hourly },
    meta,
    score: { ...score, previous: prevScore },
    kpis,
    previous: prevKpis,
    insights,
    trend,
    sources,
    countries,
    devices,
    languages,
    entryPages,
    articles,
    categories,
    visitors: { total: visitorStats.length, newCount, returningCount: visitorStats.length - newCount, segments, frequency, clickersByCountry },
    suspicious,
    thresholds: { engagedSeconds: ENGAGED_MS / 1000, engagedScroll: ENGAGED_SCROLL, readScroll: READ_SCROLL, minSample: MIN_SAMPLE },
  });
});
