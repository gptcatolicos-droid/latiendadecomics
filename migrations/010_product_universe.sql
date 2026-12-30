ALTER TABLE products ADD COLUMN IF NOT EXISTS universe TEXT CHECK (universe IN ('DC','Marvel'));
CREATE INDEX IF NOT EXISTS products_store_universe ON products (universe,status);

WITH signals AS (
 SELECT id, concat_ws(' ',title,publisher,franchise) ~* '\y(dc|batman|superman|nightwing|batgirl|supergirl|gotham|joker|harley quinn|wonder woman|mujer maravilla|justice league|liga de la justicia|green lantern|linterna verde|flash|aquaman|damian wayne|bruce wayne|clark kent|dark knight|caballero oscuro|catwoman|suicide squad|titans|watchmen|constantine|doom patrol)\y' AS dc,
 concat_ws(' ',title,publisher,franchise) ~* '\y(marvel|spider[ -]?man|hombre araña|peter parker|miles morales|x[ -]?men|wolverine|lobezno|avengers|vengadores|iron man|captain america|capitán américa|hulk|thor|daredevil|fantastic four|cuatro fantásticos|deadpool|venom|magneto|black panther|doctor strange|punisher|moon knight|guardians of the galaxy|thanos|gwen stacy|carnage)\y' AS marvel
 FROM products WHERE universe IS NULL AND category IN ('comics','libros','manga','novela_grafica','books','book')
 AND title !~* 'action figure|funko|statue|estatua|iron studios'
)
UPDATE products p SET universe=CASE WHEN s.dc THEN 'DC' ELSE 'Marvel' END
FROM signals s WHERE p.id=s.id AND s.dc<>s.marvel AND p.universe IS NULL;
