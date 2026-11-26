import pool from "../config/db.js";
import { hashOtp, safeEqual } from "../utils/authTokens.js";

export const createUser = async ({ name, email, password, role, explorerType }) => {
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role, explorer_type) 
     VALUES ($1, $2, $3, $4, $5) 
     RETURNING *`,
    [name, email, password, role || "user", explorerType || null],
  );
  return result.rows[0];
};

export const createGoogleUser = async ({ googleId, name, email, role }) => {
  const result = await pool.query(
    `INSERT INTO users (name, email, role, is_verified, google_id) 
     VALUES ($1, $2, $3, true, $4) 
     RETURNING *`,
    [name, email, role || "user", googleId],
  );
  return result.rows[0];
};

// Emails are matched case-insensitively ("Jane@x.rw" and "jane@x.rw" are one account).
export const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

export const findUserByEmail = async (email) => {
  const result = await pool.query("SELECT * FROM users WHERE LOWER(email) = LOWER($1)", [String(email || "").trim()]);
  return result.rows[0];
};

export const findUserById = async (id) => {
  const result = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
  return result.rows[0];
};

export const findUserByGoogleId = async (googleId) => {
  const result = await pool.query("SELECT * FROM users WHERE google_id = $1", [googleId]);
  return result.rows[0];
};

export const getAllUsers = async () => {
  // Admins are intentionally excluded from all user-listing queries.
  // They are anonymous and must never be surfaced via the API.
  const result = await pool.query(
    `SELECT * FROM users
     WHERE role != 'admin'
       AND (is_anonymous = false OR is_anonymous IS NULL)
     ORDER BY name ASC`
  );
  return result.rows;
};

// purpose: "verify" (confirm email / sign in), "reset" (password reset),
// or "admin_mfa" (second step of an administrator sign-in).
export const saveOtp = async (email, otp, purpose = "verify") => {
  await pool.query(
    `UPDATE users
     SET otp = $1, otp_purpose = $3, otp_expires = NOW() + interval '10 minutes', otp_attempts = 0, updated_at = NOW()
     WHERE LOWER(email) = LOWER($2)`,
    [hashOtp(email, otp), email, purpose],
  );
};

// A code allows 5 wrong tries; after that it is thrown away and a new one is needed.
const MAX_OTP_ATTEMPTS = 5;

export const verifyOtp = async (email, otp) => {
  const { rows } = await pool.query(
    `SELECT *, otp_expires > NOW() AS is_valid FROM users WHERE LOWER(email) = LOWER($1)`,
    [String(email || "").trim()],
  );
  const user = rows[0];
  if (!user || !user.otp) return { error: "invalid" };
  if (!user.is_valid) return { error: "expired" };
  if (!safeEqual(hashOtp(user.email, otp), user.otp)) {
    const { rows: upd } = await pool.query(
      `UPDATE users SET otp_attempts = COALESCE(otp_attempts, 0) + 1,
              otp = CASE WHEN COALESCE(otp_attempts, 0) + 1 >= $2 THEN NULL ELSE otp END
       WHERE id = $1 RETURNING otp_attempts`,
      [user.id, MAX_OTP_ATTEMPTS],
    );
    return { error: upd[0]?.otp_attempts >= MAX_OTP_ATTEMPTS ? "too_many" : "invalid" };
  }
  return user;
};

export const clearOtp = async (email) => {
  await pool.query(
    `UPDATE users 
     SET otp = NULL, otp_purpose = NULL, otp_expires = NULL, otp_attempts = 0, updated_at = NOW() 
     WHERE LOWER(email) = LOWER($1)`,
    [email],
  );
};

export const markEmailVerified = async (email) => {
  await pool.query(
    `UPDATE users 
     SET is_verified = true, updated_at = NOW() 
     WHERE LOWER(email) = LOWER($1)`,
    [email],
  );
};

export const updatePassword = async (email, hashedPassword) => {
  await pool.query(
    `UPDATE users 
     SET password = $1, token_version = COALESCE(token_version, 0) + 1, updated_at = NOW()
     WHERE LOWER(email) = LOWER($2)`,
    [hashedPassword, email],
  );
};

/**
 * Dynamically builds a parameterised UPDATE query.
 * Fix: each SET clause must use $N placeholders, not raw interpolation.
 */
export const updateUserProfile = async (id, updates) => {
  const entries = Object.entries(updates);
  if (entries.length === 0) return null;
  // Column names come from server code, never from request bodies; refuse anything odd.
  for (const [key] of entries) {
    if (!/^[a-z_][a-z0-9_]*$/.test(key)) throw new Error(`Invalid column name: ${key}`);
  }

  const setClauses = entries.map(([key], i) => key + " = $" + (i + 1));
  const values = entries.map(([, v]) => v);
  const idParam = "$" + (entries.length + 1);
  values.push(id);

  const result = await pool.query(
    "UPDATE users SET " + setClauses.join(", ") + ", updated_at = NOW() WHERE id = " + idParam + " RETURNING *",
    values,
  );
  return result.rows[0];
};

export const updateUserNotifications = async (id, notifications) => {
  const result = await pool.query(
    `UPDATE users 
     SET notifications = $1, updated_at = NOW() 
     WHERE id = $2 
     RETURNING *`,
    [notifications, id],
  );
  return result.rows[0];
};

export const updateUserAccessibility = async (id, accessibility) => {
  const result = await pool.query(
    `UPDATE users 
     SET accessibility = $1, updated_at = NOW() 
     WHERE id = $2 
     RETURNING *`,
    [accessibility, id],
  );
  return result.rows[0];
};

export const deleteUserById = async (id) => {
  await pool.query("DELETE FROM users WHERE id = $1", [id]);
  return true;
};

/** Invalidates every session token issued so far for this user. */
export const revokeUserTokens = async (id) => {
  await pool.query(
    `UPDATE users SET token_version = COALESCE(token_version, 0) + 1, updated_at = NOW() WHERE id = $1`,
    [id],
  );
};
