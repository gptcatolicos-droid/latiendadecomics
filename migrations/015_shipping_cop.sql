-- Keep historical orders in their original currency.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_cop INTEGER;
