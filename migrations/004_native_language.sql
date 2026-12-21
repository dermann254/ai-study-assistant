-- Add native_language column to users and profiles tables.
-- Uses CREATE TABLE IF NOT EXISTS as a safety net for fresh deployments.

ALTER TABLE users ADD COLUMN IF NOT EXISTS native_language TEXT DEFAULT 'en';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS native_language TEXT DEFAULT 'en';
UPDATE users SET native_language = 'en' WHERE native_language IS NULL;
UPDATE profiles SET native_language = 'en' WHERE native_language IS NULL;