import { query } from "@/lib/db";
export type Book = {
  show_usd?:boolean;discount_percent?:number; preventa_enabled?:boolean; preventa_launch_date?:string;delivery_type?:string; id: string;
  slug: string;
  title: string;
  universe: string;
  publisher: string;
  author: string;
  description: string;
  image: string;
  price_usd: number;
  price_cop: number;
  franchise: string;
};
export async function catalog(term: string, limit = 30, universe: 'DC'|'Marvel'|null=null) {
  const words = term
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 12);
  const match = words
    .map(
      (_, i) =>
        "lower(concat_ws(' ',p.title,p.franchise,p.publisher,p.author,p.isbn,p.characters::text,p.tags::text,p.seo_keywords::text)) LIKE $" +
        (i + 3),
    )
    .join(" AND ");
  const res = await query(
    `SELECT p.show_usd,p.delivery_type,p.preventa_enabled,p.preventa_launch_date,p.discount_percent,p.universe,p.id,p.slug,p.title,p.publisher,p.author,p.franchise,left(p.description,500) as description,
 p.price_usd::float8 AS price_usd,p.price_cop,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY is_primary DESC,sort_order LIMIT 1) image
 FROM products p WHERE p.status='published' AND p.migration_choice IS DISTINCT FROM 'skip' AND (p.stock>0 OR p.stock=-1) AND p.price_cop>0 AND p.price_usd>0
 AND p.universe IN ('DC','Marvel') AND ($2::text IS NULL OR p.universe=$2)
 AND p.category IN ('comics','libros','manga','novela_grafica','books','book')
 AND p.title !~* 'action figure|statue|figurine|iron studios|funko|estatua|figura coleccionable' AND ${match || "TRUE"}
 ORDER BY ${words.length?'row_number() OVER(PARTITION BY p.universe ORDER BY p.featured DESC,p.updated_at DESC,p.id),p.universe':'p.created_at DESC,p.id'} LIMIT $1`,
    [limit, universe, ...words.map((w) => "%" + w + "%")],
  );
  return res.rows as Book[];
}

// Product tags automatically extend the dictionary as the catalog grows.
export async function catalogCharacters():Promise<string[]> {
  const {rows}=await query(`SELECT DISTINCT tag AS name FROM products p
    CROSS JOIN LATERAL jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(p.characters)='array' THEN p.characters ELSE '[]'::jsonb END
    ) AS tags(tag)
    WHERE p.status='published' AND p.universe IN ('DC','Marvel')
      AND p.migration_choice IS DISTINCT FROM 'skip' AND length(tag) BETWEEN 3 AND 60
    UNION SELECT name FROM characters WHERE lower(universe) IN ('dc','marvel')`);
  return rows.map(row=>row.name).filter(name=>typeof name==='string'&&/^[\p{L}\d .’'\-]+$/u.test(name));
}
