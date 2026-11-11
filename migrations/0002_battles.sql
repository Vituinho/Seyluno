CREATE TABLE battle_room (
  code TEXT PRIMARY KEY NOT NULL,
  host_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  level TEXT NOT NULL CHECK (level IN ('A1','A2','B1','B2','C1')),
  variant INTEGER NOT NULL CHECK (variant BETWEEN 0 AND 5),
  expires_at INTEGER NOT NULL,
  started_at INTEGER
);
CREATE INDEX battle_expiration ON battle_room(expires_at);
CREATE INDEX battle_host ON battle_room(host_id, expires_at);

CREATE TABLE battle_guest (
  code TEXT PRIMARY KEY NOT NULL REFERENCES battle_room(code) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
);
CREATE INDEX battle_guest_user ON battle_guest(user_id);

CREATE TABLE battle_attempt (
  code TEXT NOT NULL REFERENCES battle_room(code) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  round INTEGER NOT NULL CHECK (round BETWEEN 0 AND 2),
  points INTEGER NOT NULL CHECK (points BETWEEN 0 AND 100),
  correct INTEGER NOT NULL CHECK (correct IN (0,1)),
  PRIMARY KEY(code, user_id, round)
);
