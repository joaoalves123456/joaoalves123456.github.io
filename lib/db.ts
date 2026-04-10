import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DB_DIR, 'signal-desk.db');

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (_db) return _db;

  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  _db = new Database(DB_PATH);
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');

  _db.exec(`
    CREATE TABLE IF NOT EXISTS items (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at       TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
      raw_text         TEXT    NOT NULL,
      url              TEXT,
      title            TEXT    NOT NULL,
      source           TEXT    NOT NULL DEFAULT '',
      summary          TEXT    NOT NULL DEFAULT '',
      key_claims       TEXT    NOT NULL DEFAULT '[]',
      category         TEXT    NOT NULL DEFAULT 'Other',
      tags             TEXT    NOT NULL DEFAULT '[]',
      action_relevance INTEGER NOT NULL DEFAULT 3,
      why_it_matters   TEXT    NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS digests (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
      content    TEXT    NOT NULL,
      week_start TEXT    NOT NULL,
      week_end   TEXT    NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_items_created_at       ON items(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_items_category         ON items(category);
    CREATE INDEX IF NOT EXISTS idx_items_action_relevance ON items(action_relevance DESC);
  `);

  return _db;
}

// ─── Shared row types ─────────────────────────────────────────────────────────

export type DbItem = {
  id: number;
  created_at: string;
  raw_text: string;
  url: string | null;
  title: string;
  source: string;
  summary: string;
  key_claims: string;      // JSON-encoded string[]
  category: string;
  tags: string;            // JSON-encoded string[]
  action_relevance: number;
  why_it_matters: string;
};

export type DbDigest = {
  id: number;
  created_at: string;
  content: string;
  week_start: string;
  week_end: string;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function parseJsonField<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}
