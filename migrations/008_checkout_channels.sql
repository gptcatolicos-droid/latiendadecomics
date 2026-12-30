ALTER TABLE orders ADD COLUMN IF NOT EXISTS checkout_provider TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS checkout_external_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS checkout_session ON orders(checkout_provider,checkout_external_id) WHERE checkout_external_id IS NOT NULL;
INSERT INTO payment_connections(provider,display_name,enabled,status) VALUES ('bold','Bold',false,'not_connected') ON CONFLICT DO NOTHING;
ALTER TABLE media_assets ADD COLUMN IF NOT EXISTS image_bytes BYTEA;
