import fs from "fs";
import sharp from "sharp";

const SIZE_THRESHOLD = 400 * 1024;
const MAX_DIMENSION = 1600;
const QUALITY = 82;

const ENCODERS = {
  ".jpg": (pipeline) => pipeline.jpeg({ quality: QUALITY, mozjpeg: true }),
  ".jpeg": (pipeline) => pipeline.jpeg({ quality: QUALITY, mozjpeg: true }),
  ".png": (pipeline) => pipeline.png({ compressionLevel: 9 }),
  ".webp": (pipeline) => pipeline.webp({ quality: QUALITY }),
};

export async function compressUploadedImage(fullPath, ext) {
  const encode = ENCODERS[ext.toLowerCase()];
  if (!encode) return;

  const stat = fs.statSync(fullPath);
  const meta = await sharp(fullPath).metadata();
  const needsResize = Math.max(meta.width || 0, meta.height || 0) > MAX_DIMENSION;
  if (stat.size <= SIZE_THRESHOLD && !needsResize) return;

  let pipeline = sharp(fullPath).rotate();
  if (needsResize) {
    pipeline = pipeline.resize({
      width: MAX_DIMENSION,
      height: MAX_DIMENSION,
      fit: "inside",
      withoutEnlargement: true,
    });
  }
  const buffer = await encode(pipeline).toBuffer();
  if (buffer.length < stat.size) {
    fs.writeFileSync(fullPath, buffer);
  }
}
