const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

// Same file the auth and recommendation services use. On Vercel this lives in
// /tmp and is NOT persistent; set DATABASE_PATH to a mounted volume in production.
const databasePath =
  process.env.DATABASE_PATH ||
  (process.env.VERCEL
    ? path.join("/tmp", "cineverse.sqlite")
    : path.join(__dirname, "..", "data", "cineverse.sqlite"));
fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const db = new DatabaseSync(databasePath);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS user_libraries (
    user_id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS watch_parties (
    id TEXT PRIMARY KEY,
    host_key_hash TEXT NOT NULL,
    title TEXT NOT NULL,
    host_name TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    scheduled_at INTEGER,
    options TEXT NOT NULL,
    final_option_id TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS watch_party_votes (
    party_id TEXT NOT NULL REFERENCES watch_parties(id) ON DELETE CASCADE,
    voter_id TEXT NOT NULL,
    voter_name TEXT NOT NULL DEFAULT '',
    option_id TEXT NOT NULL,
    voted_at INTEGER NOT NULL,
    PRIMARY KEY (party_id, voter_id)
  );
`);

module.exports = db;
