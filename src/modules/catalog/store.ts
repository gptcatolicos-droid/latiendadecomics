import { query } from "@/lib/db";
export type Book = {
  id: string;
  slug: string;
  title: string;
  publisher: string;
  author: string;
  description: string;
  image: string;
  price_usd: number;
  price_cop: number;
  franchise: string;
};
export async function catalog(term: string, limit = 30) {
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
        "lower(concat_ws(' ',p.title,p.franchise,p.publisher,p.author,p.isbn,p.characters::text,p.tags::text)) LIKE $" +
        (i + 2),
    )
    .join(" AND ");
  const res = await query(
    `SELECT p.id,p.slug,p.title,p.publisher,p.author,p.franchise,left(p.description,500) as description,
 p.price_usd::float8 AS price_usd,p.price_cop,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY is_primary DESC,sort_order LIMIT 1) image
 FROM products p WHERE p.status='published' AND (p.stock>0 OR p.stock=-1) AND p.price_cop>0 AND p.price_usd>0
 AND p.category !~* 'figura|funko|toy|merch|estatua|collectible|accesorio' AND ${match || "TRUE"}
 ORDER BY p.featured DESC,p.updated_at DESC,p.id LIMIT $1`,
    [limit, ...words.map((w) => "%" + w + "%")],
  );
  return res.rows as Book[];
}
