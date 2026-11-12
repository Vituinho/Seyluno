CREATE TABLE "user" (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL DEFAULT false,
  image text,
  "createdAt" timestamptz NOT NULL,
  "updatedAt" timestamptz NOT NULL
);

CREATE TABLE session (
  id text PRIMARY KEY,
  "expiresAt" timestamptz NOT NULL,
  token text NOT NULL UNIQUE,
  "createdAt" timestamptz NOT NULL,
  "updatedAt" timestamptz NOT NULL,
  "ipAddress" text,
  "userAgent" text,
  "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE
);
CREATE INDEX session_user_id ON session("userId");
CREATE INDEX session_expiry ON session("expiresAt");

CREATE TABLE account (
  id text PRIMARY KEY,
  "accountId" text NOT NULL,
  "providerId" text NOT NULL,
  "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz NOT NULL,
  "updatedAt" timestamptz NOT NULL,
  UNIQUE ("providerId", "accountId")
);
CREATE INDEX account_user ON account("userId");

CREATE TABLE verification (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  "expiresAt" timestamptz NOT NULL,
  "createdAt" timestamptz NOT NULL,
  "updatedAt" timestamptz NOT NULL
);
CREATE INDEX verification_identifier ON verification(identifier);
CREATE INDEX verification_expiry ON verification("expiresAt");

CREATE TABLE "rateLimit" (
  id text PRIMARY KEY,
  key text NOT NULL UNIQUE,
  count integer NOT NULL,
  "lastRequest" bigint NOT NULL
);
CREATE INDEX rate_limit_last_request ON "rateLimit"("lastRequest");

CREATE TABLE journal_preferences (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  profile text CHECK (profile IS NULL OR jsonb_typeof(profile::jsonb) = 'object'),
  locale text NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'pt-BR')),
  theme text NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  event_count integer NOT NULL DEFAULT 0,
  CONSTRAINT journal_event_limit CHECK (event_count BETWEEN 0 AND 12000)
);

CREATE TABLE learning_event (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  id uuid NOT NULL,
  created_at bigint NOT NULL,
  payload text NOT NULL CHECK (jsonb_typeof(payload::jsonb) = 'object'),
  PRIMARY KEY (user_id, id)
);
CREATE INDEX learning_event_order ON learning_event(user_id, created_at, id);

CREATE FUNCTION count_learning_event() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO journal_preferences(user_id, event_count) VALUES (NEW.user_id, 1)
  ON CONFLICT (user_id) DO UPDATE SET event_count = journal_preferences.event_count + 1;
  RETURN NULL;
END;
$$;
CREATE TRIGGER learning_event_count AFTER INSERT ON learning_event
FOR EACH ROW EXECUTE FUNCTION count_learning_event();

CREATE TABLE tutor_usage (
  day date NOT NULL,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  calls integer NOT NULL CHECK (calls BETWEEN 1 AND 10),
  PRIMARY KEY (day, user_id)
);
CREATE INDEX tutor_usage_user ON tutor_usage(user_id);

CREATE TABLE tutor_budget (
  day date PRIMARY KEY,
  calls integer NOT NULL,
  CONSTRAINT tutor_budget_limit CHECK (calls BETWEEN 0 AND 200)
);

CREATE FUNCTION count_tutor_call() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO tutor_budget(day, calls) VALUES (NEW.day, 1)
  ON CONFLICT (day) DO UPDATE SET calls = tutor_budget.calls + 1;
  RETURN NULL;
END;
$$;
CREATE TRIGGER tutor_count_call AFTER INSERT OR UPDATE OF calls ON tutor_usage
FOR EACH ROW EXECUTE FUNCTION count_tutor_call();
