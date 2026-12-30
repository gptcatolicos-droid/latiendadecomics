ALTER TABLE products ADD COLUMN IF NOT EXISTS fixed_cop BOOLEAN NOT NULL DEFAULT false;
UPDATE settings SET value='48' WHERE key='default_margin_percent' AND value='25' AND NOT EXISTS(SELECT 1 FROM products);
