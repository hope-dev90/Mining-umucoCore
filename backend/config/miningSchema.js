// Mining.UmucoCore — specialized domain schema.
// Lives in the shared UmucoCore database but every table is prefixed `mining_`
// so it never collides with the cultural-heritage tables.
//
// Data-governance rules baked into the schema (scope doc §9):
//   • `rwanda_status` / `activity_status` keep documented occurrences, historical
//     mining, active production and commercial deposits apart.
//   • `verification_status` + `sources` + `last_verified_at` on every record.
//   • `is_sensitive` locations are never returned by public endpoints.
//   • `mining_audit_log` records every admin change.
import { MINING_SEED } from "../data/miningSeed.js";

const CONTENT_COLUMNS = `
  translations JSONB NOT NULL DEFAULT '{}'::jsonb,
  sources JSONB NOT NULL DEFAULT '[]'::jsonb,
  verification_status VARCHAR(20) NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified','under_review','verified')),
  last_verified_at TIMESTAMPTZ,
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
`;

export const ensureMiningSchema = async (client) => {
  await client.query(`
    CREATE TABLE IF NOT EXISTS mining_regions (
      id SERIAL PRIMARY KEY,
      slug VARCHAR(120) UNIQUE NOT NULL,
      name VARCHAR(200) NOT NULL,
      era VARCHAR(200),
      summary TEXT,
      description TEXT,
      image_url TEXT,
      ${CONTENT_COLUMNS}
    );

    CREATE TABLE IF NOT EXISTS mining_minerals (
      id SERIAL PRIMARY KEY,
      slug VARCHAR(120) UNIQUE NOT NULL,
      name VARCHAR(200) NOT NULL,
      formula VARCHAR(200),
      mineral_class VARCHAR(120),
      category VARCHAR(30) NOT NULL DEFAULT 'metallic'
        CHECK (category IN ('metallic','industrial','gemstone','construction','energy')),
      commodity VARCHAR(120),
      color VARCHAR(200),
      hardness_min NUMERIC(3,1),
      hardness_max NUMERIC(3,1),
      crystal_system VARCHAR(80),
      luster VARCHAR(120),
      streak VARCHAR(120),
      density VARCHAR(60),
      formation TEXT,
      summary TEXT,
      description TEXT,
      uses TEXT[] DEFAULT '{}',
      economic_importance TEXT,
      rwanda_status VARCHAR(30) NOT NULL DEFAULT 'documented'
        CHECK (rwanda_status IN ('documented','historical','active_production','commercial')),
      image_url TEXT,
      model_url TEXT,
      featured BOOLEAN DEFAULT false,
      ${CONTENT_COLUMNS}
    );

    CREATE TABLE IF NOT EXISTS mining_rocks (
      id SERIAL PRIMARY KEY,
      slug VARCHAR(120) UNIQUE NOT NULL,
      name VARCHAR(200) NOT NULL,
      rock_class VARCHAR(20) NOT NULL CHECK (rock_class IN ('igneous','sedimentary','metamorphic')),
      rock_type VARCHAR(120),
      composition TEXT,
      characteristics TEXT,
      formation TEXT,
      summary TEXT,
      description TEXT,
      uses TEXT[] DEFAULT '{}',
      significance TEXT,
      image_url TEXT,
      model_url TEXT,
      featured BOOLEAN DEFAULT false,
      ${CONTENT_COLUMNS}
    );

    CREATE TABLE IF NOT EXISTS mining_locations (
      id SERIAL PRIMARY KEY,
      slug VARCHAR(120) UNIQUE NOT NULL,
      name VARCHAR(200) NOT NULL,
      kind VARCHAR(30) NOT NULL DEFAULT 'mineral_occurrence'
        CHECK (kind IN ('mineral_occurrence','mining_area','geological_site','heritage_site')),
      region_id INTEGER REFERENCES mining_regions(id) ON DELETE SET NULL,
      province VARCHAR(80),
      district VARCHAR(80),
      lat NUMERIC(9,6),
      lng NUMERIC(9,6),
      coordinate_precision VARCHAR(20) NOT NULL DEFAULT 'district'
        CHECK (coordinate_precision IN ('district','approximate','exact')),
      activity_status VARCHAR(30) NOT NULL DEFAULT 'documented'
        CHECK (activity_status IN ('documented','historical','active_production','commercial')),
      is_sensitive BOOLEAN NOT NULL DEFAULT false,
      summary TEXT,
      description TEXT,
      image_url TEXT,
      ${CONTENT_COLUMNS}
    );

    CREATE TABLE IF NOT EXISTS mining_articles (
      id SERIAL PRIMARY KEY,
      slug VARCHAR(160) UNIQUE NOT NULL,
      section VARCHAR(30) NOT NULL
        CHECK (section IN ('geology','mining','processing','history','sustainability','education')),
      title VARCHAR(255) NOT NULL,
      summary TEXT,
      body TEXT,
      cover_image TEXT,
      sort_order INTEGER DEFAULT 0,
      published_at TIMESTAMPTZ,
      ${CONTENT_COLUMNS}
    );

    CREATE TABLE IF NOT EXISTS mining_location_minerals (
      location_id INTEGER REFERENCES mining_locations(id) ON DELETE CASCADE,
      mineral_id INTEGER REFERENCES mining_minerals(id) ON DELETE CASCADE,
      PRIMARY KEY (location_id, mineral_id)
    );
    CREATE TABLE IF NOT EXISTS mining_location_rocks (
      location_id INTEGER REFERENCES mining_locations(id) ON DELETE CASCADE,
      rock_id INTEGER REFERENCES mining_rocks(id) ON DELETE CASCADE,
      PRIMARY KEY (location_id, rock_id)
    );
    CREATE TABLE IF NOT EXISTS mining_mineral_rocks (
      mineral_id INTEGER REFERENCES mining_minerals(id) ON DELETE CASCADE,
      rock_id INTEGER REFERENCES mining_rocks(id) ON DELETE CASCADE,
      PRIMARY KEY (mineral_id, rock_id)
    );

    CREATE TABLE IF NOT EXISTS mining_audit_log (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      entity VARCHAR(40) NOT NULL,
      entity_id INTEGER,
      action VARCHAR(20) NOT NULL,
      changes JSONB,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_mining_minerals_status ON mining_minerals(status, category);
    CREATE INDEX IF NOT EXISTS idx_mining_rocks_status ON mining_rocks(status, rock_class);
    CREATE INDEX IF NOT EXISTS idx_mining_locations_status ON mining_locations(status, kind);
    CREATE INDEX IF NOT EXISTS idx_mining_articles_section ON mining_articles(status, section);
    CREATE INDEX IF NOT EXISTS idx_mining_audit_entity ON mining_audit_log(entity, entity_id);

    -- 3D models (.glb/.gltf). Places get the same slot as minerals and rocks;
    -- model_credit keeps attribution next to the file, like sources on records.
    ALTER TABLE mining_locations ADD COLUMN IF NOT EXISTS model_url TEXT;
    ALTER TABLE mining_minerals ADD COLUMN IF NOT EXISTS model_credit TEXT;
    ALTER TABLE mining_rocks ADD COLUMN IF NOT EXISTS model_credit TEXT;
    ALTER TABLE mining_locations ADD COLUMN IF NOT EXISTS model_credit TEXT;
  `);

  await seedMiningIfEmpty(client);
};

// Seeds starter content once (only when the minerals table is empty).
// Seed records are published but marked `under_review` so the UI shows they
// still need expert verification before being treated as authoritative.
const seedMiningIfEmpty = async (client) => {
  const { rows } = await client.query(`SELECT COUNT(*)::int AS n FROM mining_minerals`);
  if (rows[0].n > 0) return;

  await client.query("BEGIN");
  try {
    const ids = { regions: {}, minerals: {}, rocks: {}, locations: {} };
    const insert = async (table, record) => {
      const cols = Object.keys(record);
      const vals = cols.map((c) => {
        const v = record[c];
        if (v && typeof v === "object" && !Array.isArray(v)) return JSON.stringify(v);
        if (Array.isArray(v) && ["sources"].includes(c)) return JSON.stringify(v);
        return v;
      });
      const params = cols.map((_, i) => `$${i + 1}`).join(",");
      const res = await client.query(
        `INSERT INTO ${table} (${cols.join(",")}, status, verification_status)
         VALUES (${params}, 'published', 'under_review') RETURNING id`,
        vals,
      );
      return res.rows[0].id;
    };

    for (const r of MINING_SEED.regions) ids.regions[r.slug] = await insert("mining_regions", r);
    for (const m of MINING_SEED.minerals) ids.minerals[m.slug] = await insert("mining_minerals", m);
    for (const r of MINING_SEED.rocks) ids.rocks[r.slug] = await insert("mining_rocks", r);
    for (const { minerals = [], rocks = [], region, ...loc } of MINING_SEED.locations) {
      const id = await insert("mining_locations", { ...loc, region_id: ids.regions[region] || null });
      ids.locations[loc.slug] = id;
      for (const m of minerals) {
        if (ids.minerals[m]) await client.query(`INSERT INTO mining_location_minerals VALUES ($1,$2)`, [id, ids.minerals[m]]);
      }
      for (const r of rocks) {
        if (ids.rocks[r]) await client.query(`INSERT INTO mining_location_rocks VALUES ($1,$2)`, [id, ids.rocks[r]]);
      }
    }
    for (const [mineral, rocks] of Object.entries(MINING_SEED.mineralRocks)) {
      for (const r of rocks) {
        await client.query(`INSERT INTO mining_mineral_rocks VALUES ($1,$2)`, [ids.minerals[mineral], ids.rocks[r]]);
      }
    }
    for (const a of MINING_SEED.articles) {
      await insert("mining_articles", { ...a, published_at: new Date().toISOString() });
    }
    await client.query("COMMIT");
    console.log("✓ Mining starter content seeded (marked under_review)");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Mining seed failed:", err.message);
  }
};
