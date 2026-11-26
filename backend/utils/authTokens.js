import crypto from "crypto";
import jwt from "jsonwebtoken";
import config from "../config/env.js";

/**
 * Session tokens carry the user's token_version ("tv"). Raising token_version in the
 * database (password change, password reset, "sign out everywhere", deactivation)
 * makes every token issued before that moment invalid.
 */
export const signToken = (user) =>
  jwt.sign({ id: user.id, tv: Number(user.token_version) || 0 }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
    issuer: config.jwt.issuer,
    audience: config.jwt.audience,
    algorithm: config.jwt.algorithm,
  });

export const verifyToken = (token) =>
  jwt.verify(token, config.jwt.secret, {
    algorithms: [config.jwt.algorithm],
    issuer: config.jwt.issuer,
    audience: config.jwt.audience,
  });

/** True when the decoded token still matches the user's current state. */
export const tokenMatchesUser = (decoded, user) =>
  Boolean(user) &&
  (Number(decoded.tv) || 0) === (Number(user.token_version) || 0) &&
  (user.status || "active") === "active";

/**
 * One-time codes are stored as an HMAC, never in plain text. The email is part of the
 * input so a hash copied from one account is useless on another.
 */
export const hashOtp = (email, otp) =>
  crypto
    .createHmac("sha256", config.jwt.secret)
    .update(`${String(email || "").trim().toLowerCase()}:${String(otp || "").trim()}`)
    .digest("hex");

export const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a || ""));
  const bufB = Buffer.from(String(b || ""));
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};
