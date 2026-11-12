CREATE TABLE battle_room (
  code text PRIMARY KEY,
  host_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  level text NOT NULL CHECK (level IN ('A1', 'A2', 'B1', 'B2', 'C1')),
  variant integer NOT NULL CHECK (variant BETWEEN 0 AND 5),
  expires_at bigint NOT NULL,
  started_at bigint,
  question_order text CHECK (
    question_order IS NULL OR
    (jsonb_typeof(question_order::jsonb) = 'array' AND jsonb_array_length(question_order::jsonb) = 3)
  )
);
CREATE INDEX battle_expiration ON battle_room(expires_at);
CREATE INDEX battle_host ON battle_room(host_id, expires_at);

CREATE TABLE battle_guest (
  code text PRIMARY KEY REFERENCES battle_room(code) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE
);
CREATE INDEX battle_guest_user ON battle_guest(user_id);

CREATE TABLE battle_attempt (
  code text NOT NULL REFERENCES battle_room(code) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  round integer NOT NULL CHECK (round BETWEEN 0 AND 2),
  points integer NOT NULL CHECK (points BETWEEN 0 AND 100),
  correct boolean NOT NULL,
  PRIMARY KEY (code, user_id, round)
);
CREATE INDEX battle_attempt_user ON battle_attempt(user_id);

CREATE TABLE local_account_mail (
  id uuid PRIMARY KEY,
  recipient text NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('activate', 'recover')),
  url text NOT NULL,
  created_at bigint NOT NULL,
  expires_at bigint NOT NULL
);
CREATE INDEX local_account_mail_recipient ON local_account_mail(recipient, created_at);
CREATE INDEX local_account_mail_expiry ON local_account_mail(expires_at);
