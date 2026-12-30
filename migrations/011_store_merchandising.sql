ALTER TABLE products ADD COLUMN IF NOT EXISTS price_old_cop integer;
ALTER TABLE products ADD COLUMN IF NOT EXISTS discount_percent integer NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 99);

-- Includes all insert paths, including supplier sync and bulk imports.
CREATE OR REPLACE FUNCTION product_search_terms() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  terms jsonb;
BEGIN
  terms := jsonb_build_array('tienda comics','tienda comics online','tienda comics colombia',
    'comprar ' || lower(trim(NEW.title)) || ' en colombia');
  IF NEW.universe IS NOT NULL THEN
    terms := terms || jsonb_build_array('tienda comics ' || lower(NEW.universe) || ' colombia');
  END IF;
  IF TG_OP = 'UPDATE' THEN
    NEW.seo_keywords := NEW.seo_keywords - ('comprar ' || lower(trim(OLD.title)) || ' en colombia')
      - ('tienda comics ' || lower(coalesce(OLD.universe,'')) || ' colombia');
  END IF;
  SELECT jsonb_agg(term ORDER BY pos) INTO NEW.seo_keywords FROM (
    SELECT lower(trim(value)) AS term, min(ord) AS pos FROM jsonb_array_elements_text(
      terms || CASE WHEN jsonb_typeof(NEW.seo_keywords)='array' THEN NEW.seo_keywords ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS k(value,ord) WHERE trim(value) <> '' GROUP BY 1 ORDER BY 2 LIMIT 25
  ) unique_terms;
  RETURN NEW;
END $$;
CREATE TRIGGER product_search_terms_before_save BEFORE INSERT OR UPDATE OF title,universe,seo_keywords ON products
FOR EACH ROW EXECUTE FUNCTION product_search_terms();
