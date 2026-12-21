-- Store real daily activity dates as a JSON array of YYYY-MM-DD strings.
-- Run against the Neon database before deploying the progress changes.

ALTER TABLE user_progress ADD COLUMN IF NOT EXISTS activity_dates TEXT DEFAULT '[]';
