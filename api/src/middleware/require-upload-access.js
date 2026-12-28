import { authenticateRequest } from "./authenticate-request.js";

const UPLOAD_PURPOSES = new Set([
  "general",
  "avatar",
  "listing",
  "category",
  "seller-document",
]);

export function requireUploadAccess(req, res, next) {
  const purpose = typeof req.query.purpose === "string" && req.query.purpose.trim()
    ? req.query.purpose.trim().toLowerCase()
    : "general";

  // Registration uploads its avatar before BetterAuth creates a session.
  if (purpose === "avatar") return next();
  if (!UPLOAD_PURPOSES.has(purpose)) return next();

  return authenticateRequest(req, res, () => {
    const account = req.authAccount;
    const allowed = purpose === "general" ||
      (purpose === "listing" && account.role === "seller" && account.sellerStatus === "approved") ||
      (purpose === "seller-document" && account.role === "user") ||
      (purpose === "category" && account.role === "admin");

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "Your account is not allowed to upload this image type.",
      });
    }
    return next();
  });
}
