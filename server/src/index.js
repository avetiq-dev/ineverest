import "dotenv/config";
import path from "path";
import express from "express";
import cors from "cors";
import compression from "compression";
import cookieParser from "cookie-parser";
import { publicRouter } from "./routes/public.js";
import { adminRouter } from "./routes/admin.js";
import { sitemapRouter } from "./routes/sitemap.js";
import { prerenderRouter } from "./routes/prerender.js";
import { pagesRouter } from "./routes/pages.js";
import { tenantFromHost } from "./middleware/tenant.js";
import { testCountryMiddleware } from "./lib/testCountry.js";

const app = express();
const uploadsDir = path.resolve(process.env.UPLOADS_DIR || "./uploads");
const publicDir = path.resolve(process.cwd(), "public");

app.disable("x-powered-by");
// gzip/deflate for HTML, CSS, JS, XML and JSON (faster loads = better Core Web Vitals).
app.use(compression());
app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser());
app.use(testCountryMiddleware);
app.use(express.json({ limit: "2mb" }));
// Upload URLs are tenant-prefixed (/uploads/<tenant>/ads/...), so one static
// mount serves every tenant's files without any Host-based branching.
app.use("/uploads", express.static(uploadsDir));
// Static assets for the server-rendered pages (styles.css, favicons, the
// handful of deliberately-client-side scripts - see routes/pages.js).
// styles.css is referenced as /styles.css?v=<mtime>, so it can be cached for a
// year; every other asset gets a short cache.
app.use("/styles.css", (req, res, next) => {
  if (req.query.v) res.set("Cache-Control", "public, max-age=31536000, immutable");
  next();
});
// redirect:false - public/articles/ (static article images) must not hijack the /articles page with a /articles/ redirect.
app.use(express.static(publicDir, { maxAge: "1h", redirect: false }));

// Public-facing routes are scoped to whichever tenant owns the request's
// Host header (ineverest.net -> main). Admin routes resolve their tenant
// from the session instead (see admin.js).
// One canonical URL per page: www -> apex host and no trailing slash (301),
// so search engines never see duplicates of the same page.
app.use(tenantFromHost, (req, res, next) => {
  if ((req.method !== "GET" && req.method !== "HEAD") || req.path.startsWith("/api") || req.path.startsWith("/admin")) return next();
  const host = String(req.hostname || "").toLowerCase();
  const [canonicalHost] = req.tenant.hostnames || [];
  if (canonicalHost && host !== canonicalHost && req.tenant.hostnames.includes(host) && host.startsWith("www.")) {
    return res.redirect(301, `${req.tenant.siteUrl}${req.originalUrl}`);
  }
  if (req.path.length > 1 && req.path.endsWith("/")) {
    const query = req.originalUrl.slice(req.path.length);
    return res.redirect(301, `${req.path.replace(/\/+$/, "")}${query}`);
  }
  next();
});
app.use(tenantFromHost, sitemapRouter);
app.use(tenantFromHost, prerenderRouter);
app.use("/api", tenantFromHost, publicRouter);
app.use("/api/admin", adminRouter);
// Server-rendered public pages (home/category/article/privacy/go-bridge) -
// mounted last so it never shadows /api, /uploads, or static assets above.
app.use(tenantFromHost, pagesRouter);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
