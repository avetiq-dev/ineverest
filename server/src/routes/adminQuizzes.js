import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { createId } from "@paralleldrive/cuid2";
import { isLocalUploadPath } from "../lib/uploadPaths.js";
import { compressUploadedImage } from "../lib/imageCompress.js";
import { SLUG_RE, QUIZ_TYPES, IMAGE_EXTS, VIDEO_EXTS, mediaKind, normalizeQuizContent, completeLocales } from "../lib/quiz.js";

// Admin CRUD for quizzes and quiz categories. Mounted inside adminRouter
// after requireAuth, so req.db / req.tenant are the signed session's tenant.
export const quizAdminRouter = Router();

// Express 4 does not catch rejected promises: forward them to the error
// handler instead of leaving the request hanging.
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Partner media (image or short video) for a quiz's result screen. Stored with the
// other uploads; only whitelisted extensions + matching mime types are accepted.
const uploadsRoot = path.resolve(process.env.UPLOADS_DIR || "./uploads");
const mediaUpload = multer({
  storage: multer.diskStorage({
    destination: (req, _file, cb) => {
      const dir = path.join(uploadsRoot, req.tenant.uploadsSubdir, "articles");
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, file, cb) => cb(null, `${createId()}.${path.extname(file.originalname).slice(1).toLowerCase()}`),
  }),
  limits: { fileSize: 30 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const kind = mediaKind(file.originalname);
    // Extension is the real gate (files are served by extension); the mime type must not contradict it.
    const mimeOk = kind === "image" ? file.mimetype.startsWith("image/") : kind === "video" ? /^(video\/|application\/octet-stream$)/.test(file.mimetype) : false;
    if (!mimeOk) return cb(new Error(`Unsupported file. Use an image (${IMAGE_EXTS.join(", ")}) or a video (${VIDEO_EXTS.join(", ")})`));
    cb(null, true);
  },
});

quizAdminRouter.post("/quiz-media/upload", (req, res, next) => {
  mediaUpload.single("file")(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.code === "LIMIT_FILE_SIZE" ? "File is too large (max 30 MB)" : err.message });
    if (!req.file) return res.status(400).json({ error: "file is required" });
    try {
      if (mediaKind(req.file.filename) === "image") await compressUploadedImage(req.file.path, path.extname(req.file.filename));
    } catch {}
    res.json({ url: `/uploads/${req.tenant.uploadsSubdir}/articles/${req.file.filename}`, kind: mediaKind(req.file.filename) });
  });
});

const isDuplicate = (err) => err?.code === "ER_DUP_ENTRY";

function checkSlug(slug) {
  if (typeof slug !== "string" || !SLUG_RE.test(slug) || slug.length > 191) {
    return "Slug may only contain lowercase letters, digits and single hyphens (e.g. my-first-quiz)";
  }
  return null;
}

// --- Quiz categories -------------------------------------------------------

function cleanCategoryTranslations(raw, locales) {
  const out = {};
  for (const l of locales) {
    const name = typeof raw?.[l]?.name === "string" ? raw[l].name.trim().slice(0, 120) : "";
    out[l] = { name };
  }
  return out;
}

quizAdminRouter.get(
  "/quiz-categories",
  ah(async (req, res) => {
    const [rows] = await req.db.query(
      `SELECT c.*, (SELECT COUNT(*) FROM Quiz q WHERE q.categoryId = c.id) AS quizCount
       FROM QuizCategory c ORDER BY c.createdAt ASC`
    );
    res.json(rows);
  })
);

quizAdminRouter.post(
  "/quiz-categories",
  ah(async (req, res) => {
    const { slug, translations } = req.body || {};
    const slugError = checkSlug(slug);
    if (slugError) return res.status(400).json({ error: slugError });
    const clean = cleanCategoryTranslations(translations, req.tenant.locales);
    if (!Object.values(clean).some((c) => c.name)) return res.status(400).json({ error: "Enter a name in at least one language" });
    const id = createId();
    try {
      await req.db.query("INSERT INTO QuizCategory (id, slug, translations) VALUES (?, ?, ?)", [id, slug, JSON.stringify(clean)]);
    } catch (err) {
      if (isDuplicate(err)) return res.status(409).json({ error: `A quiz category with slug "${slug}" already exists` });
      throw err;
    }
    res.json({ id, slug, translations: clean });
  })
);

quizAdminRouter.put(
  "/quiz-categories/:id",
  ah(async (req, res) => {
    const { slug, translations } = req.body || {};
    const slugError = checkSlug(slug);
    if (slugError) return res.status(400).json({ error: slugError });
    const clean = cleanCategoryTranslations(translations, req.tenant.locales);
    if (!Object.values(clean).some((c) => c.name)) return res.status(400).json({ error: "Enter a name in at least one language" });
    try {
      const [result] = await req.db.query("UPDATE QuizCategory SET slug = ?, translations = ? WHERE id = ?", [
        slug,
        JSON.stringify(clean),
        req.params.id,
      ]);
      if (!result.affectedRows) return res.status(404).json({ error: "Not found" });
    } catch (err) {
      if (isDuplicate(err)) return res.status(409).json({ error: `A quiz category with slug "${slug}" already exists` });
      throw err;
    }
    res.json({ ok: true });
  })
);

// Quizzes in the deleted category stay (FK is ON DELETE SET NULL) and simply
// become uncategorised.
quizAdminRouter.delete(
  "/quiz-categories/:id",
  ah(async (req, res) => {
    await req.db.query("DELETE FROM QuizCategory WHERE id = ?", [req.params.id]);
    res.json({ ok: true });
  })
);

// --- Quizzes ---------------------------------------------------------------

// Validates a create/update body. Returns { error } or { row } with the
// values to persist.
async function parseQuizBody(req) {
  const { slug, type, categoryId, content, published } = req.body || {};
  const slugError = checkSlug(slug);
  if (slugError) return { error: slugError };
  if (!QUIZ_TYPES.includes(type)) return { error: `type must be one of: ${QUIZ_TYPES.join(", ")}` };

  let category = null;
  if (categoryId) {
    const [rows] = await req.db.query("SELECT id FROM QuizCategory WHERE id = ? LIMIT 1", [categoryId]);
    if (!rows[0]) return { error: "Unknown quiz category" };
    category = categoryId;
  }

  const normalized = normalizeQuizContent(type, content, req.tenant.locales);
  if (normalized.error) return { error: normalized.error };
  const clean = normalized.value;
  const badImage = [clean.images.cover, ...clean.images.questions, clean.promo.media].find((u) => u && !isLocalUploadPath(u));
  if (badImage) return { error: `Images must be uploaded files, not URLs: ${badImage}` };

  if (clean.promo.url && !/^https?:\/\/\S+$/i.test(clean.promo.url)) return { error: "Partner link must start with http:// or https://" };
  if (clean.promo.media && !mediaKind(clean.promo.media)) return { error: "Partner media must be an image or an .mp4/.webm video" };
  if (!!clean.promo.url !== !!clean.promo.media) return { error: "Partner image/video and partner link must be set together" };

  const isPublished = !!published;
  if (isPublished && completeLocales(clean, req.tenant.locales).length === 0) {
    return { error: "To publish, fill in the title, all questions, all answers and all results in at least one language" };
  }
  return { row: { slug, type, categoryId: category, content: clean, published: isPublished } };
}

quizAdminRouter.get(
  "/quizzes",
  ah(async (req, res) => {
    const [rows] = await req.db.query("SELECT * FROM Quiz ORDER BY createdAt DESC");
    const locales = req.tenant.locales;
    res.json(
      rows.map((r) => {
        const c = r.content;
        const titleLocale = ["en", req.tenant.defaultLocale, ...locales].find((l) => c[l]?.title?.trim());
        return {
          id: r.id,
          slug: r.slug,
          type: r.type,
          categoryId: r.categoryId,
          published: !!r.published,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
          title: titleLocale ? c[titleLocale].title : "",
          questionCount: c.structure?.questions?.length ?? 0,
          completeLocales: completeLocales(c, locales),
        };
      })
    );
  })
);

quizAdminRouter.get(
  "/quizzes/:id",
  ah(async (req, res) => {
    const [rows] = await req.db.query("SELECT * FROM Quiz WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: "Not found" });
    res.json(rows[0]);
  })
);

quizAdminRouter.post(
  "/quizzes",
  ah(async (req, res) => {
    const parsed = await parseQuizBody(req);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const { slug, type, categoryId, content, published } = parsed.row;
    const id = createId();
    try {
      await req.db.query("INSERT INTO Quiz (id, slug, categoryId, type, content, published) VALUES (?, ?, ?, ?, ?, ?)", [
        id,
        slug,
        categoryId,
        type,
        JSON.stringify(content),
        published,
      ]);
    } catch (err) {
      if (isDuplicate(err)) return res.status(409).json({ error: `A quiz with slug "${slug}" already exists` });
      throw err;
    }
    res.json({ id });
  })
);

quizAdminRouter.put(
  "/quizzes/:id",
  ah(async (req, res) => {
    const parsed = await parseQuizBody(req);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const { slug, type, categoryId, content, published } = parsed.row;
    try {
      const [result] = await req.db.query(
        "UPDATE Quiz SET slug = ?, categoryId = ?, type = ?, content = ?, published = ? WHERE id = ?",
        [slug, categoryId, type, JSON.stringify(content), published, req.params.id]
      );
      if (!result.affectedRows) return res.status(404).json({ error: "Not found" });
    } catch (err) {
      if (isDuplicate(err)) return res.status(409).json({ error: `A quiz with slug "${slug}" already exists` });
      throw err;
    }
    res.json({ ok: true });
  })
);

quizAdminRouter.delete(
  "/quizzes/:id",
  ah(async (req, res) => {
    await req.db.query("DELETE FROM Quiz WHERE id = ?", [req.params.id]);
    res.json({ ok: true });
  })
);
