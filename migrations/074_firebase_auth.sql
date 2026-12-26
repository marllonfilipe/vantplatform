ALTER TABLE vant.members
  ADD COLUMN IF NOT EXISTS firebase_uid text,
  ADD COLUMN IF NOT EXISTS auth_migrated_at timestamptz,
  ADD COLUMN IF NOT EXISTS auth_migration_status text NOT NULL DEFAULT 'legacy';

CREATE INDEX IF NOT EXISTS members_firebase_uid
  ON vant.members(firebase_uid)
  WHERE firebase_uid IS NOT NULL;

ALTER TABLE vant.members
  DROP CONSTRAINT IF EXISTS members_auth_migration_status_check;

ALTER TABLE vant.members
  ADD CONSTRAINT members_auth_migration_status_check
  CHECK (auth_migration_status IN ('legacy','pending','migrated','failed'));
