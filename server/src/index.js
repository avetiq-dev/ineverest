import "dotenv/config";
import path from "path";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { publicRouter } from "./routes/public.js";
import { adminRouter } from "./routes/admin.js";
import { sitemapRouter } from "./routes/sitemap.js";
import { prerenderRouter } from "./routes/prerender.js";

const app = express();
const uploadsDir = path.resolve(process.env.UPLOADS_DIR || "./uploads");

app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: "2mb" }));
app.use("/uploads", express.static(uploadsDir));

app.use(sitemapRouter);
app.use(prerenderRouter);
app.use("/api", publicRouter);
app.use("/api/admin", adminRouter);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
