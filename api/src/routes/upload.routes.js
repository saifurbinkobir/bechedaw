import express from "express";
import {
  ALLOWED_IMAGE_TYPES,
  uploadImage,
} from "../controllers/upload.controller.js";

const router = express.Router();

// Parse the raw image body (up to 5 MB) only for this route.
// Auth and role checks will be added here once BetterAuth/JWT is set up.
const rawImageBody = express.raw({
  type: ALLOWED_IMAGE_TYPES,
  limit: "5mb",
});

router.post("/image", rawImageBody, uploadImage);

export default router;
