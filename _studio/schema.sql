CREATE TABLE IF NOT EXISTS teachers (hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS seats (
 id TEXT PRIMARY KEY, hash TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL,
 draft TEXT, pending TEXT, version TEXT, published TEXT, published_at INTEGER,
 updated INTEGER NOT NULL, calls INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS exhibition ON seats(published_at DESC) WHERE published IS NOT NULL;
CREATE TABLE IF NOT EXISTS lesson (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 hash TEXT NOT NULL, ends INTEGER NOT NULL, ai INTEGER NOT NULL CHECK(ai IN (0,1))
);
CREATE TABLE IF NOT EXISTS generations (
 seat TEXT PRIMARY KEY REFERENCES seats(id) ON DELETE CASCADE,
 ticket TEXT NOT NULL, until_ms INTEGER NOT NULL
);
-- Additive migration. Existing seats and live lessons keep working.
CREATE TABLE IF NOT EXISTS lesson_weeks (
  hash TEXT PRIMARY KEY, week INTEGER NOT NULL CHECK (week BETWEEN 0 AND 8)
);
CREATE TABLE IF NOT EXISTS practice (
  seat TEXT PRIMARY KEY REFERENCES seats(id) ON DELETE CASCADE,
  week INTEGER NOT NULL CHECK(week BETWEEN 1 AND 8), ends INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS projects (
  seat TEXT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  week INTEGER NOT NULL CHECK(week BETWEEN 1 AND 8),
  data TEXT NOT NULL, first_saved INTEGER NOT NULL, updated INTEGER NOT NULL,
  PRIMARY KEY(seat,week)
);
CREATE TABLE IF NOT EXISTS turns (
  seq INTEGER PRIMARY KEY,
  seat TEXT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  week INTEGER NOT NULL CHECK(week BETWEEN 1 AND 8),
  prompt TEXT NOT NULL, reply TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS private_turns ON turns(seat,seq);
CREATE TRIGGER IF NOT EXISTS trim_private_turns AFTER INSERT ON turns
BEGIN
  DELETE FROM turns WHERE seat=NEW.seat AND seq <=
    (SELECT seq FROM turns WHERE seat=NEW.seat ORDER BY seq DESC LIMIT 1 OFFSET 40);
END;
CREATE TABLE IF NOT EXISTS memory_off (
  seat TEXT PRIMARY KEY REFERENCES seats(id) ON DELETE CASCADE
);
-- Only keys approved out of band can open a practice seat. No enrollment route.
CREATE TABLE IF NOT EXISTS practice_devices (
  public_key TEXT PRIMARY KEY NOT NULL CHECK(length(public_key)=130),
  seat TEXT NOT NULL REFERENCES practice(seat) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS practice_sessions (
  nonce TEXT PRIMARY KEY NOT NULL,
  public_key TEXT NOT NULL REFERENCES practice_devices(public_key) ON DELETE CASCADE,
  hash TEXT UNIQUE,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS practice_session_device ON practice_sessions(public_key,expires);
