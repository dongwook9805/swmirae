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
-- A browser opens a practice seat only with a key approved out of band. No enrollment route.
CREATE TABLE IF NOT EXISTS practice_devices (
  public_key TEXT PRIMARY KEY NOT NULL CHECK(length(public_key)=130),
  seat TEXT NOT NULL REFERENCES practice(seat) ON DELETE CASCADE
);
-- The name on a teacher's public works. Without a row the gallery keeps its default credit.
CREATE TABLE IF NOT EXISTS practice_names (
  seat TEXT PRIMARY KEY REFERENCES practice(seat) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 20)
);
CREATE TABLE IF NOT EXISTS practice_sessions (
  nonce TEXT PRIMARY KEY NOT NULL,
  public_key TEXT NOT NULL REFERENCES practice_devices(public_key) ON DELETE CASCADE,
  hash TEXT UNIQUE,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS practice_session_device ON practice_sessions(public_key,expires);
-- ID and password for a teacher's own seat, set only in the instructor's office.
CREATE TABLE IF NOT EXISTS practice_accounts (
  seat TEXT PRIMARY KEY NOT NULL REFERENCES practice(seat) ON DELETE CASCADE,
  login TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  verifier TEXT NOT NULL,
  version TEXT NOT NULL UNIQUE,
  changed_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS practice_account_sessions (
  hash TEXT PRIMARY KEY NOT NULL,
  seat TEXT NOT NULL REFERENCES practice_accounts(seat) ON DELETE CASCADE,
  version TEXT NOT NULL,
  expires INTEGER NOT NULL
);
-- Every teacher session that is still valid for its seat. A new password ends the earlier ones.
CREATE VIEW IF NOT EXISTS teacher_sessions AS
  SELECT ps.hash,ps.expires,d.seat FROM practice_sessions ps JOIN practice_devices d ON d.public_key=ps.public_key
  UNION ALL
  SELECT s.hash,s.expires,a.seat FROM practice_account_sessions s
  JOIN practice_accounts a ON a.seat=s.seat AND a.version=s.version;

-- The original work stays in seats, projects and turns, preserving links and old clients.
-- Only additional works need new storage. Credentials, consent and deadlines live on the seat.
CREATE TABLE IF NOT EXISTS extra_works (
  id TEXT PRIMARY KEY NOT NULL,
  seat TEXT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL,
  initial_title TEXT NOT NULL,
  draft TEXT, pending TEXT, version TEXT, published TEXT, published_at INTEGER,
  updated INTEGER NOT NULL,
  UNIQUE(seat,request_id)
);
CREATE INDEX IF NOT EXISTS extra_exhibition ON extra_works(published_at DESC) WHERE published IS NOT NULL;
CREATE TABLE IF NOT EXISTS work_state (
  seat TEXT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  work TEXT NOT NULL,
  opened INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0 CHECK(completed IN (0,1)),
  blank_title TEXT, renamed_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(seat,work)
);
CREATE INDEX IF NOT EXISTS work_recent ON work_state(seat,opened DESC);
CREATE TABLE IF NOT EXISTS extra_weeks (
  work TEXT NOT NULL REFERENCES extra_works(id) ON DELETE CASCADE,
  week INTEGER NOT NULL CHECK(week BETWEEN 1 AND 8),
  data TEXT NOT NULL, first_saved INTEGER NOT NULL, updated INTEGER NOT NULL,
  PRIMARY KEY(work,week)
);
CREATE TABLE IF NOT EXISTS extra_turns (
  seq INTEGER PRIMARY KEY,
  work TEXT NOT NULL REFERENCES extra_works(id) ON DELETE CASCADE,
  week INTEGER NOT NULL CHECK(week BETWEEN 1 AND 8),
  prompt TEXT NOT NULL, reply TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS work_turns ON extra_turns(work,seq);
CREATE TRIGGER IF NOT EXISTS trim_work_turns AFTER INSERT ON extra_turns
BEGIN
  DELETE FROM extra_turns WHERE work=NEW.work AND seq <=
    (SELECT seq FROM extra_turns WHERE work=NEW.work ORDER BY seq DESC LIMIT 1 OFFSET 40);
END;

CREATE VIEW IF NOT EXISTS studio_works AS
  SELECT id,id AS seat,'새 작품' AS initial_title,draft,pending,version,published,published_at,updated FROM seats
  UNION ALL
  SELECT id,seat,initial_title,draft,pending,version,published,published_at,updated FROM extra_works;

-- What the student and the AI decided for one work: interests, topic, three features and weekly tasks.
-- done has one bit per task, three per week. Clearing the chat also clears the interests.
CREATE TABLE IF NOT EXISTS work_plan (
  seat TEXT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  work TEXT NOT NULL,
  plan TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(seat,work)
);

-- Changing the publication state invalidates requests queued in other tabs.
-- A teacher takedown also requires a new review before the next public update.
CREATE TABLE IF NOT EXISTS publication_state (
  seat TEXT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  work TEXT NOT NULL,
  epoch TEXT NOT NULL,
  blocked INTEGER NOT NULL CHECK(blocked IN (0,1)),
  PRIMARY KEY(seat,work)
);

-- A public author is independent of seat credentials and work identifiers.
CREATE TABLE IF NOT EXISTS student_profiles (
  seat TEXT PRIMARY KEY NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  creator_id TEXT UNIQUE NOT NULL,
  cohort TEXT NOT NULL COLLATE NOCASE,
  room TEXT NOT NULL,
  number INTEGER NOT NULL CHECK(number>0),
  nickname TEXT NOT NULL COLLATE NOCASE,
  version TEXT NOT NULL,
  UNIQUE(cohort,room,number),
  UNIQUE(cohort,nickname)
);

-- One instructor account. Only the local launcher writes to teachers.
-- Explicit, temporary first-password invitations. Device enrollment alone
-- never grants setup. Unlinking the device also revokes its invitation.
CREATE TABLE IF NOT EXISTS admin_setup (
  public_key TEXT PRIMARY KEY NOT NULL REFERENCES practice_devices(public_key) ON DELETE CASCADE,
  nonce TEXT NOT NULL UNIQUE,
  expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_password (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1),
  salt TEXT NOT NULL,
  verifier TEXT NOT NULL,
  version TEXT NOT NULL UNIQUE,
  changed_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_sessions (
  hash TEXT PRIMARY KEY NOT NULL,
  version TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_session_expiry ON admin_sessions(expires);
CREATE TABLE IF NOT EXISTS admin_login_limits (
  bucket TEXT PRIMARY KEY NOT NULL,
  attempts INTEGER NOT NULL,
  ends INTEGER NOT NULL
);

-- Only monthly student totals. No seat, class, prompt or code.
CREATE TABLE IF NOT EXISTS student_ai_usage (
  month TEXT NOT NULL, model TEXT NOT NULL, requests INTEGER NOT NULL,
  input INTEGER NOT NULL, output INTEGER NOT NULL, estimated_micros INTEGER NOT NULL,
  PRIMARY KEY(month,model)
);
