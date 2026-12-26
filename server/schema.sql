-- The server never stores notes, photos or chats. Only counters, reports people send, and a formula cache.
CREATE TABLE IF NOT EXISTS usage (
  day TEXT NOT NULL,
  who TEXT NOT NULL,
  calls INTEGER NOT NULL DEFAULT 0,
  micro_usd REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (day, who)
);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY,
  created TEXT NOT NULL DEFAULT (datetime('now')),
  agent TEXT NOT NULL,
  reason TEXT NOT NULL,
  answer TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS formulas (
  query TEXT PRIMARY KEY,
  found TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS salts (
  day TEXT PRIMARY KEY,
  key TEXT NOT NULL
);
