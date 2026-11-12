CREATE TABLE local_account_mail (
  id TEXT PRIMARY KEY NOT NULL,
  recipient TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('activate', 'recover')),
  url TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX local_account_mail_recipient ON local_account_mail(recipient, created_at);
CREATE INDEX local_account_mail_expiry ON local_account_mail(expires_at);
CREATE INDEX verification_expiry ON verification(expiresAt);
