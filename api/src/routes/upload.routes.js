import express from "express";
import { requireUploadAccess } from "../middleware/require-upload-access.js";
import {
  ALLOWED_IMAGE_TYPES,
  uploadImage,
} from "../controllers/upload.controller.js";

const router = express.Router();

// Authenticate before parsing up to 5 MB of raw image data.
const rawImageBody = express.raw({
  type: ALLOWED_IMAGE_TYPES,
  limit: "5mb",
});

router.post("/image", requireUploadAccess, rawImageBody, uploadImage);

export default router;
