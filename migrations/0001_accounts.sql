CREATE TABLE user (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  emailVerified INTEGER NOT NULL DEFAULT 0,
  image TEXT,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL
);

CREATE TABLE session (
  id TEXT PRIMARY KEY NOT NULL,
  expiresAt DATETIME NOT NULL,
  token TEXT NOT NULL UNIQUE,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  ipAddress TEXT,
  userAgent TEXT,
  userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
);
CREATE INDEX session_user ON session(userId);
CREATE INDEX session_expiry ON session(expiresAt);

CREATE TABLE account (
  id TEXT PRIMARY KEY NOT NULL,
  accountId TEXT NOT NULL,
  providerId TEXT NOT NULL,
  userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  accessToken TEXT,
  refreshToken TEXT,
  idToken TEXT,
  accessTokenExpiresAt DATETIME,
  refreshTokenExpiresAt DATETIME,
  scope TEXT,
  password TEXT,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  UNIQUE(providerId, accountId)
);
CREATE INDEX account_user ON account(userId);

CREATE TABLE verification (
  id TEXT PRIMARY KEY NOT NULL,
  identifier TEXT NOT NULL,
  value TEXT NOT NULL,
  expiresAt DATETIME NOT NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL
);
CREATE INDEX verification_identifier ON verification(identifier);

CREATE TABLE rateLimit (
  id TEXT PRIMARY KEY NOT NULL,
  key TEXT NOT NULL UNIQUE,
  count INTEGER NOT NULL,
  lastRequest INTEGER NOT NULL
);

CREATE TABLE journal_preferences (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  profile TEXT CHECK (profile IS NULL OR json_valid(profile)),
  locale TEXT NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'pt-BR')),
  theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  event_count INTEGER NOT NULL DEFAULT 0 CHECK (event_count <= 12000)
);

CREATE TABLE learning_event (
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  payload TEXT NOT NULL CHECK (json_valid(payload)),
  PRIMARY KEY(user_id, id)
);
CREATE INDEX learning_event_order ON learning_event(user_id, created_at, id);
CREATE TRIGGER learning_event_count AFTER INSERT ON learning_event
BEGIN
  INSERT INTO journal_preferences(user_id, event_count) VALUES (NEW.user_id, 1)
  ON CONFLICT(user_id) DO UPDATE SET event_count = event_count + 1;
END;

CREATE TABLE tutor_usage (
  day TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  calls INTEGER NOT NULL CHECK (calls > 0),
  PRIMARY KEY(day, user_id)
);
CREATE TABLE tutor_budget (
  day TEXT PRIMARY KEY NOT NULL,
  calls INTEGER NOT NULL CHECK (calls >= 0 AND calls <= 200)
);
CREATE TRIGGER tutor_budget_insert AFTER INSERT ON tutor_usage
BEGIN
  INSERT INTO tutor_budget(day, calls) VALUES (NEW.day, 1)
  ON CONFLICT(day) DO UPDATE SET calls = calls + 1;
END;
CREATE TRIGGER tutor_budget_update AFTER UPDATE OF calls ON tutor_usage
BEGIN
  UPDATE tutor_budget SET calls = calls + 1 WHERE day = NEW.day;
END;
