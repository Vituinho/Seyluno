PRAGMA quick_check;
PRAGMA foreign_key_check;

SELECT name FROM d1_migrations ORDER BY id;
SELECT COUNT(*) AS local_accounts, COALESCE(SUM(emailVerified), 0) AS verified_accounts FROM user;
SELECT COUNT(*) AS journal_events FROM learning_event;
SELECT COUNT(*) AS outbox_messages,
       COALESCE(SUM(expires_at > unixepoch() * 1000), 0) AS unexpired_messages
FROM local_account_mail;
