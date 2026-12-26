-- The server never stores notes, photos or chats on its own. It keeps counters, a formula cache, what a student
-- chooses to report (a page report carries the text of that page) and, when plans are on, pass codes and our own ads.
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
-- Passes: a code bought anywhere, used once, tied to the random number of a device. The code is stored hashed.
CREATE TABLE IF NOT EXISTS passes (
  code TEXT PRIMARY KEY,
  days INTEGER NOT NULL,
  created TEXT NOT NULL DEFAULT (datetime('now')),
  device TEXT,
  used TEXT,
  until TEXT
);
CREATE INDEX IF NOT EXISTS passes_device ON passes (device);
-- Our own ads: a title, a line and a link. Nothing from an ad network, so nothing follows the student around.
CREATE TABLE IF NOT EXISTS ads (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  url TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);
