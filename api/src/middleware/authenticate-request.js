import { ObjectId } from "mongodb";
import { createRemoteJWKSet, errors as joseErrors, jwtVerify } from "jose";
import { getDB } from "../config/db.js";

const EXPECTED_AUDIENCE = "bechedaw-api";
const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const CLOCK_SKEW_SECONDS = 30;
const JWKS_CACHE_MS = 5 * 60 * 1000;

let remoteJwks;

class AuthenticationError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function getIssuer() {
  const configuredIssuer = process.env.BETTER_AUTH_URL;
  const firstClientOrigin = process.env.CLIENT_URL?.split(",")[0]?.trim();
  const issuer = configuredIssuer || firstClientOrigin || "http://localhost:3000";

  try {
    return new URL(issuer).origin;
  } catch {
    throw new AuthenticationError(503, "Authentication is not configured correctly.");
  }
}

function getRemoteJwks() {
  if (!remoteJwks) {
    remoteJwks = createRemoteJWKSet(
      new URL("/api/auth/jwks", getIssuer()),
      { timeoutDuration: 5000, cacheMaxAge: JWKS_CACHE_MS }
    );
  }
  return remoteJwks;
}

function isJwksUnavailable(error) {
  if (error instanceof TypeError) return true;
  if (!(error instanceof joseErrors.JOSEError)) return false;
  return [
    "ERR_JOSE_GENERIC",
    "ERR_JWKS_INVALID",
    "ERR_JWKS_MULTIPLE_MATCHING_KEYS",
    "ERR_JWKS_TIMEOUT",
  ].includes(error.code);
}

async function verifyBearerToken(token) {
  if (token.length > 16384) {
    throw new AuthenticationError(401, "Invalid or expired authentication token.");
  }

  try {
    const { payload } = await jwtVerify(token, getRemoteJwks(), {
      algorithms: ["EdDSA"],
      issuer: getIssuer(),
      audience: EXPECTED_AUDIENCE,
      clockTolerance: CLOCK_SKEW_SECONDS,
      requiredClaims: ["exp", "iss", "aud", "sub"],
    });
    if (typeof payload.sub !== "string" || !OBJECT_ID_PATTERN.test(payload.sub)) {
      throw new AuthenticationError(401, "Invalid or expired authentication token.");
    }
    return payload.sub;
  } catch (error) {
    if (error instanceof AuthenticationError) throw error;
    if (isJwksUnavailable(error)) {
      throw new AuthenticationError(503, "Authentication service is temporarily unavailable.");
    }
    throw new AuthenticationError(401, "Invalid or expired authentication token.");
  }
}

export async function authenticateRequest(req, res, next) {
  const authorization = req.headers.authorization;
  const match = typeof authorization === "string"
    ? /^Bearer\s+([^\s]+)$/i.exec(authorization)
    : null;
  if (!match) {
    return res.status(401).json({ success: false, message: "Authentication is required." });
  }

  try {
    const subject = await verifyBearerToken(match[1]);
    const account = await getDB().collection("user").findOne(
      { _id: new ObjectId(subject) },
      { projection: { name: 1, email: 1, role: 1, sellerStatus: 1, isBanned: 1 } }
    );
    if (!account) {
      return res.status(401).json({ success: false, message: "Authentication account was not found." });
    }
    if (account.isBanned === true) {
      return res.status(403).json({ success: false, message: "This account is unavailable." });
    }

    req.authAccount = account;
    req.authUserId = account._id.toString();
    return next();
  } catch (error) {
    if (error instanceof AuthenticationError) {
      return res.status(error.status).json({ success: false, message: error.message });
    }
    return next(error);
  }
}

export function requireAdmin(req, res, next) {
  if (req.authAccount?.role !== "admin") {
    return res.status(req.authAccount ? 403 : 401).json({
      success: false,
      message: req.authAccount ? "An admin account is required." : "Authentication is required.",
    });
  }
  return next();
}
