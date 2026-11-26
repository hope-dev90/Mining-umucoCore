// Mining.UmucoCore API — /api/mining
// Public endpoints only ever return `status = 'published'` records and never
// return locations flagged `is_sensitive`.
import pool from "../config/db.js";

const MINERAL_CATEGORIES = ["metallic", "industrial", "gemstone", "construction", "energy"];
const ROCK_CLASSES = ["igneous", "sedimentary", "metamorphic"];
const ACTIVITY_STATUSES = ["documented", "historical", "active_production", "commercial"];
const LOCATION_KINDS = ["mineral_occurrence", "mining_area", "geological_site", "heritage_site"];
const ARTICLE_SECTIONS = ["geology", "mining", "processing", "history", "sustainability", "education"];

const PUBLIC_LOCATION_COLS = `l.id, l.slug, l.name, l.kind, l.province, l.district, l.lat, l.lng,
  l.coordinate_precision, l.activity_status, l.summary, l.image_url, l.model_url, l.model_credit, l.translations,
  l.verification_status, l.region_id`;

const clampLimit = (v, d = 50, max = 200) => Math.min(Math.max(parseInt(v, 10) || d, 1), max);
const fail = (res, err, msg) => {
  console.error(msg, err.message);
  res.status(500).json({ success: false, message: msg });
};

// ── GET /api/mining/overview ────────────────────────────────────────────────
export const getOverview = async (_req, res) => {
  try {
    const [counts, minerals, rocks, articles] = await Promise.all([
      pool.query(`
        SELECT
          (SELECT COUNT(*) FROM mining_minerals WHERE status='published')::int AS minerals,
          (SELECT COUNT(*) FROM mining_rocks WHERE status='published')::int AS rocks,
          (SELECT COUNT(*) FROM mining_locations WHERE status='published' AND NOT is_sensitive)::int AS locations,
          (SELECT COUNT(*) FROM mining_regions WHERE status='published')::int AS regions,
          (SELECT COUNT(*) FROM mining_articles WHERE status='published')::int AS articles`),
      pool.query(`SELECT id, slug, name, formula, category, commodity, summary, image_url, rwanda_status,
                         verification_status, translations
                  FROM mining_minerals WHERE status='published' ORDER BY featured DESC, name LIMIT 8`),
      pool.query(`SELECT id, slug, name, rock_class, summary, image_url, verification_status, translations
                  FROM mining_rocks WHERE status='published' ORDER BY featured DESC, name LIMIT 6`),
      pool.query(`SELECT id, slug, section, title, summary, cover_image, translations
                  FROM mining_articles WHERE status='published' ORDER BY section, sort_order LIMIT 12`),
    ]);
    res.json({ success: true, data: { counts: counts.rows[0], minerals: minerals.rows, rocks: rocks.rows, articles: articles.rows } });
  } catch (err) {
    fail(res, err, "Failed to load mining overview");
  }
};

// ── Minerals ─────────────────────────────────────────────────────────────────
export const listMinerals = async (req, res) => {
  try {
    const { q, category, status, rock } = req.query;
    const where = [`m.status = 'published'`];
    const params = [];
    if (q) { params.push(`%${q}%`); where.push(`(m.name ILIKE $${params.length} OR m.formula ILIKE $${params.length} OR m.commodity ILIKE $${params.length} OR m.translations::text ILIKE $${params.length})`); }
    if (MINERAL_CATEGORIES.includes(category)) { params.push(category); where.push(`m.category = $${params.length}`); }
    if (ACTIVITY_STATUSES.includes(status)) { params.push(status); where.push(`m.rwanda_status = $${params.length}`); }
    if (rock) { params.push(rock); where.push(`EXISTS (SELECT 1 FROM mining_mineral_rocks mr JOIN mining_rocks r ON r.id = mr.rock_id WHERE mr.mineral_id = m.id AND r.slug = $${params.length})`); }
    params.push(clampLimit(req.query.limit));
    const { rows } = await pool.query(
      `SELECT m.id, m.slug, m.name, m.formula, m.mineral_class, m.category, m.commodity, m.color,
              m.hardness_min, m.hardness_max, m.crystal_system, m.summary, m.image_url, m.model_url,
              m.rwanda_status, m.verification_status, m.translations, m.featured
       FROM mining_minerals m WHERE ${where.join(" AND ")}
       ORDER BY m.featured DESC, m.name LIMIT $${params.length}`,
      params,
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    fail(res, err, "Failed to load minerals");
  }
};

export const getMineral = async (req, res) => {
  try {
    const { rows } = await pool.query(`SELECT * FROM mining_minerals WHERE slug = $1 AND status = 'published'`, [req.params.slug]);
    const mineral = rows[0];
    if (!mineral) return res.status(404).json({ success: false, message: "Mineral not found" });
    const [rocks, locations] = await Promise.all([
      pool.query(`SELECT r.id, r.slug, r.name, r.rock_class, r.summary, r.translations FROM mining_rocks r
                  JOIN mining_mineral_rocks mr ON mr.rock_id = r.id
                  WHERE mr.mineral_id = $1 AND r.status = 'published' ORDER BY r.name`, [mineral.id]),
      pool.query(`SELECT ${PUBLIC_LOCATION_COLS} FROM mining_locations l
                  JOIN mining_location_minerals lm ON lm.location_id = l.id
                  WHERE lm.mineral_id = $1 AND l.status = 'published' AND NOT l.is_sensitive ORDER BY l.name`, [mineral.id]),
    ]);
    delete mineral.created_by; delete mineral.updated_by;
    res.json({ success: true, data: { ...mineral, rocks: rocks.rows, locations: locations.rows } });
  } catch (err) {
    fail(res, err, "Failed to load mineral");
  }
};

// ── Rocks ────────────────────────────────────────────────────────────────────
export const listRocks = async (req, res) => {
  try {
    const { q, rock_class } = req.query;
    const where = [`status = 'published'`];
    const params = [];
    if (q) { params.push(`%${q}%`); where.push(`(name ILIKE $${params.length} OR rock_type ILIKE $${params.length} OR composition ILIKE $${params.length} OR translations::text ILIKE $${params.length})`); }
    if (ROCK_CLASSES.includes(rock_class)) { params.push(rock_class); where.push(`rock_class = $${params.length}`); }
    params.push(clampLimit(req.query.limit));
    const { rows } = await pool.query(
      `SELECT id, slug, name, rock_class, rock_type, composition, summary, image_url, model_url,
              verification_status, translations, featured
       FROM mining_rocks WHERE ${where.join(" AND ")}
       ORDER BY featured DESC, name LIMIT $${params.length}`,
      params,
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    fail(res, err, "Failed to load rocks");
  }
};

export const getRock = async (req, res) => {
  try {
    const { rows } = await pool.query(`SELECT * FROM mining_rocks WHERE slug = $1 AND status = 'published'`, [req.params.slug]);
    const rock = rows[0];
    if (!rock) return res.status(404).json({ success: false, message: "Rock not found" });
    const [minerals, locations] = await Promise.all([
      pool.query(`SELECT m.id, m.slug, m.name, m.formula, m.category, m.summary, m.translations FROM mining_minerals m
                  JOIN mining_mineral_rocks mr ON mr.mineral_id = m.id
                  WHERE mr.rock_id = $1 AND m.status = 'published' ORDER BY m.name`, [rock.id]),
      pool.query(`SELECT ${PUBLIC_LOCATION_COLS} FROM mining_locations l
                  JOIN mining_location_rocks lr ON lr.location_id = l.id
                  WHERE lr.rock_id = $1 AND l.status = 'published' AND NOT l.is_sensitive ORDER BY l.name`, [rock.id]),
    ]);
    delete rock.created_by; delete rock.updated_by;
    res.json({ success: true, data: { ...rock, minerals: minerals.rows, locations: locations.rows } });
  } catch (err) {
    fail(res, err, "Failed to load rock");
  }
};

// ── Map locations ────────────────────────────────────────────────────────────
export const listLocations = async (req, res) => {
  try {
    const { kind, mineral, rock, status } = req.query;
    const where = [`l.status = 'published'`, `NOT l.is_sensitive`, `l.lat IS NOT NULL`, `l.lng IS NOT NULL`];
    const params = [];
    if (LOCATION_KINDS.includes(kind)) { params.push(kind); where.push(`l.kind = $${params.length}`); }
    if (ACTIVITY_STATUSES.includes(status)) { params.push(status); where.push(`l.activity_status = $${params.length}`); }
    if (mineral) { params.push(mineral); where.push(`EXISTS (SELECT 1 FROM mining_location_minerals lm JOIN mining_minerals m ON m.id = lm.mineral_id WHERE lm.location_id = l.id AND m.slug = $${params.length})`); }
    if (rock) { params.push(rock); where.push(`EXISTS (SELECT 1 FROM mining_location_rocks lr JOIN mining_rocks r ON r.id = lr.rock_id WHERE lr.location_id = l.id AND r.slug = $${params.length})`); }
    const { rows } = await pool.query(
      `SELECT ${PUBLIC_LOCATION_COLS}, l.description, l.sources,
              rg.slug AS region_slug, rg.name AS region_name,
              COALESCE((SELECT json_agg(json_build_object('slug', m.slug, 'name', m.name, 'category', m.category) ORDER BY m.name)
                        FROM mining_location_minerals lm JOIN mining_minerals m ON m.id = lm.mineral_id
                        WHERE lm.location_id = l.id AND m.status = 'published'), '[]') AS minerals,
              COALESCE((SELECT json_agg(json_build_object('slug', r.slug, 'name', r.name, 'rock_class', r.rock_class) ORDER BY r.name)
                        FROM mining_location_rocks lr JOIN mining_rocks r ON r.id = lr.rock_id
                        WHERE lr.location_id = l.id AND r.status = 'published'), '[]') AS rocks
       FROM mining_locations l LEFT JOIN mining_regions rg ON rg.id = l.region_id
       WHERE ${where.join(" AND ")} ORDER BY l.name`,
      params,
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    fail(res, err, "Failed to load map locations");
  }
};

export const listRegions = async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, slug, name, era, summary, description, image_url, translations, sources, verification_status
       FROM mining_regions WHERE status='published' ORDER BY id`,
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    fail(res, err, "Failed to load geological regions");
  }
};

// ── Articles (geology, mining, processing, history, sustainability, education) ─
export const listArticles = async (req, res) => {
  try {
    const params = [];
    const where = [`status = 'published'`];
    if (ARTICLE_SECTIONS.includes(req.query.section)) { params.push(req.query.section); where.push(`section = $1`); }
    const { rows } = await pool.query(
      `SELECT id, slug, section, title, summary, cover_image, translations, verification_status, published_at
       FROM mining_articles WHERE ${where.join(" AND ")} ORDER BY section, sort_order, title`,
      params,
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    fail(res, err, "Failed to load articles");
  }
};

export const getArticle = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, slug, section, title, summary, body, cover_image, translations, sources,
              verification_status, last_verified_at, published_at, updated_at
       FROM mining_articles WHERE slug = $1 AND status = 'published'`,
      [req.params.slug],
    );
    if (!rows[0]) return res.status(404).json({ success: false, message: "Article not found" });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    fail(res, err, "Failed to load article");
  }
};

// ── GET /api/mining/search?q= ────────────────────────────────────────────────
export const search = async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (q.length < 2) return res.json({ success: true, data: { minerals: [], rocks: [], locations: [], articles: [] } });
  try {
    const like = `%${q}%`;
    const [minerals, rocks, locations, articles] = await Promise.all([
      pool.query(`SELECT slug, name, formula, category, summary, translations FROM mining_minerals
                  WHERE status='published' AND (name ILIKE $1 OR formula ILIKE $1 OR commodity ILIKE $1 OR summary ILIKE $1 OR translations::text ILIKE $1)
                  ORDER BY name LIMIT 8`, [like]),
      pool.query(`SELECT slug, name, rock_class, summary, translations FROM mining_rocks
                  WHERE status='published' AND (name ILIKE $1 OR rock_type ILIKE $1 OR summary ILIKE $1 OR translations::text ILIKE $1)
                  ORDER BY name LIMIT 8`, [like]),
      pool.query(`SELECT slug, name, district, kind, summary, translations FROM mining_locations
                  WHERE status='published' AND NOT is_sensitive AND (name ILIKE $1 OR district ILIKE $1 OR summary ILIKE $1)
                  ORDER BY name LIMIT 8`, [like]),
      pool.query(`SELECT slug, section, title, summary, translations FROM mining_articles
                  WHERE status='published' AND (title ILIKE $1 OR summary ILIKE $1 OR body ILIKE $1)
                  ORDER BY title LIMIT 8`, [like]),
    ]);
    res.json({ success: true, data: { minerals: minerals.rows, rocks: rocks.rows, locations: locations.rows, articles: articles.rows } });
  } catch (err) {
    fail(res, err, "Search failed");
  }
};

// ── Admin CRUD (/api/mining/admin/:entity) ───────────────────────────────────
// Whitelisted, writable columns per entity. Anything else in the body is ignored.
const COMMON = ["slug", "translations", "sources", "verification_status", "last_verified_at", "status"];
const ENTITIES = {
  minerals: { table: "mining_minerals", cols: [...COMMON, "name", "formula", "mineral_class", "category", "commodity", "color", "hardness_min", "hardness_max", "crystal_system", "luster", "streak", "density", "formation", "summary", "description", "uses", "economic_importance", "rwanda_status", "image_url", "model_url", "model_credit", "featured"] },
  rocks: { table: "mining_rocks", cols: [...COMMON, "name", "rock_class", "rock_type", "composition", "characteristics", "formation", "summary", "description", "uses", "significance", "image_url", "model_url", "model_credit", "featured"] },
  locations: { table: "mining_locations", cols: [...COMMON, "name", "kind", "region_id", "province", "district", "lat", "lng", "coordinate_precision", "activity_status", "is_sensitive", "summary", "description", "image_url", "model_url", "model_credit"] },
  regions: { table: "mining_regions", cols: [...COMMON, "name", "era", "summary", "description", "image_url"] },
  articles: { table: "mining_articles", cols: [...COMMON, "section", "title", "summary", "body", "cover_image", "sort_order", "published_at"] },
};
const JSON_COLS = new Set(["translations", "sources"]);
const LINKS = {
  minerals: { rock_slugs: ["mining_mineral_rocks", "mineral_id", "rock_id", "mining_rocks"] },
  locations: {
    mineral_slugs: ["mining_location_minerals", "location_id", "mineral_id", "mining_minerals"],
    rock_slugs: ["mining_location_rocks", "location_id", "rock_id", "mining_rocks"],
  },
};

const entityOr404 = (req, res) => {
  const def = Object.hasOwn(ENTITIES, req.params.entity) ? ENTITIES[req.params.entity] : null;
  if (!def) res.status(404).json({ success: false, message: "Unknown mining entity" });
  return def;
};

const pickColumns = (def, body) => {
  const data = {};
  for (const col of def.cols) {
    if (body[col] === undefined) continue;
    data[col] = JSON_COLS.has(col) ? JSON.stringify(body[col] ?? (col === "sources" ? [] : {})) : body[col];
  }
  return data;
};

const syncLinks = async (client, entity, id, body) => {
  for (const [field, [table, ownCol, otherCol, otherTable]] of Object.entries(LINKS[entity] || {})) {
    if (!Array.isArray(body[field])) continue;
    await client.query(`DELETE FROM ${table} WHERE ${ownCol} = $1`, [id]);
    if (body[field].length) {
      await client.query(
        `INSERT INTO ${table} (${ownCol}, ${otherCol})
         SELECT $1, id FROM ${otherTable} WHERE slug = ANY($2::text[]) ON CONFLICT DO NOTHING`,
        [id, body[field]],
      );
    }
  }
};

const audit = (client, userId, entity, entityId, action, changes) =>
  client.query(
    `INSERT INTO mining_audit_log (user_id, entity, entity_id, action, changes) VALUES ($1,$2,$3,$4,$5)`,
    [userId, entity, entityId, action, changes ? JSON.stringify(changes) : null],
  );

export const adminStats = async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT 'minerals' AS entity, status, verification_status, COUNT(*)::int AS n FROM mining_minerals GROUP BY 2,3
      UNION ALL SELECT 'rocks', status, verification_status, COUNT(*)::int FROM mining_rocks GROUP BY 2,3
      UNION ALL SELECT 'locations', status, verification_status, COUNT(*)::int FROM mining_locations GROUP BY 2,3
      UNION ALL SELECT 'regions', status, verification_status, COUNT(*)::int FROM mining_regions GROUP BY 2,3
      UNION ALL SELECT 'articles', status, verification_status, COUNT(*)::int FROM mining_articles GROUP BY 2,3`);
    const users = await pool.query(`SELECT COUNT(*)::int AS n FROM users`);
    res.json({ success: true, data: { breakdown: rows, registeredUsers: users.rows[0].n } });
  } catch (err) {
    fail(res, err, "Failed to load mining stats");
  }
};

export const adminList = async (req, res) => {
  const def = entityOr404(req, res);
  if (!def) return;
  try {
    const { rows } = await pool.query(`SELECT * FROM ${def.table} ORDER BY updated_at DESC LIMIT 500`);
    res.json({ success: true, data: rows });
  } catch (err) {
    fail(res, err, "Failed to list records");
  }
};

export const adminGet = async (req, res) => {
  const def = entityOr404(req, res);
  if (!def) return;
  try {
    const { rows } = await pool.query(`SELECT * FROM ${def.table} WHERE id = $1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ success: false, message: "Record not found" });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    fail(res, err, "Failed to load record");
  }
};

export const adminCreate = async (req, res) => {
  const def = entityOr404(req, res);
  if (!def) return;
  const data = pickColumns(def, req.body || {});
  if (!data.slug || !(data.name || data.title)) {
    return res.status(400).json({ success: false, message: "slug and name/title are required" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const cols = Object.keys(data);
    const { rows } = await client.query(
      `INSERT INTO ${def.table} (${cols.join(",")}, created_by, updated_by)
       VALUES (${cols.map((_, i) => `$${i + 1}`).join(",")}, $${cols.length + 1}, $${cols.length + 1}) RETURNING *`,
      [...Object.values(data), req.user.id],
    );
    await syncLinks(client, req.params.entity, rows[0].id, req.body);
    await audit(client, req.user.id, req.params.entity, rows[0].id, "create", req.body);
    await client.query("COMMIT");
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    if (err.code === "23505") return res.status(409).json({ success: false, message: "A record with this slug already exists" });
    if (err.code === "23514" || err.code === "22P02") return res.status(400).json({ success: false, message: "Invalid value: " + err.message });
    fail(res, err, "Failed to create record");
  } finally {
    client.release();
  }
};

export const adminUpdate = async (req, res) => {
  const def = entityOr404(req, res);
  if (!def) return;
  const data = pickColumns(def, req.body || {});
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const before = await client.query(`SELECT * FROM ${def.table} WHERE id = $1 FOR UPDATE`, [req.params.id]);
    if (!before.rows[0]) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Record not found" });
    }
    const cols = Object.keys(data);
    let row = before.rows[0];
    if (cols.length) {
      const { rows } = await client.query(
        `UPDATE ${def.table} SET ${cols.map((c, i) => `${c} = $${i + 1}`).join(", ")},
           updated_by = $${cols.length + 1}, updated_at = NOW()
         WHERE id = $${cols.length + 2} RETURNING *`,
        [...Object.values(data), req.user.id, req.params.id],
      );
      row = rows[0];
    }
    await syncLinks(client, req.params.entity, row.id, req.body);
    await audit(client, req.user.id, req.params.entity, row.id, "update", req.body);
    await client.query("COMMIT");
    res.json({ success: true, data: row });
  } catch (err) {
    await client.query("ROLLBACK");
    if (err.code === "23505") return res.status(409).json({ success: false, message: "A record with this slug already exists" });
    if (err.code === "23514" || err.code === "22P02") return res.status(400).json({ success: false, message: "Invalid value: " + err.message });
    fail(res, err, "Failed to update record");
  } finally {
    client.release();
  }
};

// Archive rather than hard-delete; content stays recoverable and audited.
export const adminArchive = async (req, res) => {
  const def = entityOr404(req, res);
  if (!def) return;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `UPDATE ${def.table} SET status = 'archived', updated_by = $1, updated_at = NOW() WHERE id = $2 RETURNING id`,
      [req.user.id, req.params.id],
    );
    if (!rows[0]) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Record not found" });
    }
    await audit(client, req.user.id, req.params.entity, rows[0].id, "archive", null);
    await client.query("COMMIT");
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    fail(res, err, "Failed to archive record");
  } finally {
    client.release();
  }
};

export const adminAudit = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT a.id, a.entity, a.entity_id, a.action, a.changes, a.created_at, u.name AS user_name, u.email AS user_email
       FROM mining_audit_log a LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC LIMIT $1`,
      [clampLimit(req.query.limit, 100, 500)],
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    fail(res, err, "Failed to load audit log");
  }
};
