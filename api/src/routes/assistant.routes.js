import express from "express";
import { authenticateRequest } from "../middleware/authenticate-request.js";
import { chatWithAssistant } from "../controllers/assistant/chat.controller.js";

const router = express.Router();
const AUTH_REQUIRED = process.env.CHATBOT_REQUIRE_AUTH !== "false";
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 12;
const requestBuckets = new Map();

function limitChatRequests(req, res, next) {
  const key = req.authUserId || req.ip || "unknown-client";
  const now = Date.now();
  if (requestBuckets.size > 1000) {
    for (const [bucketKey, existing] of requestBuckets) {
      if (now - existing.startedAt >= WINDOW_MS) requestBuckets.delete(bucketKey);
    }
  }
  const bucket = requestBuckets.get(key);
  if (!bucket || now - bucket.startedAt >= WINDOW_MS) {
    requestBuckets.set(key, { startedAt: now, count: 1 });
    return next();
  }

  if (bucket.count >= MAX_REQUESTS_PER_WINDOW) {
    return res.status(429).json({
      success: false,
      message: "You have sent several messages recently. Please try again in a few minutes.",
    });
  }

  bucket.count += 1;
  return next();
}

router.post(
  "/chat",
  ...(AUTH_REQUIRED ? [authenticateRequest] : []),
  limitChatRequests,
  chatWithAssistant
);

export default router;
