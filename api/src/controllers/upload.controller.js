import { uploadImageToImgBB } from "../services/imgbb.js";

export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

const EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const PURPOSES = ["general", "avatar", "listing", "category", "seller-document"];

// Checks the first bytes of the file so a renamed non-image cannot slip through.
function detectImageType(buffer) {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    buffer.length >= 8 &&
    buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "image/png";
  }

  if (buffer.length >= 6) {
    const header = buffer.subarray(0, 6).toString("ascii");
    if (header === "GIF87a" || header === "GIF89a") return "image/gif";
  }

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

// Handles POST /api/uploads/image.
// Expects the raw image bytes as the request body (no multipart form data).
export async function uploadImage(req, res) {
  const contentType = (req.headers["content-type"] || "")
    .split(";")[0]
    .trim()
    .toLowerCase();

  if (!ALLOWED_IMAGE_TYPES.includes(contentType)) {
    return res.status(415).json({
      success: false,
      message:
        "Send the image as raw binary data with Content-Type image/jpeg, image/png, image/webp, or image/gif.",
    });
  }

  const purpose =
    typeof req.query.purpose === "string" && req.query.purpose.trim()
      ? req.query.purpose.trim().toLowerCase()
      : "general";

  if (!PURPOSES.includes(purpose)) {
    return res.status(400).json({
      success: false,
      message: `Invalid purpose. Use one of: ${PURPOSES.join(", ")}.`,
    });
  }

  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    return res.status(400).json({
      success: false,
      message: "No image file was received.",
    });
  }

  const detectedType = detectImageType(req.body);
  if (!detectedType || detectedType !== contentType) {
    return res.status(400).json({
      success: false,
      message: "The uploaded file is not a valid JPEG, PNG, WEBP, or GIF image.",
    });
  }

  const filename = `bechedaw-${purpose}-${Date.now()}.${EXTENSIONS[detectedType]}`;

  try {
    const image = await uploadImageToImgBB(req.body, filename);
    return res.status(201).json({ success: true, data: image });
  } catch (error) {
    console.error("Image upload failed:", error.message);
    return res.status(error.statusCode || 502).json({
      success: false,
      message: "Image upload failed. Please try again.",
    });
  }
}
