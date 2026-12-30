-- Keep the original list and sale values, including supplier costs, for reconciliation.
LOCK TABLE products,product_variants IN SHARE ROW EXCLUSIVE MODE;
ALTER TABLE products ADD COLUMN show_usd BOOLEAN NOT NULL DEFAULT TRUE;
CREATE TABLE catalog_prices_before_cop AS
 SELECT id,slug,price_cop,price_usd,price_old_cop,price_old_usd,price_usd_original,fixed_cop,discount_percent FROM products;
CREATE TABLE variant_prices_before_cop AS SELECT id,product_id,price_cop,price_usd FROM product_variants;

DO $$
DECLARE rate numeric;
BEGIN
 SELECT usd_to_cop INTO rate FROM exchange_rates ORDER BY id DESC LIMIT 1;
 IF rate IS NULL OR rate<=0 OR rate='NaN'::numeric THEN RAISE EXCEPTION 'Se requiere TRM para migrar precios'; END IF;
 UPDATE products SET price_cop=round(price_usd*rate) WHERE coalesce(price_cop,0)<=0 AND price_usd>0 AND price_usd<'Infinity'::numeric;
 UPDATE products SET price_old_cop=round(price_old_usd*rate) WHERE coalesce(price_old_cop,0)<=0 AND price_old_usd>0 AND price_old_usd<'Infinity'::numeric;
 UPDATE products SET fixed_cop=true,price_usd=round(price_cop/rate,2),
   price_old_usd=CASE WHEN price_old_cop>0 THEN round(price_old_cop/rate,2) ELSE NULL END WHERE price_cop>0;
 UPDATE product_variants SET price_cop=round(price_usd*rate) WHERE coalesce(price_cop,0)<=0 AND price_usd>0 AND price_usd<'Infinity'::numeric;
 UPDATE product_variants SET price_usd=round(price_cop/rate,2) WHERE price_cop>0;
 IF EXISTS(SELECT 1 FROM catalog_prices_before_cop b LEFT JOIN products p USING(id)
   WHERE p.id IS NULL OR b.slug IS DISTINCT FROM p.slug OR (b.price_cop>0 AND p.price_cop IS DISTINCT FROM b.price_cop))
 THEN RAISE EXCEPTION 'Error de validación de precios o enlaces'; END IF;
END $$;
ALTER TABLE products ALTER COLUMN fixed_cop SET DEFAULT TRUE;
