-- Snapshot only the existing catalog. New products do not join this selection.
ALTER TABLE products ADD COLUMN migration_choice TEXT DEFAULT 'pending'
  CHECK (migration_choice IN ('pending','keep','skip'));
ALTER TABLE products ALTER COLUMN migration_choice DROP DEFAULT;
