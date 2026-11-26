// Security regression tests for the Umuco Core API.
//
// Run with:  npm test   (inside backend/)
//
// The tests need a PostgreSQL database (the one configured in .env). They only create
// throwaway users with addresses ending in @security-test.invalid and remove them at the
// end; no other data is changed. Without a reachable database the suite is skipped.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Never send real email from tests, and make sure the app can boot in CI.
process.env.EMAIL_USER = "";
process.env.EMAIL_PASS = "";
process.env.PORT = process.env.PORT || "0";
process.env.JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(48).toString("base64");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_DOMAIN = "security-test.invalid";
const PASSWORD = "Correct-Horse-9!";

let app, pool, config, bcrypt, jwt, signToken, saveOtp;
let server, base;
let dbReady = false;
const created = { users: [], files: [] };

const tryDb = async () => {
  if (!process.env.DATABASE_URL && !process.env.DB_HOST) {
    // Load .env so a local database configured there is used.
    (await import("dotenv")).default.config({ path: path.join(__dirname, "..", ".env") });
  }
  if (!process.env.DATABASE_URL && !process.env.DB_HOST) return false;
  const pg = (await import("pg")).default;
  const { default: cfg } = await import("../config/env.js");
  const client = new pg.Client({ ...cfg.db, connectionTimeoutMillis: 3000 });
  try {
    await client.connect();
    await client.end();
    return true;
  } catch {
    return false;
  }
};

const api = async (method, url, { token, body, headers = {}, form } = {}) => {
  const h = { ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    h["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(base + url, { method, headers: h, body: payload });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, json, headers: res.headers, text };
};

const makeUser = async ({ role = "user", verified = true } = {}) => {
  const email = `u${crypto.randomBytes(5).toString("hex")}@${TEST_DOMAIN}`;
  const hash = await bcrypt.hash(PASSWORD, 4);
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password, role, is_verified) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    ["Security Test", email, hash, role, verified],
  );
  created.users.push(rows[0].id);
  return rows[0];
};

const login = async (user) => {
  const r = await api("POST", "/auth/login", { body: { email: user.email, password: PASSWORD } });
  assert.equal(r.status, 200, `login failed: ${r.text}`);
  return r.json.token;
};

before(async () => {
  dbReady = await tryDb();
  if (!dbReady) return;
  ({ default: bcrypt } = await import("bcryptjs"));
  ({ default: jwt } = await import("jsonwebtoken"));
  ({ default: config } = await import("../config/env.js"));
  const db = await import("../config/db.js");
  pool = db.default;
  await db.connectDB(); // runs the idempotent schema setup (adds security columns)
  ({ signToken } = await import("../utils/authTokens.js"));
  ({ saveOtp } = await import("../models/userModels.js"));
  ({ default: app } = await import("../app.js"));
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (!dbReady) return;
  for (const f of created.files) fs.rm(f, { force: true }, () => {});
  await pool.query(`DELETE FROM users WHERE email LIKE $1`, [`%@${TEST_DOMAIN}`]);
  await pool.query(`DELETE FROM contributions WHERE contributor_email LIKE $1`, [`%@${TEST_DOMAIN}`]);
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

const it = (name, fn) => test(name, async (t) => {
  if (!dbReady) return t.skip("no database available");
  await fn(t);
});

describe("unauthenticated access", () => {
  const protectedRoutes = [
    ["GET", "/api/contributions"],
    ["DELETE", "/api/contributions/1"],
    ["POST", "/api/calendar"],
    ["PUT", "/api/calendar/1"],
    ["DELETE", "/api/calendar/1"],
    ["GET", "/api/admin/overview"],
    ["GET", "/api/admin/users"],
    ["GET", "/api/mining/admin/stats"],
    ["GET", "/api/users/profile"],
    ["GET", "/api/saved"],
    ["GET", "/api/history"],
    ["POST", "/api/gamification/award-xp"],
    ["POST", "/api/ai/chat"],
    ["POST", "/auth/logout-all"],
  ];
  for (const [method, url] of protectedRoutes) {
    it(`${method} ${url} requires sign-in`, async () => {
      const r = await api(method, url, { body: method === "GET" ? undefined : {} });
      assert.equal(r.status, 401, r.text);
    });
  }
});

describe("token validation", () => {
  it("rejects a token signed with another secret", async () => {
    const user = await makeUser();
    const forged = jwt.sign({ id: user.id, tv: 0 }, "x".repeat(40), {
      issuer: config.jwt.issuer, audience: config.jwt.audience, expiresIn: "1h",
    });
    assert.equal((await api("GET", "/api/users/profile", { token: forged })).status, 401);
  });

  it("rejects an unsigned (alg none) token", async () => {
    const user = await makeUser();
    const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(JSON.stringify({ id: user.id, tv: 0, iss: config.jwt.issuer, aud: config.jwt.audience })).toString("base64url");
    assert.equal((await api("GET", "/api/users/profile", { token: `${header}.${payload}.` })).status, 401);
  });

  it("rejects an expired token", async () => {
    const user = await makeUser();
    const expired = jwt.sign({ id: user.id, tv: 0, exp: Math.floor(Date.now() / 1000) - 60 }, config.jwt.secret, {
      issuer: config.jwt.issuer, audience: config.jwt.audience,
    });
    assert.equal((await api("GET", "/api/users/profile", { token: expired })).status, 401);
  });

  it("rejects a token without issuer and audience", async () => {
    const user = await makeUser();
    const legacy = jwt.sign({ id: user.id }, config.jwt.secret, { expiresIn: "1h" });
    assert.equal((await api("GET", "/api/users/profile", { token: legacy })).status, 401);
  });

  it("accepts a valid token", async () => {
    const user = await makeUser();
    const r = await api("GET", "/api/users/profile", { token: signToken(user) });
    assert.equal(r.status, 200);
    assert.equal(r.json.user.password, undefined, "password hash must never be returned");
    assert.equal(r.json.user.otp, undefined);
    assert.equal(r.json.user.token_version, undefined);
  });
});

describe("authorization (regular user)", () => {
  it("cannot reach admin-only endpoints", async () => {
    const user = await makeUser();
    const token = signToken(user);
    for (const [method, url] of [
      ["GET", "/api/contributions"],
      ["DELETE", "/api/contributions/1"],
      ["POST", "/api/calendar"],
      ["DELETE", "/api/calendar/1"],
      ["GET", "/api/admin/overview"],
      ["PATCH", `/api/admin/users/${user.id}`],
      ["POST", "/api/heritage"],
      ["GET", "/api/mining/admin/stats"],
    ]) {
      const r = await api(method, url, { token, body: method === "GET" ? undefined : { role: "admin" } });
      assert.equal(r.status, 403, `${method} ${url}: ${r.text}`);
    }
  });

  it("cannot become admin through registration or profile updates", async () => {
    const reg = await api("POST", "/auth/register", {
      body: { name: "Escalation", email: `esc${Date.now()}@${TEST_DOMAIN}`, password: PASSWORD, role: "admin" },
    });
    assert.equal(reg.status, 400);

    const user = await makeUser();
    const token = signToken(user);
    await api("PUT", "/api/users/profile", { token, body: { fullName: "Still User", role: "admin", is_verified: true } });
    const { rows } = await pool.query(`SELECT role FROM users WHERE id = $1`, [user.id]);
    assert.equal(rows[0].role, "user");
  });

  it("cannot read or delete another user's saved items and history", async () => {
    const a = await makeUser();
    const b = await makeUser();
    await pool.query(
      `INSERT INTO view_history (user_id, item_type, item_id, title) VALUES ($1, 'Article', '1', 'B private')`,
      [b.id],
    );
    const { rows: [bEntry] } = await pool.query(`SELECT id FROM view_history WHERE user_id = $1`, [b.id]);
    const tokenA = signToken(a);

    const list = await api("GET", "/api/history", { token: tokenA });
    assert.equal(list.status, 200);
    assert.ok(!list.json.items.some((i) => i.title === "B private"), "A must not see B's history");

    await api("DELETE", `/api/history/${bEntry.id}`, { token: tokenA });
    const { rows } = await pool.query(`SELECT 1 FROM view_history WHERE id = $1`, [bEntry.id]);
    assert.equal(rows.length, 1, "A must not delete B's history entry");
  });

  it("limits self-reported XP", async () => {
    const user = await makeUser();
    const token = signToken(user);
    assert.equal((await api("POST", "/api/gamification/award-xp", { token, body: { amount: 1_000_000 } })).status, 400);
    assert.equal((await api("POST", "/api/gamification/award-xp", { token, body: { amount: -50 } })).status, 400);
    assert.equal((await api("POST", "/api/gamification/award-xp", { token, body: { amount: 10, reason: "story" } })).status, 200);
  });

  it("does not treat unknown mining entities as tables", async () => {
    const admin = await makeUser({ role: "admin" });
    const r = await api("GET", "/api/mining/admin/constructor", { token: signToken(admin) });
    assert.equal(r.status, 404);
  });
});

describe("sessions and passwords", () => {
  it("password change signs out old tokens and returns a new one", async () => {
    const user = await makeUser();
    const oldToken = await login(user);
    const r = await api("PUT", "/api/users/password", {
      token: oldToken,
      body: { currentPassword: PASSWORD, newPassword: "Another-Long-Pass-7" },
    });
    assert.equal(r.status, 200, r.text);
    assert.ok(r.json.token);
    assert.equal((await api("GET", "/api/users/profile", { token: oldToken })).status, 401);
    assert.equal((await api("GET", "/api/users/profile", { token: r.json.token })).status, 200);
  });

  it("sign out everywhere revokes tokens", async () => {
    const user = await makeUser();
    const token = signToken(user);
    assert.equal((await api("POST", "/auth/logout-all", { token })).status, 200);
    assert.equal((await api("GET", "/api/users/profile", { token })).status, 401);
  });

  it("deactivated accounts cannot use their tokens", async () => {
    const user = await makeUser();
    const token = signToken(user);
    await pool.query(`UPDATE users SET status = 'deactivated' WHERE id = $1`, [user.id]);
    assert.equal((await api("GET", "/api/users/profile", { token })).status, 401);
  });

  it("stores one-time codes hashed", async () => {
    const user = await makeUser();
    await saveOtp(user.email, "123456", "verify");
    const { rows } = await pool.query(`SELECT otp FROM users WHERE id = $1`, [user.id]);
    assert.notEqual(rows[0].otp, "123456");
    assert.equal(rows[0].otp.length, 64);
  });
});

describe("administrator second factor", () => {
  it("a correct admin password alone does not return a token", async () => {
    const admin = await makeUser({ role: "admin" });
    const r = await api("POST", "/auth/login", { body: { email: admin.email, password: PASSWORD } });
    assert.ok(!r.json?.token, "no token before the code is confirmed");
    assert.ok([403, 502].includes(r.status), r.text); // 502 when email is not configured in tests
  });

  it("a password-reset code cannot finish an admin sign-in", async () => {
    const admin = await makeUser({ role: "admin" });
    await saveOtp(admin.email, "246810", "reset");
    const r = await api("POST", "/auth/verify-email", { body: { email: admin.email, otp: "246810" } });
    assert.equal(r.status, 400);
    assert.ok(!r.json?.token);
  });

  it("the admin sign-in code completes the sign-in", async () => {
    const admin = await makeUser({ role: "admin" });
    await saveOtp(admin.email, "135790", "admin_mfa");
    const r = await api("POST", "/auth/verify-email", { body: { email: admin.email, otp: "135790" } });
    assert.equal(r.status, 200, r.text);
    assert.ok(r.json.token);
    assert.equal(r.json.user.email, undefined, "admin email is not exposed");
  });
});

describe("injection and input handling", () => {
  it("SQL injection payloads are treated as data", async () => {
    const r1 = await api("GET", `/api/proverbs?language=${encodeURIComponent("' OR '1'='1")}&category=${encodeURIComponent("x'; DROP TABLE users;--")}`);
    assert.equal(r1.status, 200);
    assert.equal(r1.json.total, 0);
    const r2 = await api("POST", "/auth/login", { body: { email: "' OR '1'='1' --", password: "x" } });
    assert.ok([400, 404].includes(r2.status));
    const { rows } = await pool.query(`SELECT to_regclass('public.users') AS t`);
    assert.ok(rows[0].t, "users table still exists");
  });

  it("malformed JSON gets a clean 400 without internals", async () => {
    const res = await fetch(base + "/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{bad" });
    const text = await res.text();
    assert.equal(res.status, 400);
    assert.ok(!/at .*\.js:\d+/.test(text), "no stack trace in the response");
  });
});

describe("file uploads", () => {
  const png = Buffer.from(
    "89504e470d0a1a0a0000000d4948445200000001000000010806000000" +
    "1f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4a30000000049454e44ae426082", "hex");

  it("rejects HTML disguised as an image", async () => {
    const token = signToken(await makeUser());
    const form = new FormData();
    form.append("avatar", new Blob(["<script>alert(1)</script>"], { type: "image/png" }), "evil.html");
    const r = await api("POST", "/api/users/avatar", { token, form });
    assert.equal(r.status, 400, r.text);
  });

  it("rejects SVG avatars", async () => {
    const token = signToken(await makeUser());
    const form = new FormData();
    form.append("avatar", new Blob(["<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"], { type: "image/svg+xml" }), "a.svg");
    const r = await api("POST", "/api/users/avatar", { token, form });
    assert.equal(r.status, 400, r.text);
  });

  it("accepts a real PNG, renames it and serves it inertly", async () => {
    const token = signToken(await makeUser());
    const form = new FormData();
    form.append("avatar", new Blob([png], { type: "image/png" }), "../../evil name.html");
    const r = await api("POST", "/api/users/avatar", { token, form });
    assert.equal(r.status, 200, r.text);
    assert.match(r.json.avatar, /^\/uploads\/avatars\/avatar-\d+-\d+-[0-9a-f]{16}\.png$/);
    created.files.push(path.join(__dirname, "..", r.json.avatar));
    const file = await fetch(base + r.json.avatar);
    assert.equal(file.status, 200);
    assert.equal(file.headers.get("x-content-type-options"), "nosniff");
    assert.match(file.headers.get("content-security-policy") || "", /sandbox/);
  });

  it("rejects contribution files with the wrong content", async () => {
    const form = new FormData();
    form.append("contributor_name", "Tester");
    form.append("contributor_email", `c@${TEST_DOMAIN}`);
    form.append("description", "test");
    form.append("file", new Blob(["<html><script>alert(1)</script></html>"], { type: "text/html" }), "x.html");
    const r = await api("POST", "/api/contributions/oral-history", { form });
    assert.equal(r.status, 400, r.text);
  });
});

describe("browser security headers and CORS", () => {
  it("sends security headers", async () => {
    const r = await api("GET", "/api/health");
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.match(r.headers.get("content-security-policy") || "", /default-src 'none'/);
    assert.match(r.headers.get("content-security-policy") || "", /frame-ancestors 'none'/);
    assert.equal(r.json.environment, undefined, "health check does not reveal the environment");
  });

  it("does not allow unknown origins", async () => {
    const r = await api("GET", "/api/health", { headers: { Origin: "https://evil.example" } });
    assert.equal(r.headers.get("access-control-allow-origin"), null);
    const r2 = await api("GET", "/api/health", { headers: { Origin: "https://umuco-core.vercel.app.evil.example" } });
    assert.equal(r2.headers.get("access-control-allow-origin"), null);
  });

  it("allows the production site", async () => {
    const r = await api("GET", "/api/health", { headers: { Origin: "https://umucocore.rw" } });
    assert.equal(r.headers.get("access-control-allow-origin"), "https://umucocore.rw");
    assert.equal(r.headers.get("access-control-allow-credentials"), null);
  });
});

describe("configuration and secrets", () => {
  it("has no hardcoded database credentials or fallbacks", () => {
    const env = fs.readFileSync(path.join(__dirname, "..", "config", "env.js"), "utf8");
    assert.ok(!/DB_PASSWORD\s*\|\|/.test(env), "no DB_PASSWORD fallback");
    assert.ok(!/DB_HOST\s*\|\|/.test(env), "no DB_HOST fallback");
    assert.ok(!/supabase\.co/.test(env), "no hardcoded database host");
  });

  it("the example env file contains no credentials", () => {
    const example = fs.readFileSync(path.join(__dirname, "..", ".env.example"), "utf8");
    assert.ok(!/GOCSPX-/.test(example), "no Google client secret");
    assert.ok(!/^EMAIL_PASS=\S+/m.test(example), "no email password");
    assert.ok(!/^JWT_SECRET=\S+/m.test(example), "no JWT secret");
  });
});

describe("rate limiting", () => {
  // Runs last: it uses up the sign-in allowance for this address.
  it("blocks repeated failed sign-ins", async () => {
    const user = await makeUser();
    let last;
    for (let i = 0; i < 8; i++) {
      last = await api("POST", "/auth/login", { body: { email: user.email, password: "wrong-password" } });
    }
    assert.equal(last.status, 429);
  });
});
