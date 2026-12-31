import StoreFooter from '@/components/StoreFooter';
import {merchandise} from '@/lib/universes';
import { ensureInit, query } from '@/lib/db';
import CatalogoContent, { type CatalogCard } from './CatalogoContent';
import { CATEGORY_META, getCategoryMetadata } from './metadata';

export const dynamic = 'force-dynamic';
type Props = { searchParams: { categoria?: string | string[] } };

function getCategory({ searchParams }: Props) {
  const category = searchParams.categoria;
  return typeof category === 'string' && Object.hasOwn(CATEGORY_META, category) ? category : '';
}

export function generateMetadata(props: Props) {
  return getCategoryMetadata(getCategory(props));
}

export default async function CatalogoPage(props: Props) {
  const categoria = getCategory(props);
  await ensureInit();
  const { rows } = await query<CatalogCard>(`
    SELECT p.delivery_type, (p.stock>0 OR p.stock=-1) IS TRUE AS available, p.show_usd,p.discount_percent,p.preventa_enabled,p.id, p.slug, p.title, p.description, p.publisher,
           p.price_cop::integer, p.price_usd::float8,
           (SELECT url FROM product_images WHERE product_id=p.id
            ORDER BY is_primary DESC, sort_order ASC LIMIT 1) AS cover
    FROM products p
    WHERE p.status='published' AND p.slug IS NOT NULL AND p.slug <> ''
      AND p.category IN ('comics','libros','novela_grafica','books','book','manga')
      AND p.migration_choice IS DISTINCT FROM 'skip' AND p.title !~* $2 AND p.price_cop>0
      AND ($1::text = '' OR p.category = $1)
    ORDER BY p.featured DESC, p.created_at DESC, p.id LIMIT 200
  `, [categoria,merchandise.source.replaceAll('\\b','\\y')]);
  return <><CatalogoContent products={rows} categoria={categoria} /><StoreFooter/></>;
}
