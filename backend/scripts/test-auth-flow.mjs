// End-to-end check of email + password auth against a running local backend:
// sign up → confirm code → sign in → wrong codes → forgot password → reset → sign in.
// Codes are read from the database, so run it against a backend whose email
// sending is switched off, e.g.  PORT=5055 EMAIL_USER= EMAIL_PASS= node server.js
// Usage: node scripts/test-auth-flow.mjs [baseUrl]   (default http://localhost:5055)
import "dotenv/config";
import pg from "pg";

const args = process.argv.slice(2);
const BASE = args.find((a) => a.startsWith("http")) || "http://localhost:5055";
// The code endpoints allow 10 requests per 15 minutes per IP; --skip-bruteforce leaves out
// the "5 wrong codes" block so a full run stays under that limit.
const SKIP_BRUTE = args.includes("--skip-bruteforce");
const pool = new pg.Pool({
  host: process.env.DB_HOST, port: process.env.DB_PORT, database: process.env.DB_NAME,
  user: process.env.DB_USER, password: process.env.DB_PASSWORD,
});
const stamp = Date.now();
const email = `Auth.Test+${stamp}@Example.test`; // mixed case on purpose
const lower = email.toLowerCase();
let failures = 0;

const post = async (path, body) => {
  const r = await fetch(`${BASE}/auth${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};
const code = async () => (await pool.query("SELECT otp FROM users WHERE LOWER(email)=LOWER($1)", [email])).rows[0]?.otp;
const check = (label, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); if (!ok) failures++; };

try {
  let r = await post("/register", { name: "Auth Tester", email, password: "first-pass-123" });
  check("register creates account", r.status === 201, r.status);
  const stored = (await pool.query("SELECT email FROM users WHERE LOWER(email)=$1", [lower])).rows[0]?.email;
  check("email stored in lower case", stored === lower, stored);

  r = await post("/login", { email, password: "first-pass-123" });
  check("login before confirming asks for a code", r.status === 403 && r.data.code === "EMAIL_NOT_VERIFIED", `${r.status} ${r.data.code}`);

  r = await post("/register", { name: "Auth Tester", email: email.toUpperCase(), password: "second-pass-123" });
  check("signing up again (unconfirmed) re-sends a code instead of 'already exists'", r.status === 200 && r.data.data?.needsVerification, r.status);

  r = await post("/verify-email", { email: lower, otp: "000000" });
  check("wrong code is rejected", r.status === 400, r.data.message);

  r = await post("/verify-email", { email: email.toUpperCase(), otp: await code() });
  check("right code confirms the email and signs in", r.status === 200 && !!r.data.token, r.status);

  r = await post("/login", { email: `  ${email.toUpperCase()}  `, password: "second-pass-123" });
  check("login works with any capitalisation and spaces", r.status === 200 && !!r.data.token, r.status);

  r = await post("/login", { email, password: "nope-nope-nope" });
  check("wrong password is rejected", r.status === 401, r.data.message);

  r = await post("/forgot-password", { email });
  const resetCode = await code();
  check("forgot password saves a code", r.status === 200 && /^\d{6}$/.test(resetCode || ""), r.status);

  if (!SKIP_BRUTE) {
    for (let i = 0; i < 5; i++) r = await post("/reset-password", { email, otp: "111111", newPassword: "third-pass-123" });
    check("5 wrong codes kill the code", r.status === 400 && /Too many/.test(r.data.message), r.data.message);
    r = await post("/reset-password", { email, otp: resetCode, newPassword: "third-pass-123" });
    check("the old code no longer works after that", r.status === 400, r.data.message);
    await post("/forgot-password", { email });
  }

  r = await post("/reset-password", { email, otp: await code(), newPassword: "short" });
  check("too-short new password is rejected", r.status === 400, r.data.message);
  r = await post("/reset-password", { email, otp: await code(), newPassword: "third-pass-123" });
  check("reset with a fresh code changes the password", r.status === 200, r.data.message);

  r = await post("/login", { email, password: "second-pass-123" });
  check("old password stops working", r.status === 401, r.status);
  r = await post("/login", { email, password: "third-pass-123" });
  check("new password signs in", r.status === 200 && !!r.data.token, r.status);

  r = await post("/google", { idToken: "eyJhbGciOiJub25lIn0.eyJlbWFpbCI6InZpY3RpbUBleGFtcGxlLnRlc3QiLCJzdWIiOiIxIn0.x" });
  check("forged Google token is refused", r.status !== 200, r.status);
} finally {
  await pool.query("DELETE FROM users WHERE LOWER(email)=$1", [lower]);
  await pool.end();
}
console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
